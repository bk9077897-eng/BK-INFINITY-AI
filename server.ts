import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import {
  ASSETS_DIR,
  CREDIT_COSTS,
  CREDIT_PACKS,
  PLAN_CATALOG,
  getCreditsForImage,
  getCreditsForVideo,
  loadDb,
  persistDb,
  recordGenerationLog,
  recordTransaction,
  saveBinaryAsset,
  toPublicUser,
} from './server/store.ts';
import {
  createRateLimiter,
  extractBearerToken,
  hashPassword,
  safeResolveInside,
  signSessionToken,
  timingSafeEqualsString,
  verifyPassword,
  verifySessionToken,
} from './server/security.ts';
import {
  PRO_IMAGE_MODEL,
  STANDARD_IMAGE_MODEL,
  STANDARD_TEXT_MODEL,
  VIDEO_MODEL,
  enhancePromptWithAI,
  generateCharacterBible,
  generateImageWithAI,
  generatePromptBlueprint,
  generateVideoWithAI,
  getProviderCapabilityStatus,
  GeminiServiceError,
} from './server/gemini.ts';
import type { PlanId, ProjectRecord, TemplateRecord, UserRecord } from './server/types.ts';

interface AuthedRequest extends Request {
  authUser?: UserRecord;
}

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '15mb' }));

// Security headers (preserve iframe embedding in AI Studio preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const authRateLimit = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 25,
  keyPrefix: 'auth',
});

const aiRateLimit = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  keyPrefix: 'ai',
});

function getOptionalUser(req: Request): UserRecord | undefined {
  const token = extractBearerToken(req);
  if (!token) return undefined;
  const payload = verifySessionToken(token);
  if (!payload) return undefined;
  const db = loadDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || user.suspended) return undefined;
  return user;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = getOptionalUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to perform this action.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = getOptionalUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in with an administrator account.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  req.authUser = user;
  next();
}

function formatZodError(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
}

function getBase64FromDataUrl(input?: string): { data: string; mimeType: string } | undefined {
  if (!input) return undefined;
  const match = input.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return undefined;
  return { mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1], data: match[2] };
}

// =============================================================================
// Public Configuration & Health
// =============================================================================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'BK INFINITY AI' });
});

app.get('/api/config', (_req, res) => {
  const db = loadDb();
  const hasEnvAdminPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.json({
    plans: Object.values(PLAN_CATALOG),
    creditPacks: CREDIT_PACKS,
    creditCosts: CREDIT_COSTS,
    providers: getProviderCapabilityStatus(),
    adminSetup: {
      hasEnvPasscode: hasEnvAdminPasscode,
      claimed: db.adminSetup.claimed,
      needsFirstRunSetup: !hasEnvAdminPasscode && !db.adminSetup.claimed,
    },
  });
});

// Safe binary asset serving (generated images/videos only)
app.get('/api/assets/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    res.status(400).json({ error: 'Invalid asset filename.' });
    return;
  }
  const resolved = safeResolveInside(ASSETS_DIR, filename);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }
  res.sendFile(resolved);
});

// =============================================================================
// Authentication
// =============================================================================
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
});

app.post('/api/auth/register', authRateLimit, (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const normalizedEmail = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const user: UserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    name: parsed.data.name,
    email: normalizedEmail,
    passwordHash: hashPassword(parsed.data.password),
    role: 'creator',
    planId: 'free',
    credits: 0,
    suspended: false,
    createdAt: now,
    lastActiveAt: now,
  };

  db.users.push(user);
  recordTransaction(
    db,
    user,
    PLAN_CATALOG.free.monthlyCredits,
    'signup_bonus',
    'Welcome starter credits for BK INFINITY AI'
  );
  persistDb(db);

  const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
  res.status(201).json({ token, user: toPublicUser(user) });
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const normalizedEmail = parsed.data.email.toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.suspended) {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  user.lastActiveAt = new Date().toISOString();
  persistDb(db);

  const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
  res.json({ token, user: toPublicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  res.json({ user: toPublicUser(user) });
});

// One-time admin claim or env ADMIN_PASSCODE elevation (requires signed-in user)
const adminClaimSchema = z.object({
  passcode: z.string().min(8).max(128),
});

app.post('/api/admin/claim', authRateLimit, requireAuth, (req: AuthedRequest, res) => {
  const parsed = adminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
    return;
  }

  const db = loadDb();
  const user = req.authUser!;
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';

  if (envPasscode) {
    if (!timingSafeEqualsString(parsed.data.passcode, envPasscode)) {
      res.status(403).json({ error: 'Incorrect administrator passcode.' });
      return;
    }
  } else if (!db.adminSetup.claimed) {
    db.adminSetup = {
      claimed: true,
      passwordHash: hashPassword(parsed.data.passcode),
      claimedByEmail: user.email,
      claimedAt: new Date().toISOString(),
    };
  } else if (db.adminSetup.passwordHash) {
    if (!verifyPassword(parsed.data.passcode, db.adminSetup.passwordHash)) {
      res.status(403).json({ error: 'Incorrect administrator passcode.' });
      return;
    }
  } else {
    res.status(403).json({ error: 'Administrator access is already locked.' });
    return;
  }

  user.role = 'admin';
  user.lastActiveAt = new Date().toISOString();
  persistDb(db);

  const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
  res.json({ token, user: toPublicUser(user), message: 'Administrator access granted.' });
});

// =============================================================================
// Real AI Generation Endpoints (Server-Side Gemini Interactions API)
// =============================================================================
const enhanceSchema = z.object({
  prompt: z.string().trim().min(3).max(2000),
  target: z.enum(['image', 'video']).default('image'),
  style: z.string().trim().max(120).optional(),
});

app.post('/api/ai/enhance', aiRateLimit, requireAuth, async (req: AuthedRequest, res) => {
  const parsed = enhanceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const cost = CREDIT_COSTS.enhance;
  if (user.credits < cost) {
    res.status(402).json({ error: `Insufficient credits. Requires ${cost} credit.` });
    return;
  }

  recordTransaction(db, user, -cost, 'generation', `Prompt enhancement (${parsed.data.target})`);
  persistDb(db);

  const startedAt = Date.now();
  try {
    const result = await enhancePromptWithAI(parsed.data);
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'enhance',
      model: STANDARD_TEXT_MODEL,
      creditsCharged: cost,
      status: 'succeeded',
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.json({ ...result, creditsRemaining: user.credits, model: STANDARD_TEXT_MODEL });
  } catch (err) {
    const normalized = err instanceof GeminiServiceError ? err : new GeminiServiceError('Enhancement failed.');
    recordTransaction(db, user, cost, 'refund', 'Refund: prompt enhancement failed');
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'enhance',
      model: STANDARD_TEXT_MODEL,
      creditsCharged: 0,
      status: 'failed',
      errorMessage: normalized.message,
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.status(normalized.status).json({ error: normalized.message, creditsRemaining: user.credits });
  }
});

const promptGenSchema = z.object({
  concept: z.string().trim().min(3).max(1500),
  medium: z.enum(['image', 'video']).default('image'),
  style: z.string().trim().max(120).default('Cinematic obsidian luxury'),
  mood: z.string().trim().max(120).default('Dramatic atmospheric'),
  aspectRatio: z.string().trim().max(20).default('16:9'),
});

app.post('/api/ai/prompt', aiRateLimit, requireAuth, async (req: AuthedRequest, res) => {
  const parsed = promptGenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const cost = CREDIT_COSTS.prompt;
  if (user.credits < cost) {
    res.status(402).json({ error: `Insufficient credits. Requires ${cost} credits.` });
    return;
  }

  recordTransaction(db, user, -cost, 'generation', `AI Prompt Blueprint (${parsed.data.medium})`);
  persistDb(db);

  const startedAt = Date.now();
  try {
    const result = await generatePromptBlueprint(parsed.data);
    const project: ProjectRecord = {
      id: `prj_${crypto.randomBytes(7).toString('hex')}`,
      userId: user.id,
      type: 'prompt',
      title: result.title,
      prompt: result.primaryPrompt,
      negativePrompt: result.negativePrompt,
      model: STANDARD_TEXT_MODEL,
      aspectRatio: parsed.data.aspectRatio,
      structuredData: result,
      creditsUsed: cost,
      publishedToMarketplace: false,
      createdAt: new Date().toISOString(),
    };
    db.projects.unshift(project);
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'prompt',
      model: STANDARD_TEXT_MODEL,
      creditsCharged: cost,
      status: 'succeeded',
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.json({ result, project, creditsRemaining: user.credits });
  } catch (err) {
    const normalized = err instanceof GeminiServiceError ? err : new GeminiServiceError('Prompt generation failed.');
    recordTransaction(db, user, cost, 'refund', 'Refund: prompt blueprint generation failed');
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'prompt',
      model: STANDARD_TEXT_MODEL,
      creditsCharged: 0,
      status: 'failed',
      errorMessage: normalized.message,
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.status(normalized.status).json({ error: normalized.message, creditsRemaining: user.credits });
  }
});

const characterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  archetype: z.string().trim().min(2).max(120),
  genre: z.string().trim().min(2).max(120),
  traits: z.string().trim().min(5).max(1200),
  palette: z.string().trim().max(120).default('Obsidian black, muted violet, brushed silver'),
});

app.post('/api/ai/character', aiRateLimit, requireAuth, async (req: AuthedRequest, res) => {
  const parsed = characterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const cost = CREDIT_COSTS.character;
  if (user.credits < cost) {
    res.status(402).json({ error: `Insufficient credits. Requires ${cost} credits.` });
    return;
  }

  recordTransaction(db, user, -cost, 'generation', `Character Bible: ${parsed.data.name}`);
  persistDb(db);

  const startedAt = Date.now();
  try {
    const result = await generateCharacterBible(parsed.data);
    const project: ProjectRecord = {
      id: `prj_${crypto.randomBytes(7).toString('hex')}`,
      userId: user.id,
      type: 'character',
      title: `${result.name} — Character Bible`,
      prompt: result.turnaroundPrompt,
      negativePrompt: result.negativePrompt,
      model: STANDARD_TEXT_MODEL,
      aspectRatio: '3:4',
      structuredData: result,
      creditsUsed: cost,
      publishedToMarketplace: false,
      createdAt: new Date().toISOString(),
    };
    db.projects.unshift(project);
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'character',
      model: STANDARD_TEXT_MODEL,
      creditsCharged: cost,
      status: 'succeeded',
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.json({ result, project, creditsRemaining: user.credits });
  } catch (err) {
    const normalized = err instanceof GeminiServiceError ? err : new GeminiServiceError('Character generation failed.');
    recordTransaction(db, user, cost, 'refund', 'Refund: character bible generation failed');
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'character',
      model: STANDARD_TEXT_MODEL,
      creditsCharged: 0,
      status: 'failed',
      errorMessage: normalized.message,
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.status(normalized.status).json({ error: normalized.message, creditsRemaining: user.credits });
  }
});

const imageGenSchema = z.object({
  title: z.string().trim().max(100).optional(),
  prompt: z.string().trim().min(3).max(3000),
  negativePrompt: z.string().trim().max(800).optional(),
  model: z.enum([STANDARD_IMAGE_MODEL, PRO_IMAGE_MODEL]).default(STANDARD_IMAGE_MODEL),
  aspectRatio: z.enum(['1:1', '16:9', '9:16', '4:3', '3:4', '21:9']).default('1:1'),
  resolution: z.enum(['1K', '2K', '4K']).default('1K'),
  referenceImageDataUrl: z.string().max(12_000_000).optional(),
});

app.post('/api/ai/image', aiRateLimit, requireAuth, async (req: AuthedRequest, res) => {
  const parsed = imageGenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const ref = getBase64FromDataUrl(parsed.data.referenceImageDataUrl);
  if (parsed.data.referenceImageDataUrl && !ref) {
    res.status(400).json({ error: 'Reference image must be a valid PNG, JPEG, or WebP data URL.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const cost = getCreditsForImage(parsed.data.model, parsed.data.resolution);
  if (user.credits < cost) {
    res.status(402).json({ error: `Insufficient credits. Requires ${cost} credits.` });
    return;
  }

  recordTransaction(db, user, -cost, 'generation', `AI Image (${parsed.data.model}, ${parsed.data.aspectRatio})`);
  persistDb(db);

  const startedAt = Date.now();
  try {
    const generated = await generateImageWithAI({
      prompt: parsed.data.prompt,
      negativePrompt: parsed.data.negativePrompt,
      model: parsed.data.model,
      aspectRatio: parsed.data.aspectRatio,
      resolution: parsed.data.resolution,
      referenceImageBase64: ref?.data,
      referenceMimeType: ref?.mimeType,
    });

    const assetUrl = saveBinaryAsset(generated.buffer, generated.extension);
    const project: ProjectRecord = {
      id: `prj_${crypto.randomBytes(7).toString('hex')}`,
      userId: user.id,
      type: 'image',
      title: parsed.data.title || parsed.data.prompt.slice(0, 48),
      prompt: parsed.data.prompt,
      negativePrompt: parsed.data.negativePrompt,
      model: parsed.data.model,
      aspectRatio: parsed.data.aspectRatio,
      resolution: parsed.data.model === PRO_IMAGE_MODEL ? parsed.data.resolution : '1K',
      assetUrl,
      mimeType: generated.mimeType,
      creditsUsed: cost,
      publishedToMarketplace: false,
      createdAt: new Date().toISOString(),
    };

    db.projects.unshift(project);
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'image',
      model: parsed.data.model,
      creditsCharged: cost,
      status: 'succeeded',
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);

    res.json({ project, creditsRemaining: user.credits });
  } catch (err) {
    const normalized = err instanceof GeminiServiceError ? err : new GeminiServiceError('Image generation failed.');
    recordTransaction(db, user, cost, 'refund', 'Refund: image generation failed');
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'image',
      model: parsed.data.model,
      creditsCharged: 0,
      status: 'failed',
      errorMessage: normalized.message,
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.status(normalized.status).json({ error: normalized.message, creditsRemaining: user.credits });
  }
});

const videoGenSchema = z.object({
  title: z.string().trim().max(100).optional(),
  prompt: z.string().trim().min(3).max(2500),
  aspectRatio: z.enum(['16:9', '9:16']).default('16:9'),
  durationSeconds: z.number().int().min(3).max(15).default(6),
  resolution: z.enum(['360p', '720p', '1080p', '4k']).default('720p'),
  referenceImageDataUrl: z.string().max(12_000_000).optional(),
});

app.post('/api/ai/video', aiRateLimit, requireAuth, async (req: AuthedRequest, res) => {
  const parsed = videoGenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const ref = getBase64FromDataUrl(parsed.data.referenceImageDataUrl);
  if (parsed.data.referenceImageDataUrl && !ref) {
    res.status(400).json({ error: 'Start frame image must be a valid PNG, JPEG, or WebP data URL.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const cost = getCreditsForVideo(parsed.data.resolution, parsed.data.durationSeconds);
  if (user.credits < cost) {
    res.status(402).json({ error: `Insufficient credits. Requires ${cost} credits.` });
    return;
  }

  recordTransaction(
    db,
    user,
    -cost,
    'generation',
    `AI Video (${parsed.data.resolution}, ${parsed.data.durationSeconds}s)`
  );
  persistDb(db);

  const startedAt = Date.now();
  try {
    const generated = await generateVideoWithAI({
      prompt: parsed.data.prompt,
      aspectRatio: parsed.data.aspectRatio,
      duration: `${parsed.data.durationSeconds}s`,
      resolution: parsed.data.resolution,
      referenceImageBase64: ref?.data,
      referenceMimeType: ref?.mimeType,
    });

    const assetUrl = saveBinaryAsset(generated.buffer, generated.extension);
    const project: ProjectRecord = {
      id: `prj_${crypto.randomBytes(7).toString('hex')}`,
      userId: user.id,
      type: 'video',
      title: parsed.data.title || parsed.data.prompt.slice(0, 48),
      prompt: parsed.data.prompt,
      model: VIDEO_MODEL,
      aspectRatio: parsed.data.aspectRatio,
      resolution: parsed.data.resolution,
      duration: `${parsed.data.durationSeconds}s`,
      assetUrl,
      mimeType: generated.mimeType,
      creditsUsed: cost,
      publishedToMarketplace: false,
      createdAt: new Date().toISOString(),
    };

    db.projects.unshift(project);
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'video',
      model: VIDEO_MODEL,
      creditsCharged: cost,
      status: 'succeeded',
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);

    res.json({ project, creditsRemaining: user.credits });
  } catch (err) {
    const normalized = err instanceof GeminiServiceError ? err : new GeminiServiceError('Video generation failed.');
    recordTransaction(db, user, cost, 'refund', 'Refund: video generation failed');
    recordGenerationLog(db, {
      userId: user.id,
      userEmail: user.email,
      type: 'video',
      model: VIDEO_MODEL,
      creditsCharged: 0,
      status: 'failed',
      errorMessage: normalized.message,
      latencyMs: Date.now() - startedAt,
    });
    persistDb(db);
    res.status(normalized.status).json({ error: normalized.message, creditsRemaining: user.credits });
  }
});

// =============================================================================
// Templates & Marketplace
// =============================================================================
app.get('/api/templates', (req, res) => {
  const user = getOptionalUser(req);
  const db = loadDb();
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const ownedIds = new Set(
    user ? db.purchases.filter((p) => p.buyerId === user.id).map((p) => p.templateId) : []
  );

  const items = db.templates
    .filter((t) => t.status === 'approved' || (user && t.authorId === user.id))
    .filter((t) => (!category || category === 'All' ? true : t.category === category))
    .filter((t) =>
      !search
        ? true
        : t.title.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.category.toLowerCase().includes(search)
    )
    .map((t) => {
      const unlocked =
        t.priceCredits === 0 || t.isOfficial && t.priceCredits === 0 || (user && t.authorId === user.id) || ownedIds.has(t.id) || user?.role === 'admin';
      return {
        ...t,
        prompt: unlocked ? t.prompt : `${t.prompt.slice(0, 72)}... (Unlock to inspect full prompt)`,
        unlocked: Boolean(unlocked),
      };
    });

  res.json({ templates: items });
});

const createTemplateSchema = z.object({
  title: z.string().trim().min(3).max(90),
  category: z.enum(['Cinematic', 'Product 3D', 'Portraits', 'Sci-Fi Worlds', 'Character Bible', 'Social Reels']),
  type: z.enum(['image', 'video', 'prompt', 'character']),
  description: z.string().trim().min(10).max(260),
  prompt: z.string().trim().min(10).max(3000),
  negativePrompt: z.string().trim().max(800).optional(),
  aspectRatio: z.string().trim().max(20).default('16:9'),
  priceCredits: z.number().int().min(0).max(500).default(0),
});

app.post('/api/templates', requireAuth, (req: AuthedRequest, res) => {
  const parsed = createTemplateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const user = req.authUser!;
  const template: TemplateRecord = {
    id: `tpl_${crypto.randomBytes(6).toString('hex')}`,
    ...parsed.data,
    authorId: user.id,
    authorName: user.name,
    isOfficial: false,
    status: user.role === 'admin' ? 'approved' : 'pending',
    usesCount: 0,
    featured: false,
    createdAt: new Date().toISOString(),
  };

  db.templates.unshift(template);
  persistDb(db);
  res.status(201).json({ template });
});

app.post('/api/templates/:id/use', (req, res) => {
  const db = loadDb();
  const tpl = db.templates.find((t) => t.id === req.params.id);
  if (!tpl) {
    res.status(404).json({ error: 'Template not found.' });
    return;
  }
  tpl.usesCount += 1;
  persistDb(db);
  res.json({ usesCount: tpl.usesCount });
});

app.post('/api/marketplace/:id/buy', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const buyer = db.users.find((u) => u.id === req.authUser!.id)!;
  const tpl = db.templates.find((t) => t.id === req.params.id && t.status === 'approved');
  if (!tpl) {
    res.status(404).json({ error: 'Marketplace template not found.' });
    return;
  }

  if (tpl.priceCredits === 0 || tpl.authorId === buyer.id) {
    res.json({ unlocked: true, template: tpl, creditsRemaining: buyer.credits });
    return;
  }

  const alreadyOwned = db.purchases.some((p) => p.buyerId === buyer.id && p.templateId === tpl.id);
  if (alreadyOwned) {
    res.json({ unlocked: true, template: tpl, creditsRemaining: buyer.credits });
    return;
  }

  if (buyer.credits < tpl.priceCredits) {
    res.status(402).json({ error: `Insufficient credits. Requires ${tpl.priceCredits} credits.` });
    return;
  }

  recordTransaction(db, buyer, -tpl.priceCredits, 'marketplace_buy', `Unlocked template: ${tpl.title}`);
  const seller = db.users.find((u) => u.id === tpl.authorId);
  if (seller) {
    const creatorShare = Math.round(tpl.priceCredits * 0.8);
    recordTransaction(db, seller, creatorShare, 'marketplace_sale', `Creator payout: ${tpl.title}`);
  }

  db.purchases.push({
    id: `pur_${crypto.randomBytes(6).toString('hex')}`,
    buyerId: buyer.id,
    templateId: tpl.id,
    priceCredits: tpl.priceCredits,
    createdAt: new Date().toISOString(),
  });
  persistDb(db);

  res.json({
    unlocked: true,
    template: tpl,
    creditsRemaining: buyer.credits,
  });
});

// =============================================================================
// User Project Gallery
// =============================================================================
app.get('/api/projects', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const projects = db.projects
    .filter((p) => p.userId === req.authUser!.id)
    .filter((p) => (!type || type === 'all' ? true : p.type === type));
  res.json({ projects });
});

app.delete('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const index = db.projects.findIndex((p) => p.id === req.params.id && p.userId === req.authUser!.id);
  if (index === -1) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const [removed] = db.projects.splice(index, 1);
  if (removed.assetUrl?.startsWith('/api/assets/')) {
    const filename = removed.assetUrl.slice('/api/assets/'.length);
    const fullPath = safeResolveInside(ASSETS_DIR, filename);
    if (fullPath && fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
  persistDb(db);
  res.json({ deleted: true });
});

const publishProjectSchema = z.object({
  category: z.enum(['Cinematic', 'Product 3D', 'Portraits', 'Sci-Fi Worlds', 'Character Bible', 'Social Reels']),
  description: z.string().trim().min(10).max(260),
  priceCredits: z.number().int().min(0).max(500).default(15),
});

app.post('/api/projects/:id/publish', requireAuth, (req: AuthedRequest, res) => {
  const parsed = publishProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const user = req.authUser!;
  const project = db.projects.find((p) => p.id === req.params.id && p.userId === user.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const tpl: TemplateRecord = {
    id: `tpl_${crypto.randomBytes(6).toString('hex')}`,
    title: project.title,
    category: parsed.data.category,
    type: project.type,
    description: parsed.data.description,
    prompt: project.prompt,
    negativePrompt: project.negativePrompt,
    aspectRatio: project.aspectRatio || '16:9',
    previewImageUrl: project.type === 'image' ? project.assetUrl : undefined,
    authorId: user.id,
    authorName: user.name,
    isOfficial: false,
    priceCredits: parsed.data.priceCredits,
    status: user.role === 'admin' ? 'approved' : 'pending',
    usesCount: 0,
    featured: false,
    createdAt: new Date().toISOString(),
  };

  project.publishedToMarketplace = true;
  db.templates.unshift(tpl);
  persistDb(db);
  res.status(201).json({ template: tpl });
});

// =============================================================================
// Wallet & Subscriptions (Preview Sandbox Mode)
// =============================================================================
app.get('/api/wallet', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const transactions = db.transactions.filter((t) => t.userId === user.id).slice(0, 100);
  res.json({
    credits: user.credits,
    plan: PLAN_CATALOG[user.planId],
    transactions,
    billingMode: process.env.STRIPE_SECRET_KEY ? 'live' : 'preview_sandbox',
  });
});

const topupSchema = z.object({
  packId: z.string().min(1),
});

app.post('/api/wallet/topup', requireAuth, (req: AuthedRequest, res) => {
  const parsed = topupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const pack = CREDIT_PACKS.find((p) => p.id === parsed.data.packId);
  if (!pack) {
    res.status(404).json({ error: 'Credit pack not found.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const totalCredits = pack.credits + pack.bonus;
  const tx = recordTransaction(
    db,
    user,
    totalCredits,
    'topup',
    `${pack.name} (+${totalCredits} credits — preview sandbox checkout)`
  );
  persistDb(db);

  res.json({
    credits: user.credits,
    transaction: tx,
    note: 'Preview sandbox allocation applied. Connect Stripe or Razorpay webhooks to enable live payment verification.',
  });
});

const subSchema = z.object({
  planId: z.enum(['free', 'pro', 'studio']),
});

app.post('/api/subscription/select', requireAuth, (req: AuthedRequest, res) => {
  const parsed = subSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.id === req.authUser!.id)!;
  const targetPlan = PLAN_CATALOG[parsed.data.planId as PlanId];
  const prevPlan = PLAN_CATALOG[user.planId];

  user.planId = targetPlan.id;
  const bonusDelta = Math.max(0, targetPlan.monthlyCredits - prevPlan.monthlyCredits);
  if (bonusDelta > 0) {
    recordTransaction(
      db,
      user,
      bonusDelta,
      'subscription',
      `Upgraded to ${targetPlan.name} (+${bonusDelta} credit allocation — preview sandbox)`
    );
  }
  persistDb(db);

  res.json({
    user: toPublicUser(user),
    plan: targetPlan,
    note: 'Preview sandbox plan updated. Connect Stripe subscriptions for live recurring billing.',
  });
});

// =============================================================================
// Admin Dashboard Endpoints (Strictly Admin Verified)
// =============================================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const db = loadDb();
  const totalCreditsSpent = db.transactions
    .filter((t) => t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);
  const totalCreditsRefunded = db.transactions
    .filter((t) => t.type === 'refund')
    .reduce((sum, t) => sum + t.amount, 0);

  const byModule: Record<string, number> = {
    image: 0,
    video: 0,
    prompt: 0,
    character: 0,
    enhance: 0,
  };
  for (const log of db.generationLogs) {
    if (log.status === 'succeeded') {
      byModule[log.type] = (byModule[log.type] || 0) + 1;
    }
  }

  const planCounts: Record<PlanId, number> = { free: 0, pro: 0, studio: 0 };
  for (const u of db.users) {
    planCounts[u.planId] = (planCounts[u.planId] || 0) + 1;
  }

  res.json({
    metrics: {
      totalUsers: db.users.length,
      activeSubscribers: db.users.filter((u) => u.planId !== 'free').length,
      totalProjects: db.projects.length,
      totalGenerations: db.generationLogs.length,
      succeededGenerations: db.generationLogs.filter((l) => l.status === 'succeeded').length,
      failedGenerations: db.generationLogs.filter((l) => l.status === 'failed').length,
      pendingTemplates: db.templates.filter((t) => t.status === 'pending').length,
      totalCreditsSpent,
      totalCreditsRefunded,
    },
    usageByModule: byModule,
    planCounts,
    recentLogs: db.generationLogs.slice(0, 40),
    providers: getProviderCapabilityStatus(),
  });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const db = loadDb();
  const users = db.users.map((u) => ({
    ...toPublicUser(u),
    projectCount: db.projects.filter((p) => p.userId === u.id).length,
    generationCount: db.generationLogs.filter((l) => l.userId === u.id).length,
  }));
  res.json({ users });
});

const adminUserPatchSchema = z.object({
  role: z.enum(['creator', 'admin']).optional(),
  planId: z.enum(['free', 'pro', 'studio']).optional(),
  suspended: z.boolean().optional(),
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = adminUserPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }
  const db = loadDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (parsed.data.role !== undefined) target.role = parsed.data.role;
  if (parsed.data.planId !== undefined) target.planId = parsed.data.planId;
  if (parsed.data.suspended !== undefined) target.suspended = parsed.data.suspended;
  persistDb(db);
  res.json({ user: toPublicUser(target) });
});

const adminCreditsSchema = z.object({
  userId: z.string().min(1),
  amount: z.number().int().min(-10000).max(50000).refine((v) => v !== 0),
  reason: z.string().trim().min(3).max(160),
});

app.post('/api/admin/credits', requireAdmin, (req, res) => {
  const parsed = adminCreditsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }
  const db = loadDb();
  const target = db.users.find((u) => u.id === parsed.data.userId);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const tx = recordTransaction(db, target, parsed.data.amount, 'admin_adjust', parsed.data.reason);
  persistDb(db);
  res.json({ user: toPublicUser(target), transaction: tx });
});

app.get('/api/admin/templates', requireAdmin, (_req, res) => {
  const db = loadDb();
  res.json({ templates: db.templates });
});

const adminTemplatePatchSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  featured: z.boolean().optional(),
});

app.patch('/api/admin/templates/:id', requireAdmin, (req, res) => {
  const parsed = adminTemplatePatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }
  const db = loadDb();
  const tpl = db.templates.find((t) => t.id === req.params.id);
  if (!tpl) {
    res.status(404).json({ error: 'Template not found.' });
    return;
  }
  if (parsed.data.status !== undefined) tpl.status = parsed.data.status;
  if (parsed.data.featured !== undefined) tpl.featured = parsed.data.featured;
  persistDb(db);
  res.json({ template: tpl });
});

// =============================================================================
// Blueprint Documentation Endpoint (serves real reference files)
// =============================================================================
const BLUEPRINT_FILES: Record<string, string> = {
  supabase: 'supabase_schema.sql',
  fastapi: 'fastapi_backend.py',
  flutter: 'flutter_mobile_guide.md',
  setup: 'API_AND_SETUP.md',
};

app.get('/api/blueprints/:key', (req, res) => {
  const filename = BLUEPRINT_FILES[req.params.key];
  if (!filename) {
    res.status(404).json({ error: 'Blueprint not found.' });
    return;
  }
  const fullPath = safeResolveInside(path.resolve(process.cwd(), 'blueprints'), filename);
  if (!fullPath || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Blueprint file unavailable.' });
    return;
  }
  res.json({
    key: req.params.key,
    filename,
    content: fs.readFileSync(fullPath, 'utf8'),
  });
});

// =============================================================================
// Vite Dev Middleware or Production Static Bundle
// =============================================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`BK INFINITY AI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

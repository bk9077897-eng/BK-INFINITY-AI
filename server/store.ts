import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CreditTransaction,
  DatabaseSchema,
  GenerationLog,
  PlanId,
  ProjectRecord,
  PublicUser,
  TemplateRecord,
  UserRecord,
} from './types.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const ASSETS_DIR = path.resolve(DATA_DIR, 'assets');
const DB_FILE = path.resolve(DATA_DIR, 'bk-infinity-db.json');

export const PLAN_CATALOG: Record<
  PlanId,
  {
    id: PlanId;
    name: string;
    audience: string;
    priceMonthlyUsd: number;
    monthlyCredits: number;
    maxResolution: string;
    features: string[];
  }
> = {
  free: {
    id: 'free',
    name: 'Starter Free',
    audience: 'For exploring AI creation',
    priceMonthlyUsd: 0,
    monthlyCredits: 120,
    maxResolution: '1K / 720p',
    features: [
      '120 monthly starter credits',
      'Prompt Generator & Enhancer',
      'Character Prompt Studio',
      'Standard Image Generation (1K)',
      'Community Template Library',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Creator Pro',
    audience: 'For solo creators & filmmakers',
    priceMonthlyUsd: 24,
    monthlyCredits: 1000,
    maxResolution: '2K / 1080p',
    features: [
      '1,000 monthly studio credits',
      'Pro Image Generation up to 2K',
      'Omni Video Generation up to 1080p',
      'Marketplace publishing & earnings',
      'Priority project gallery storage',
    ],
  },
  studio: {
    id: 'studio',
    name: 'Infinity Studio',
    audience: 'For agencies & production teams',
    priceMonthlyUsd: 79,
    monthlyCredits: 4000,
    maxResolution: '4K / 4K Video',
    features: [
      '4,000 monthly studio credits',
      '4K Pro Image & 4K Omni Video',
      'Unlimited saved character bibles',
      'Featured marketplace submission',
      'Dedicated usage analytics & export',
    ],
  },
};

export const CREDIT_PACKS = [
  { id: 'pack_100', name: 'Spark Pack', credits: 100, priceUsd: 5, bonus: 0 },
  { id: 'pack_500', name: 'Creator Pack', credits: 500, priceUsd: 19, bonus: 50 },
  { id: 'pack_1500', name: 'Director Pack', credits: 1500, priceUsd: 49, bonus: 250 },
  { id: 'pack_5000', name: 'Infinity Pack', credits: 5000, priceUsd: 129, bonus: 1000 },
];

export const CREDIT_COSTS = {
  prompt: 2,
  enhance: 1,
  character: 5,
  image_standard: 10,
  image_pro_1k: 18,
  image_pro_2k: 25,
  image_pro_4k: 38,
  video_base: 45,
  video_1080p_addon: 20,
  video_4k_addon: 45,
  video_per_extra_sec: 4,
};

function createInitialTemplates(): TemplateRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tpl_obsidian_infinity',
      title: 'Obsidian Glass Infinity Sculpture',
      category: 'Product 3D',
      type: 'image',
      description: 'Architectural smoked glass infinity ribbon illuminated by internal violet refraction on dark basalt.',
      prompt: 'Minimalist luxury 3D architectural sculpture of a translucent smoked obsidian glass infinity ribbon loop suspended in a pitch black studio void, electric violet internal refraction light casting soft volumetric shadows on a matte charcoal plinth, Hasselblad medium format commercial photography, ultra crisp specular highlights, zero text.',
      negativePrompt: 'cartoon, watermark, blurry, text, oversaturated neon cyan, clutter',
      aspectRatio: '16:9',
      previewImageUrl: '/src/assets/images/hero_infinity_sculpture_1798503289560.jpg',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 0,
      status: 'approved',
      usesCount: 412,
      featured: true,
      createdAt: now,
    },
    {
      id: 'tpl_cyber_editorial',
      title: 'Violet Rim Editorial Portrait',
      category: 'Portraits',
      type: 'image',
      description: 'High-fashion obsidian studio portrait with disciplined amethyst edge lighting and natural skin grain.',
      prompt: 'High-fashion editorial studio portrait of a visionary creative director wearing tailored matte black architectural outerwear, soft violet rim lighting along cheekbones and shoulders, dark obsidian canvas backdrop, medium format 85mm lens, realistic skin texture, shallow depth of field, cinematic contrast, zero text.',
      negativePrompt: 'plastic skin, anime, distorted hands, harsh flash, watermark',
      aspectRatio: '4:3',
      previewImageUrl: '/src/assets/images/template_cyber_portrait_1798503289620.jpg',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 0,
      status: 'approved',
      usesCount: 329,
      featured: true,
      createdAt: now,
    },
    {
      id: 'tpl_basalt_audio',
      title: 'Basalt Acoustic Product Showcase',
      category: 'Product 3D',
      type: 'image',
      description: 'Luxury matte ceramic industrial design shot resting on volcanic rock with subtle purple specular bounce.',
      prompt: 'Commercial studio product photography of sculptural matte black ceramic wireless headphones resting on dark volcanic basalt stone, subtle lilac and deep purple rim light, crisp minimalist reflections, moody luxury industrial design campaign, 8k sharpness, shallow depth of field, zero brand marks.',
      negativePrompt: 'low res, messy background, logo, text overlay, harsh glare',
      aspectRatio: '4:3',
      previewImageUrl: '/src/assets/images/template_obsidian_product_1798503289996.jpg',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 15,
      status: 'approved',
      usesCount: 287,
      featured: true,
      createdAt: now,
    },
    {
      id: 'tpl_astral_pavilion',
      title: 'Brutalist Twilight Pavilion',
      category: 'Sci-Fi Worlds',
      type: 'video',
      description: 'Slow aerial dolly across a cantilevered concrete sanctuary floating above a mirror-black twilight lake.',
      prompt: 'Slow cinematic drone push-in toward a serene futuristic brutalist concrete pavilion floating above a mirror-black calm lake at twilight, warm amethyst and deep indigo sky reflections along minimalist cantilevers, soft drifting atmospheric mist, calm water ripples, Denis Villeneuve cinema aesthetic, ultra detailed, 24fps.',
      negativePrompt: 'shaky camera, fast whip pan, lens dirt, text, low bitrate',
      aspectRatio: '16:9',
      previewImageUrl: '/src/assets/images/template_astral_world_1798503290455.jpg',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 25,
      status: 'approved',
      usesCount: 214,
      featured: true,
      createdAt: now,
    },
    {
      id: 'tpl_carbon_explorer',
      title: 'Obsidian Carbon Explorer Bible',
      category: 'Character Bible',
      type: 'character',
      description: 'Consistent sci-fi protagonist specification featuring woven carbon armor and subtle violet seam illumination.',
      prompt: 'Original sci-fi explorer protagonist, late 20s, sharp observant gaze, tied-back dark hair, tailored obsidian woven carbon armor with micro-matte finish and subtle glowing violet seam lines, utility harness, calm poised stance against dark smoky slate backdrop, consistent facial structure across front, profile, and three-quarter turnaround views.',
      negativePrompt: 'extra limbs, inconsistent face, bright neon green, cartoon proportions',
      aspectRatio: '3:4',
      previewImageUrl: '/src/assets/images/template_character_concept_1798503290859.jpg',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 20,
      status: 'approved',
      usesCount: 196,
      featured: true,
      createdAt: now,
    },
    {
      id: 'tpl_vertical_launch_reel',
      title: 'Vertical Product Reveal Reel',
      category: 'Social Reels',
      type: 'video',
      description: 'High-impact 9:16 orbit shot for luxury tech product drops and mobile social launch campaigns.',
      prompt: 'Vertical 9:16 luxury studio product reveal: a sleek matte black monolith device rotates slowly out of soft violet volumetric mist onto wet dark slate, razor-sharp specular edge light sweeping across chamfered glass corners, subtle micro-droplets shimmering, smooth robotic motion control camera, cinematic commercial grade.',
      negativePrompt: 'text overlays, watermarks, jittery frames, washed out shadows',
      aspectRatio: '9:16',
      previewImageUrl: '/src/assets/images/hero_infinity_sculpture_1798503289560.jpg',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 0,
      status: 'approved',
      usesCount: 358,
      featured: false,
      createdAt: now,
    },
    {
      id: 'tpl_cinematic_rain_alley',
      title: 'Midnight Rain Anamorphic Frame',
      category: 'Cinematic',
      type: 'prompt',
      description: 'Moody 21:9 anamorphic prompt blueprint for rain-slicked reflections and restrained violet signage bokeh.',
      prompt: 'Anamorphic 2.39:1 wide shot of a quiet obsidian city walkway right after midnight rain, mirror-smooth wet asphalt reflecting deep indigo and muted violet architectural light strips, lone silhouette walking away holding a translucent dark umbrella, subtle film grain, Kodak Vision3 500T color grading, 40mm Panavision lens.',
      negativePrompt: 'crowded clutter, harsh green tint, oversaturated bloom, text logos',
      aspectRatio: '16:9',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 0,
      status: 'approved',
      usesCount: 164,
      featured: false,
      createdAt: now,
    },
    {
      id: 'tpl_architect_prompt_pack',
      title: 'Luxury Dark Brand Identity Pack',
      category: 'Product 3D',
      type: 'prompt',
      description: 'Structured art-direction prompt system for cohesive obsidian packaging, hero banners, and launch films.',
      prompt: 'Minimalist luxury hardware packaging mockup resting on matte smoked basalt, ultra-clean debossed geometric lines, soft overhead diffused key light balanced with subtle amethyst rim bounce, architectural shadows, studio color precision, zero printed text.',
      negativePrompt: 'cheap plastic, bright rainbow glare, messy props, distorted perspective',
      aspectRatio: '4:3',
      authorId: 'system',
      authorName: 'BK Infinity Studio',
      isOfficial: true,
      priceCredits: 30,
      status: 'approved',
      usesCount: 142,
      featured: false,
      createdAt: now,
    },
  ];
}

function createEmptyDb(): DatabaseSchema {
  return {
    version: 1,
    users: [],
    transactions: [],
    projects: [],
    templates: createInitialTemplates(),
    purchases: [],
    generationLogs: [],
    adminSetup: { claimed: false },
  };
}

let dbCache: DatabaseSchema | null = null;

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
}

export function loadDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  ensureDirs();
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (!parsed.templates || parsed.templates.length === 0) {
        parsed.templates = createInitialTemplates();
      }
      parsed.users = parsed.users || [];
      parsed.transactions = parsed.transactions || [];
      parsed.projects = parsed.projects || [];
      parsed.purchases = parsed.purchases || [];
      parsed.generationLogs = parsed.generationLogs || [];
      parsed.adminSetup = parsed.adminSetup || { claimed: false };
      dbCache = parsed;
      return dbCache;
    }
  } catch (err) {
    console.error('Failed to read database file, initializing fresh store:', err);
  }
  dbCache = createEmptyDb();
  persistDb(dbCache);
  return dbCache;
}

export function persistDb(db: DatabaseSchema): void {
  ensureDirs();
  dbCache = db;
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    planId: user.planId,
    credits: user.credits,
    suspended: user.suspended,
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
  };
}

export function recordTransaction(
  db: DatabaseSchema,
  user: UserRecord,
  amount: number,
  type: CreditTransaction['type'],
  description: string
): CreditTransaction {
  user.credits = Math.max(0, user.credits + amount);
  const tx: CreditTransaction = {
    id: `tx_${crypto.randomBytes(6).toString('hex')}`,
    userId: user.id,
    amount,
    balanceAfter: user.credits,
    type,
    description,
    createdAt: new Date().toISOString(),
  };
  db.transactions.unshift(tx);
  if (db.transactions.length > 2000) {
    db.transactions = db.transactions.slice(0, 2000);
  }
  return tx;
}

export function recordGenerationLog(
  db: DatabaseSchema,
  log: Omit<GenerationLog, 'id' | 'createdAt'>
): void {
  db.generationLogs.unshift({
    ...log,
    id: `gen_${crypto.randomBytes(6).toString('hex')}`,
    createdAt: new Date().toISOString(),
  });
  if (db.generationLogs.length > 2000) {
    db.generationLogs = db.generationLogs.slice(0, 2000);
  }
}

export function saveBinaryAsset(buffer: Buffer, extension: string): string {
  ensureDirs();
  const cleanExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const filename = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${cleanExt}`;
  const fullPath = path.resolve(ASSETS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `/api/assets/${filename}`;
}

export function getCreditsForImage(model: string, resolution: string): number {
  if (model === 'gemini-nano-banana-3') {
    if (resolution === '4K') return CREDIT_COSTS.image_pro_4k;
    if (resolution === '2K') return CREDIT_COSTS.image_pro_2k;
    return CREDIT_COSTS.image_pro_1k;
  }
  return CREDIT_COSTS.image_standard;
}

export function getCreditsForVideo(resolution: string, durationSec: number): number {
  const clamped = Math.max(3, Math.min(15, Math.round(durationSec)));
  let cost = CREDIT_COSTS.video_base;
  if (clamped > 5) {
    cost += (clamped - 5) * CREDIT_COSTS.video_per_extra_sec;
  }
  if (resolution === '1080p') cost += CREDIT_COSTS.video_1080p_addon;
  if (resolution === '4k') cost += CREDIT_COSTS.video_4k_addon;
  return cost;
}

export function findProjectById(db: DatabaseSchema, id: string): ProjectRecord | undefined {
  return db.projects.find((p) => p.id === id);
}

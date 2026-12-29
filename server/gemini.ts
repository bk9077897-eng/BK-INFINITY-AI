import { GoogleGenAI } from '@google/genai';

export const STANDARD_TEXT_MODEL = 'gemini-helium';
export const STANDARD_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';
export const PRO_IMAGE_MODEL = 'gemini-nano-banana-3';
export const VIDEO_MODEL = 'gemini-omni-1.2-flash';

function getApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() || '';
}

function getStandardAi(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured. Open Settings > Secrets to configure your API key.',
      503,
      'API_KEY_MISSING'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function getMediaBetaAi(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured. Open Settings > Secrets to configure your API key.',
      503,
      'API_KEY_MISSING'
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

export class GeminiServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = 'UPSTREAM_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function normalizeGeminiError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) return error;
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return new GeminiServiceError(
      'The configured API key was rejected or lacks access to this model. Please verify your key in Settings > Secrets.',
      403,
      'PERMISSION_DENIED'
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return new GeminiServiceError(
      'This model hit a rate or quota limit. Image and video generation models require a billing-enabled API key in Settings > Secrets.',
      429,
      'QUOTA_EXHAUSTED'
    );
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return new GeminiServiceError(
      'The requested AI model endpoint is currently unavailable for this API key.',
      404,
      'MODEL_NOT_FOUND'
    );
  }
  if (lower.includes('safety') || lower.includes('prohibited') || lower.includes('blocked')) {
    return new GeminiServiceError(
      'The prompt was blocked by content safety policies. Please revise the prompt and try again.',
      400,
      'CONTENT_BLOCKED'
    );
  }
  return new GeminiServiceError(
    raw || 'AI generation failed unexpectedly. Please try again.',
    502,
    'GENERATION_FAILED'
  );
}

export async function enhancePromptWithAI(params: {
  prompt: string;
  target: 'image' | 'video';
  style?: string;
}): Promise<{ enhancedPrompt: string; negativePrompt: string; notes: string }> {
  const ai = getStandardAi();
  try {
    const interaction = await ai.interactions.create({
      model: STANDARD_TEXT_MODEL,
      system_instruction:
        'You are a world-class cinematic creative director and prompt engineer for AI image and video generation. Transform rough ideas into richly detailed, cohesive production prompts specifying subject, composition, lens/camera motion, lighting, surface texture, atmosphere, and color palette. Keep it concise, grounded, and free of buzzwords like "masterpiece" or "8k" spam.',
      input: `Target medium: ${params.target}\nPreferred style: ${params.style || 'Cinematic realistic'}\nOriginal prompt: ${params.prompt}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            enhancedPrompt: { type: 'string' },
            negativePrompt: { type: 'string' },
            notes: { type: 'string' },
          },
          required: ['enhancedPrompt', 'negativePrompt', 'notes'],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      enhancedPrompt?: string;
      negativePrompt?: string;
      notes?: string;
    };
    if (!parsed.enhancedPrompt) {
      throw new GeminiServiceError('Model returned an empty prompt enhancement.', 502);
    }
    return {
      enhancedPrompt: parsed.enhancedPrompt,
      negativePrompt: parsed.negativePrompt || 'blurry, distorted anatomy, watermark, low contrast, text overlay',
      notes: parsed.notes || 'Refined composition, lighting, and camera cues.',
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export async function generatePromptBlueprint(params: {
  concept: string;
  medium: 'image' | 'video';
  style: string;
  mood: string;
  aspectRatio: string;
}): Promise<{
  title: string;
  primaryPrompt: string;
  negativePrompt: string;
  cameraSpec: string;
  lightingSpec: string;
  variations: Array<{ label: string; prompt: string }>;
}> {
  const ai = getStandardAi();
  try {
    const interaction = await ai.interactions.create({
      model: STANDARD_TEXT_MODEL,
      system_instruction:
        'You are the lead prompt architect at BK INFINITY AI. Generate production-ready visual prompts for professional creators with concrete camera optics, lighting setup, color palette, and three distinct creative variations.',
      input: [
        `Concept: ${params.concept}`,
        `Medium: ${params.medium}`,
        `Visual Style: ${params.style}`,
        `Mood: ${params.mood}`,
        `Aspect Ratio: ${params.aspectRatio}`,
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            primaryPrompt: { type: 'string' },
            negativePrompt: { type: 'string' },
            cameraSpec: { type: 'string' },
            lightingSpec: { type: 'string' },
            variations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  prompt: { type: 'string' },
                },
                required: ['label', 'prompt'],
              },
            },
          },
          required: ['title', 'primaryPrompt', 'negativePrompt', 'cameraSpec', 'lightingSpec', 'variations'],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      title?: string;
      primaryPrompt?: string;
      negativePrompt?: string;
      cameraSpec?: string;
      lightingSpec?: string;
      variations?: Array<{ label: string; prompt: string }>;
    };

    if (!parsed.primaryPrompt) {
      throw new GeminiServiceError('Model returned an empty prompt blueprint.', 502);
    }

    return {
      title: parsed.title || params.concept.slice(0, 60),
      primaryPrompt: parsed.primaryPrompt,
      negativePrompt: parsed.negativePrompt || 'watermark, blurry, oversaturated, distorted proportions',
      cameraSpec: parsed.cameraSpec || '35mm prime lens, shallow depth of field',
      lightingSpec: parsed.lightingSpec || 'Soft directional key with controlled rim light',
      variations: Array.isArray(parsed.variations) ? parsed.variations.slice(0, 3) : [],
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export async function generateCharacterBible(params: {
  name: string;
  archetype: string;
  genre: string;
  traits: string;
  palette: string;
}): Promise<{
  name: string;
  summary: string;
  identityAnchor: string;
  wardrobeSpec: string;
  turnaroundPrompt: string;
  expressionPrompts: Array<{ emotion: string; prompt: string }>;
  scenePrompts: Array<{ setting: string; prompt: string }>;
  negativePrompt: string;
}> {
  const ai = getStandardAi();
  try {
    const interaction = await ai.interactions.create({
      model: STANDARD_TEXT_MODEL,
      system_instruction:
        'You are a senior character concept director designing reusable AI character consistency bibles. Produce exact visual identity anchor phrases (face, eyes, hair, age, build, unique marks) so image and video models reproduce the exact same character across every angle, expression, and environment.',
      input: [
        `Character Name: ${params.name}`,
        `Archetype / Role: ${params.archetype}`,
        `Genre / World: ${params.genre}`,
        `Physical Traits & Personality: ${params.traits}`,
        `Color Palette & Styling: ${params.palette}`,
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            summary: { type: 'string' },
            identityAnchor: { type: 'string' },
            wardrobeSpec: { type: 'string' },
            turnaroundPrompt: { type: 'string' },
            expressionPrompts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  emotion: { type: 'string' },
                  prompt: { type: 'string' },
                },
                required: ['emotion', 'prompt'],
              },
            },
            scenePrompts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  setting: { type: 'string' },
                  prompt: { type: 'string' },
                },
                required: ['setting', 'prompt'],
              },
            },
            negativePrompt: { type: 'string' },
          },
          required: [
            'name',
            'summary',
            'identityAnchor',
            'wardrobeSpec',
            'turnaroundPrompt',
            'expressionPrompts',
            'scenePrompts',
            'negativePrompt',
          ],
        },
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      name?: string;
      summary?: string;
      identityAnchor?: string;
      wardrobeSpec?: string;
      turnaroundPrompt?: string;
      expressionPrompts?: Array<{ emotion: string; prompt: string }>;
      scenePrompts?: Array<{ setting: string; prompt: string }>;
      negativePrompt?: string;
    };

    if (!parsed.identityAnchor || !parsed.turnaroundPrompt) {
      throw new GeminiServiceError('Model returned an incomplete character bible.', 502);
    }

    return {
      name: parsed.name || params.name,
      summary: parsed.summary || '',
      identityAnchor: parsed.identityAnchor,
      wardrobeSpec: parsed.wardrobeSpec || '',
      turnaroundPrompt: parsed.turnaroundPrompt,
      expressionPrompts: Array.isArray(parsed.expressionPrompts) ? parsed.expressionPrompts : [],
      scenePrompts: Array.isArray(parsed.scenePrompts) ? parsed.scenePrompts : [],
      negativePrompt: parsed.negativePrompt || 'inconsistent face, extra limbs, watermark, blurry',
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export async function generateImageWithAI(params: {
  prompt: string;
  negativePrompt?: string;
  model: 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-3';
  aspectRatio: string;
  resolution: '1K' | '2K' | '4K';
  referenceImageBase64?: string;
  referenceMimeType?: string;
}): Promise<{ buffer: Buffer; mimeType: string; extension: string }> {
  const ai = getStandardAi();
  const fullPrompt = params.negativePrompt?.trim()
    ? `${params.prompt.trim()}\nAvoid: ${params.negativePrompt.trim()}`
    : params.prompt.trim();

  const input:
    | string
    | Array<{ type: 'image'; data: string; mime_type: string } | { type: 'text'; text: string }> =
    params.referenceImageBase64 && params.referenceMimeType
      ? [
          {
            type: 'image',
            data: params.referenceImageBase64,
            mime_type: params.referenceMimeType,
          },
          {
            type: 'text',
            text: fullPrompt,
          },
        ]
      : fullPrompt;

  const responseFormat: {
    type: 'image';
    aspect_ratio: string;
    image_size?: '1K' | '2K' | '4K';
  } =
    params.model === PRO_IMAGE_MODEL
      ? {
          type: 'image',
          aspect_ratio: params.aspectRatio,
          image_size: params.resolution,
        }
      : {
          type: 'image',
          aspect_ratio: params.aspectRatio,
        };

  try {
    const interaction = await ai.interactions.create({
      model: params.model,
      input,
      response_format: responseFormat,
      store: false,
    });

    const img = interaction.output_image;
    if (!img?.data) {
      throw new GeminiServiceError(
        `No image output was returned by ${params.model}.`,
        502,
        'EMPTY_IMAGE_OUTPUT'
      );
    }

    const mimeType = img.mime_type || 'image/png';
    const extension = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
    return {
      buffer: Buffer.from(img.data, 'base64'),
      mimeType,
      extension,
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export async function generateVideoWithAI(params: {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: string;
  resolution: '360p' | '720p' | '1080p' | '4k';
  referenceImageBase64?: string;
  referenceMimeType?: string;
}): Promise<{ buffer: Buffer; mimeType: string; extension: string }> {
  const mediaBetaAi = getMediaBetaAi();

  const input:
    | string
    | Array<{ type: 'image'; data: string; mime_type: string } | { type: 'text'; text: string }> =
    params.referenceImageBase64 && params.referenceMimeType
      ? [
          {
            type: 'image',
            data: params.referenceImageBase64,
            mime_type: params.referenceMimeType,
          },
          {
            type: 'text',
            text: params.prompt.trim(),
          },
        ]
      : params.prompt.trim();

  try {
    const interaction = await mediaBetaAi.interactions.create(
      {
        model: VIDEO_MODEL,
        input,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: params.aspectRatio,
          duration: params.duration,
          resolution: params.resolution,
        },
      },
      { timeout: 300_000 }
    );

    const videoPart = interaction.output_video;
    let videoBuffer: Buffer;
    const mimeType = videoPart?.mime_type || 'video/mp4';

    if (videoPart?.data) {
      videoBuffer = Buffer.from(videoPart.data, 'base64');
    } else if (videoPart?.uri) {
      const parsedUri = new URL(videoPart.uri);
      if (
        parsedUri.protocol !== 'https:' ||
        parsedUri.hostname !== 'generativelanguage.googleapis.com'
      ) {
        throw new GeminiServiceError('Unexpected video output host returned by provider.', 502);
      }
      const upstream = await fetch(parsedUri, {
        headers: { 'x-goog-api-key': getApiKey() },
      });
      if (!upstream.ok) {
        throw new GeminiServiceError(`Video download failed with HTTP ${upstream.status}.`, 502);
      }
      videoBuffer = Buffer.from(await upstream.arrayBuffer());
    } else {
      throw new GeminiServiceError(
        `No video output returned (status: ${interaction.status ?? 'unknown'}).`,
        502,
        'EMPTY_VIDEO_OUTPUT'
      );
    }

    return {
      buffer: videoBuffer,
      mimeType,
      extension: mimeType.includes('webm') ? 'webm' : 'mp4',
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export function getProviderCapabilityStatus() {
  const hasGeminiKey = Boolean(getApiKey());
  return {
    geminiKeyConfigured: hasGeminiKey,
    textModel: STANDARD_TEXT_MODEL,
    standardImageModel: STANDARD_IMAGE_MODEL,
    proImageModel: PRO_IMAGE_MODEL,
    videoModel: VIDEO_MODEL,
    billingProvider: 'preview_sandbox',
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
    supabaseConfigured: Boolean(process.env.SUPABASE_URL?.trim()),
  };
}

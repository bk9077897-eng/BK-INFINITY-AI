export type UserRole = 'creator' | 'admin';
export type PlanId = 'free' | 'pro' | 'studio';
export type ProjectType = 'image' | 'video' | 'prompt' | 'character';
export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export type StudioView =
  | 'overview'
  | 'image'
  | 'video'
  | 'prompt'
  | 'character'
  | 'templates'
  | 'marketplace'
  | 'gallery'
  | 'wallet'
  | 'subscriptions'
  | 'admin'
  | 'docs';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  planId: PlanId;
  credits: number;
  suspended: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface PlanSpec {
  id: PlanId;
  name: string;
  audience: string;
  priceMonthlyUsd: number;
  monthlyCredits: number;
  maxResolution: string;
  features: string[];
}

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  priceUsd: number;
  bonus: number;
}

export interface CreditCosts {
  prompt: number;
  enhance: number;
  character: number;
  image_standard: number;
  image_pro_1k: number;
  image_pro_2k: number;
  image_pro_4k: number;
  video_base: number;
  video_1080p_addon: number;
  video_4k_addon: number;
  video_per_extra_sec: number;
}

export interface ProviderStatus {
  geminiKeyConfigured: boolean;
  textModel: string;
  standardImageModel: string;
  proImageModel: string;
  videoModel: string;
  billingProvider: string;
  stripeConfigured: boolean;
  supabaseConfigured: boolean;
}

export interface AppConfig {
  plans: PlanSpec[];
  creditPacks: CreditPack[];
  creditCosts: CreditCosts;
  providers: ProviderStatus;
  adminSetup: {
    hasEnvPasscode: boolean;
    claimed: boolean;
    needsFirstRunSetup: boolean;
  };
}

export interface CreditTransaction {
  id: string;
  userId: string;
  amount: number;
  balanceAfter: number;
  type: string;
  description: string;
  createdAt: string;
}

export interface PromptBlueprintResult {
  title: string;
  primaryPrompt: string;
  negativePrompt: string;
  cameraSpec: string;
  lightingSpec: string;
  variations: Array<{ label: string; prompt: string }>;
}

export interface CharacterBibleResult {
  name: string;
  summary: string;
  identityAnchor: string;
  wardrobeSpec: string;
  turnaroundPrompt: string;
  expressionPrompts: Array<{ emotion: string; prompt: string }>;
  scenePrompts: Array<{ setting: string; prompt: string }>;
  negativePrompt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  type: ProjectType;
  title: string;
  prompt: string;
  negativePrompt?: string;
  model: string;
  aspectRatio?: string;
  resolution?: string;
  duration?: string;
  assetUrl?: string;
  mimeType?: string;
  structuredData?: Record<string, unknown>;
  creditsUsed: number;
  publishedToMarketplace: boolean;
  createdAt: string;
}

export interface TemplateRecord {
  id: string;
  title: string;
  category: 'Cinematic' | 'Product 3D' | 'Portraits' | 'Sci-Fi Worlds' | 'Character Bible' | 'Social Reels';
  type: ProjectType;
  description: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio: string;
  previewImageUrl?: string;
  authorId: string;
  authorName: string;
  isOfficial: boolean;
  priceCredits: number;
  status: ModerationStatus;
  usesCount: number;
  featured: boolean;
  unlocked?: boolean;
  createdAt: string;
}

export interface StudioPrefill {
  prompt?: string;
  negativePrompt?: string;
  aspectRatio?: string;
  title?: string;
  referenceImageDataUrl?: string;
}

export interface AdminOverviewData {
  metrics: {
    totalUsers: number;
    activeSubscribers: number;
    totalProjects: number;
    totalGenerations: number;
    succeededGenerations: number;
    failedGenerations: number;
    pendingTemplates: number;
    totalCreditsSpent: number;
    totalCreditsRefunded: number;
  };
  usageByModule: Record<string, number>;
  planCounts: Record<PlanId, number>;
  recentLogs: Array<{
    id: string;
    userId: string;
    userEmail: string;
    type: string;
    model: string;
    creditsCharged: number;
    status: 'succeeded' | 'failed';
    errorMessage?: string;
    latencyMs: number;
    createdAt: string;
  }>;
  providers: ProviderStatus;
}

export interface AdminUserRow extends PublicUser {
  projectCount: number;
  generationCount: number;
}

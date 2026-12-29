export type UserRole = 'creator' | 'admin';
export type PlanId = 'free' | 'pro' | 'studio';
export type ProjectType = 'image' | 'video' | 'prompt' | 'character';
export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  planId: PlanId;
  credits: number;
  suspended: boolean;
  createdAt: string;
  lastActiveAt: string;
}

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

export interface CreditTransaction {
  id: string;
  userId: string;
  amount: number; // positive credit, negative debit
  balanceAfter: number;
  type: 'signup_bonus' | 'generation' | 'refund' | 'topup' | 'subscription' | 'marketplace_buy' | 'marketplace_sale' | 'admin_adjust';
  description: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  type: ProjectType;
  title: string;
  prompt: string;
  enhancedPrompt?: string;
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
  createdAt: string;
}

export interface MarketplacePurchase {
  id: string;
  buyerId: string;
  templateId: string;
  priceCredits: number;
  createdAt: string;
}

export interface GenerationLog {
  id: string;
  userId: string;
  userEmail: string;
  type: ProjectType | 'enhance';
  model: string;
  creditsCharged: number;
  status: 'succeeded' | 'failed';
  errorMessage?: string;
  latencyMs: number;
  createdAt: string;
}

export interface AdminSetupState {
  claimed: boolean;
  passwordHash?: string;
  claimedByEmail?: string;
  claimedAt?: string;
}

export interface DatabaseSchema {
  version: number;
  users: UserRecord[];
  transactions: CreditTransaction[];
  projects: ProjectRecord[];
  templates: TemplateRecord[];
  purchases: MarketplacePurchase[];
  generationLogs: GenerationLog[];
  adminSetup: AdminSetupState;
}

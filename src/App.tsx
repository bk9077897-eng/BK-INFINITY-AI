import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CreditCard,
  Film,
  FolderOpen,
  ImageIcon,
  LayoutGrid,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  Store,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, setSessionToken } from './lib/api.ts';
import type {
  AppConfig,
  ProjectType,
  PublicUser,
  StudioPrefill,
  StudioView,
} from './lib/types.ts';
import { InfinityMark } from './components/InfinityEmblem.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { ImageStudio } from './components/ImageStudio.tsx';
import { VideoStudio } from './components/VideoStudio.tsx';
import { PromptStudio } from './components/PromptStudio.tsx';
import { CharacterStudio } from './components/CharacterStudio.tsx';
import { TemplateLibrary } from './components/TemplateLibrary.tsx';
import { ProjectGallery } from './components/ProjectGallery.tsx';
import { WalletBilling } from './components/WalletBilling.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { BlueprintsView } from './components/BlueprintsView.tsx';

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{ id: StudioView; label: string; icon: typeof ImageIcon }>;
}> = [
  {
    heading: 'Create',
    items: [
      { id: 'image', label: 'Image Studio', icon: ImageIcon },
      { id: 'video', label: 'Video Studio', icon: Film },
      { id: 'prompt', label: 'Prompt Generator', icon: Sparkles },
      { id: 'character', label: 'Character Studio', icon: UserCheck },
    ],
  },
  {
    heading: 'Explore & Library',
    items: [
      { id: 'templates', label: 'Template Library', icon: LayoutGrid },
      { id: 'marketplace', label: 'Marketplace', icon: Store },
      { id: 'gallery', label: 'Project Gallery', icon: FolderOpen },
    ],
  },
  {
    heading: 'Account & System',
    items: [
      { id: 'wallet', label: 'Credit Wallet', icon: Wallet },
      { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
      { id: 'admin', label: 'Admin Dashboard', icon: Shield },
      { id: 'docs', label: 'Blueprints & Docs', icon: BookOpen },
    ],
  },
];

const VIEW_LABELS: Record<StudioView, string> = {
  overview: 'Studio Home',
  image: 'AI Image Generator',
  video: 'AI Video Generator',
  prompt: 'AI Prompt Generator',
  character: 'Character Prompt Studio',
  templates: 'Template Library',
  marketplace: 'Creator Marketplace',
  gallery: 'Project Gallery',
  wallet: 'Credit Wallet',
  subscriptions: 'Subscriptions',
  admin: 'Admin Dashboard',
  docs: 'Blueprints & Docs',
};

export default function App() {
  const [inStudio, setInStudio] = useState(false);
  const [view, setView] = useState<StudioView>('image');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [imagePrefill, setImagePrefill] = useState<StudioPrefill | null>(null);
  const [videoPrefill, setVideoPrefill] = useState<StudioPrefill | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      const data = await apiRequest<AppConfig>('/api/config');
      setConfig(data);
    } catch {
      // Initial config load retry skipped cleanly
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const enterStudio = (targetView: StudioView = 'image') => {
    setView(targetView);
    setInStudio(true);
    setMobileMenuOpen(false);
  };

  const handleCreditsChange = useCallback((credits: number) => {
    setUser((prev) => (prev ? { ...prev, credits } : prev));
  }, []);

  const handleSignOut = () => {
    setSessionToken(null);
    setUser(null);
    setInStudio(false);
  };

  const sendToImage = (prefill: StudioPrefill) => {
    setImagePrefill(prefill);
    setView('image');
    setInStudio(true);
  };

  const sendToVideo = (prefill: StudioPrefill) => {
    setVideoPrefill(prefill);
    setView('video');
    setInStudio(true);
  };

  const handleUseTemplate = (target: ProjectType, prefill: StudioPrefill) => {
    if (target === 'video') sendToVideo(prefill);
    else sendToImage(prefill);
  };

  if (!inStudio) {
    return (
      <>
        <LandingPage
          plans={config?.plans || []}
          isAuthenticated={Boolean(user)}
          onEnterStudio={enterStudio}
          onOpenAuth={openAuth}
        />
        <AuthModal
          isOpen={authModalOpen}
          initialMode={authMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(u) => {
            setUser(u);
            setInStudio(true);
          }}
        />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#06050A] text-[#F5F3FF]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-violet-300/10 bg-[#0A0812] lg:flex">
        <div className="flex h-16 items-center px-5">
          <button
            type="button"
            onClick={() => setInStudio(false)}
            className="flex items-center gap-2.5 font-display text-base font-semibold tracking-tight text-white"
          >
            <InfinityMark className="h-5 w-8" />
            BK INFINITY AI
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-2 px-3 text-[11px] font-medium text-zinc-500">{group.heading}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setView(item.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-violet-600/20 text-white'
                          : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-300' : 'text-zinc-500'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-violet-300/10 p-4">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{user.name}</p>
                  <p className="truncate text-zinc-500">{user.planId} plan</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="w-full rounded-xl bg-violet-600 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Sign In / Join Free
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col bg-[#0A0812] border-r border-violet-300/15">
            <div className="flex h-16 items-center justify-between px-5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setInStudio(false);
                }}
                className="flex items-center gap-2 font-display text-base font-semibold text-white"
              >
                <InfinityMark className="h-5 w-8" />
                BK INFINITY AI
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.heading}>
                  <p className="mb-1.5 px-3 text-[11px] font-medium text-zinc-500">{group.heading}</p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setView(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                          view === item.id ? 'bg-violet-600/20 text-white' : 'text-zinc-400'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-violet-300/10 bg-[#06050A]/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm">
              <button
                type="button"
                onClick={() => setInStudio(false)}
                className="text-zinc-500 transition-colors hover:text-zinc-300"
              >
                BK Infinity
              </button>
              <span className="mx-2 text-zinc-600">/</span>
              <span className="font-medium text-white">{VIEW_LABELS[view]}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setView('wallet')}
                  className="rounded-lg border border-violet-300/20 bg-violet-500/10 px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-violet-200 transition-colors hover:border-violet-400/50 whitespace-nowrap"
                >
                  {user.credits.toLocaleString()} credits
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {view === 'image' && (
            <ImageStudio
              user={user}
              prefill={imagePrefill}
              onConsumePrefill={() => setImagePrefill(null)}
              onCreditsChange={handleCreditsChange}
              onRequireAuth={() => openAuth('login')}
              onSendToVideo={sendToVideo}
            />
          )}
          {view === 'video' && (
            <VideoStudio
              user={user}
              prefill={videoPrefill}
              onConsumePrefill={() => setVideoPrefill(null)}
              onCreditsChange={handleCreditsChange}
              onRequireAuth={() => openAuth('login')}
            />
          )}
          {view === 'prompt' && (
            <PromptStudio
              user={user}
              onCreditsChange={handleCreditsChange}
              onRequireAuth={() => openAuth('login')}
              onSendToImage={sendToImage}
              onSendToVideo={sendToVideo}
            />
          )}
          {view === 'character' && (
            <CharacterStudio
              user={user}
              onCreditsChange={handleCreditsChange}
              onRequireAuth={() => openAuth('login')}
              onSendToImage={sendToImage}
            />
          )}
          {(view === 'templates' || view === 'marketplace') && (
            <TemplateLibrary
              mode={view === 'marketplace' ? 'marketplace' : 'library'}
              user={user}
              onCreditsChange={handleCreditsChange}
              onRequireAuth={() => openAuth('login')}
              onUseTemplate={handleUseTemplate}
            />
          )}
          {view === 'gallery' && (
            <ProjectGallery
              user={user}
              onRequireAuth={() => openAuth('login')}
              onOpenInStudio={handleUseTemplate}
            />
          )}
          {(view === 'wallet' || view === 'subscriptions') && (
            <WalletBilling
              mode={view}
              user={user}
              plans={config?.plans || []}
              creditPacks={config?.creditPacks || []}
              onUserUpdate={setUser}
              onCreditsChange={handleCreditsChange}
              onRequireAuth={() => openAuth('login')}
            />
          )}
          {view === 'admin' && (
            <AdminDashboard
              user={user}
              config={config}
              onUserUpdate={setUser}
              onRequireAuth={() => openAuth('login')}
              onRefreshConfig={() => void loadConfig()}
            />
          )}
          {view === 'docs' && <BlueprintsView />}
        </main>
      </div>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(u) => setUser(u)}
      />
    </div>
  );
}

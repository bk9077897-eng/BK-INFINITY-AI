import { ArrowRight, Check } from 'lucide-react';
import type { PlanSpec, StudioView } from '../lib/types.ts';
import { InfinityMark, InfinityRibbonCanvas } from './InfinityEmblem.tsx';

const HERO_IMG = '/src/assets/images/hero_infinity_sculpture_1798503289560.jpg';
const PORTRAIT_IMG = '/src/assets/images/template_cyber_portrait_1798503289620.jpg';
const PRODUCT_IMG = '/src/assets/images/template_obsidian_product_1798503289996.jpg';
const WORLD_IMG = '/src/assets/images/template_astral_world_1798503290455.jpg';
const CHAR_IMG = '/src/assets/images/template_character_concept_1798503290859.jpg';

interface LandingPageProps {
  plans: PlanSpec[];
  isAuthenticated: boolean;
  onEnterStudio: (view?: StudioView) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export function LandingPage({
  plans,
  isAuthenticated,
  onEnterStudio,
  onOpenAuth,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#06050A] text-[#F5F3FF]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-violet-300/10 bg-[#06050A]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display text-lg font-semibold tracking-tight text-white"
          >
            <InfinityMark className="h-5 w-9" />
            BK INFINITY AI
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-400 md:flex">
            <a href="#studios" className="shrink-0 whitespace-nowrap transition-colors hover:text-white">
              Studios
            </a>
            <a href="#showcase" className="shrink-0 whitespace-nowrap transition-colors hover:text-white">
              Templates
            </a>
            <button
              type="button"
              onClick={() => onEnterStudio('marketplace')}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Marketplace
            </button>
            <a href="#pricing" className="shrink-0 whitespace-nowrap transition-colors hover:text-white">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => onEnterStudio('docs')}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-white"
            >
              Blueprints
            </button>
          </nav>

          <button
            type="button"
            onClick={() => (isAuthenticated ? onEnterStudio('image') : onOpenAuth('register'))}
            className="shrink-0 whitespace-nowrap rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 bk-violet-glow"
          >
            {isAuthenticated ? 'Open Studio' : 'Start Creating'}
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-violet-300/10">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 55% at 72% 48%, rgba(139, 92, 246, 0.22), rgba(6, 5, 10, 0) 72%)',
          }}
        />
        <div className="bk-subtle-grid pointer-events-none absolute inset-0 opacity-50" />

        <div className="relative mx-auto grid max-w-7xl items-stretch gap-12 px-6 py-16 lg:grid-cols-12 lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-5">
            <p className="text-sm font-medium text-violet-300/90">
              AI Creator Platform · Image, Video, Prompt &amp; Character Studios
            </p>
            <h1
              className="mt-4 font-display text-4xl font-semibold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              Create Beyond Imagination.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-zinc-300">
              BK INFINITY AI unites photorealistic image synthesis, cinematic video generation,
              structured prompt engineering, and character consistency bibles inside one obsidian
              workspace with transparent credit metering and creator monetization.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onEnterStudio('image')}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-violet-500 bk-violet-glow whitespace-nowrap"
              >
                Open Studio
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => (isAuthenticated ? onEnterStudio('gallery') : onOpenAuth('login'))}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-300/20 bg-white/[0.03] px-5 py-3 text-sm font-medium text-zinc-200 transition-colors hover:border-violet-300/40 hover:bg-white/[0.06] whitespace-nowrap"
              >
                {isAuthenticated ? 'View Gallery' : 'Sign In'}
              </button>
            </div>
          </div>

          <div className="relative min-h-[320px] overflow-hidden rounded-2xl border border-violet-300/20 bg-[#0B0814] lg:col-span-7 lg:min-h-[460px]">
            <img
              src={HERO_IMG}
              alt="Smoked obsidian glass infinity sculpture with internal violet refraction light"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            <InfinityRibbonCanvas className="absolute inset-0 h-full w-full opacity-55 mix-blend-screen" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06050A] via-[#06050A]/50 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
              <span>Obsidian Glass Infinity Study</span>
              <span className="tabular-nums text-violet-200/90">16:9 · Pro Studio Composition</span>
            </div>
          </div>
        </div>

        {/* Full-width Studio Summary Strip */}
        <div className="border-t border-violet-300/10 bg-[#0A0812]/80">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-violet-300/10 lg:grid-cols-4">
            {[
              { label: 'Creative Studios', value: '4 Core Engines', note: 'Image · Video · Prompt · Character' },
              { label: 'Server-Side Security', value: 'Zero Key Exposure', note: 'scrypt · HMAC Bearer · Rate Limits' },
              { label: 'Credit Protection', value: 'Auto-Refund Ledger', note: 'Failed generations never charge' },
              { label: 'Multi-Platform Kit', value: 'Web + Blueprints', note: 'Supabase · FastAPI · Flutter' },
            ].map((item) => (
              <div key={item.label} className="px-6 py-6">
                <p className="text-xs text-zinc-400">{item.label}</p>
                <p className="mt-1 font-display text-lg font-semibold text-white">{item.value}</p>
                <p className="mt-1 text-xs text-zinc-500">{item.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Studios Section */}
      <section id="studios" className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-violet-300">Production Modules</p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Every stage of AI filmmaking and design, connected.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {[
            {
              idx: '01',
              title: 'AI Image Generator',
              meta: 'Standard 1K · Pro 2K & 4K · Image Editing',
              desc: 'Create commercial stills, product renders, and concept frames with aspect ratio control, negative prompts, and reference image editing. Powered by server-side Gemini image models.',
              view: 'image' as StudioView,
            },
            {
              idx: '02',
              title: 'AI Video Generator',
              meta: 'Text-to-Video · Image-to-Video · 3s to 15s',
              desc: 'Direct smooth 16:9 cinema shots or 9:16 social reels up to 4K using Omni video generation on v1beta endpoints with live elapsed timing and downloadable MP4 outputs.',
              view: 'video' as StudioView,
            },
            {
              idx: '03',
              title: 'AI Prompt Generator & Enhancer',
              meta: 'Camera Optics · Lighting · Variations',
              desc: 'Turn rough creative direction into production-ready prompts specifying lenses, lighting ratios, mood, and three structured style variations ready to send straight to render.',
              view: 'prompt' as StudioView,
            },
            {
              idx: '04',
              title: 'AI Character Prompt Studio',
              meta: 'Identity Anchor · Turnaround · Expressions',
              desc: 'Build reusable character bibles with locked facial tokens, wardrobe specifications, turnaround sheets, and scene consistency prompts for recurring stories and series.',
              view: 'character' as StudioView,
            },
          ].map((item) => (
            <button
              key={item.idx}
              type="button"
              onClick={() => onEnterStudio(item.view)}
              className="bk-glass group flex flex-col items-start rounded-2xl p-7 text-left transition-all hover:border-violet-400/40"
            >
              <div className="flex w-full items-center justify-between text-xs text-zinc-400">
                <span className="font-mono tabular-nums text-violet-300">{item.idx}</span>
                <span>{item.meta}</span>
              </div>
              <h3 className="mt-4 font-display text-2xl font-semibold text-white transition-colors group-hover:text-violet-200">
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">{item.desc}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-violet-300 transition-transform group-hover:translate-x-0.5">
                Launch studio
                <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Visual Templates */}
      <section id="showcase" className="border-y border-violet-300/10 bg-[#0A0812]/60 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-violet-300">Creator Template Library</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
                Curated starting points built for high-contrast art direction.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEnterStudio('templates')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-300 transition-colors hover:text-violet-200"
            >
              Browse full library
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: 'Violet Rim Editorial', meta: 'Portraits · 4:3', img: PORTRAIT_IMG },
              { title: 'Basalt Acoustic Product', meta: 'Product 3D · 4:3', img: PRODUCT_IMG },
              { title: 'Brutalist Twilight Pavilion', meta: 'Sci-Fi Video · 16:9', img: WORLD_IMG },
              { title: 'Carbon Explorer Bible', meta: 'Character · 3:4', img: CHAR_IMG },
            ].map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={() => onEnterStudio('templates')}
                className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-violet-300/15 bg-[#0E0B18] text-left"
              >
                <img
                  src={card.img}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-xs text-violet-200/85">{card.meta}</p>
                  <p className="mt-1 font-display text-lg font-semibold text-white">{card.title}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-violet-300">Transparent Credit Plans</p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
            Scale from first experiments to full production.
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Credits deduct server-side only after validation, and automatically refund on failed upstream calls.
            Payment checkout operates in preview sandbox mode until Stripe or Razorpay credentials are connected.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const highlighted = plan.id === 'pro';
            return (
              <div
                key={plan.id}
                className={`flex flex-col rounded-2xl p-7 ${
                  highlighted ? 'bk-glass-elevated border-violet-400/45' : 'bk-glass'
                }`}
              >
                <p className="text-xs font-medium text-violet-300">{plan.audience}</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-white">{plan.name}</h3>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-semibold tabular-nums text-white">
                    ${plan.priceMonthlyUsd}
                  </span>
                  <span className="text-sm text-zinc-400">/ month</span>
                </div>
                <p className="mt-2 font-mono text-xs tabular-nums text-zinc-400">
                  {plan.monthlyCredits.toLocaleString()} credits · Up to {plan.maxResolution}
                </p>

                <ul className="mt-6 flex-1 space-y-3 text-sm text-zinc-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onEnterStudio('subscriptions')}
                  className={`mt-8 w-full rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                    highlighted
                      ? 'bg-violet-600 text-white hover:bg-violet-500 bk-violet-glow'
                      : 'border border-violet-300/20 bg-white/[0.04] text-zinc-100 hover:border-violet-300/40 hover:bg-white/[0.08]'
                  }`}
                >
                  Choose {plan.name}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-violet-300/10 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-zinc-500 sm:flex-row">
          <div className="flex items-center gap-2 text-zinc-300">
            <InfinityMark className="h-4 w-7" />
            <span className="font-display font-medium">BK INFINITY AI</span>
            <span className="text-zinc-600">·</span>
            <span>Create Beyond Imagination</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => onEnterStudio('templates')} className="hover:text-zinc-200">
              Templates
            </button>
            <button type="button" onClick={() => onEnterStudio('marketplace')} className="hover:text-zinc-200">
              Marketplace
            </button>
            <button type="button" onClick={() => onEnterStudio('docs')} className="hover:text-zinc-200">
              Architecture Blueprints
            </button>
            <button type="button" onClick={() => onEnterStudio('admin')} className="hover:text-zinc-200">
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

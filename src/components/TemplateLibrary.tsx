import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Lock, Plus, Search, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { ProjectType, PublicUser, StudioPrefill, TemplateRecord } from '../lib/types.ts';

interface TemplateLibraryProps {
  mode: 'library' | 'marketplace';
  user: PublicUser | null;
  onCreditsChange: (credits: number) => void;
  onRequireAuth: () => void;
  onUseTemplate: (target: ProjectType, prefill: StudioPrefill) => void;
}

const CATEGORIES = [
  'All',
  'Cinematic',
  'Product 3D',
  'Portraits',
  'Sci-Fi Worlds',
  'Character Bible',
  'Social Reels',
] as const;

export function TemplateLibrary({
  mode,
  user,
  onCreditsChange,
  onRequireAuth,
  onUseTemplate,
}: TemplateLibraryProps) {
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<TemplateRecord | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [showSubmit, setShowSubmit] = useState(false);

  // Submission form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<TemplateRecord['category']>('Cinematic');
  const [newType, setNewType] = useState<ProjectType>('image');
  const [newDesc, setNewDesc] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newPrice, setNewPrice] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (category !== 'All') qs.set('category', category);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<{ templates: TemplateRecord[] }>(
        `/api/templates?${qs.toString()}`
      );
      const filtered =
        mode === 'marketplace'
          ? res.templates.filter((t) => t.priceCredits > 0 || !t.isOfficial)
          : res.templates;
      setTemplates(filtered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load templates.');
    } finally {
      setLoading(false);
    }
  }, [category, search, mode]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates, user?.id]);

  const handleUse = async (tpl: TemplateRecord) => {
    if (!tpl.unlocked && tpl.priceCredits > 0) {
      setSelected(tpl);
      return;
    }
    try {
      await apiRequest(`/api/templates/${tpl.id}/use`, { method: 'POST' });
    } catch {
      // Non-fatal counter increment
    }
    onUseTemplate(tpl.type === 'character' ? 'image' : tpl.type === 'prompt' ? 'image' : tpl.type, {
      prompt: tpl.prompt,
      negativePrompt: tpl.negativePrompt,
      aspectRatio: tpl.aspectRatio,
      title: tpl.title,
    });
  };

  const handleBuy = async (tpl: TemplateRecord) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBuyingId(tpl.id);
    setError('');
    try {
      const res = await apiRequest<{
        unlocked: boolean;
        template: TemplateRecord;
        creditsRemaining: number;
      }>(`/api/marketplace/${tpl.id}/buy`, { method: 'POST' });
      onCreditsChange(res.creditsRemaining);
      setTemplates((prev) =>
        prev.map((item) =>
          item.id === tpl.id ? { ...res.template, unlocked: true } : item
        )
      );
      setSelected({ ...res.template, unlocked: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBuyingId(null);
    }
  };

  const handleCreateTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await apiRequest('/api/templates', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory,
          type: newType,
          description: newDesc.trim(),
          prompt: newPrompt.trim(),
          priceCredits: newPrice,
          aspectRatio: newType === 'video' ? '16:9' : '4:3',
        }),
      });
      setShowSubmit(false);
      setNewTitle('');
      setNewDesc('');
      setNewPrompt('');
      setNewPrice(0);
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            {mode === 'marketplace' ? 'Creator Marketplace' : 'Creator Template Library'}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {mode === 'marketplace'
              ? 'Unlock premium creator prompt systems with credits · Authors earn 80% per unlock'
              : 'Launch curated obsidian, product, cinematic, and character prompts straight into any studio'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="w-56 rounded-xl border border-violet-300/15 bg-black/45 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => (user ? setShowSubmit(true) : onRequireAuth())}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Submit Template
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              category === cat
                ? 'bg-violet-600 text-white'
                : 'bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="bk-glass rounded-2xl p-10 text-center">
          <p className="font-display text-lg font-medium text-white">No templates match this filter</p>
          <p className="mt-1 text-sm text-zinc-400">Try another category or publish the first template in this niche.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="bk-glass flex flex-col overflow-hidden rounded-2xl transition-colors hover:border-violet-400/40"
            >
              {tpl.previewImageUrl ? (
                <button
                  type="button"
                  onClick={() => setSelected(tpl)}
                  className="relative h-44 w-full overflow-hidden bg-black text-left"
                >
                  <img
                    src={tpl.previewImageUrl}
                    alt={tpl.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelected(tpl)}
                  className="flex h-32 w-full flex-col justify-end bg-gradient-to-br from-violet-950/60 via-[#0E0B18] to-black p-5 text-left"
                >
                  <span className="font-mono text-xs text-violet-300">{tpl.type.toUpperCase()}</span>
                </button>
              )}

              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs text-zinc-400">
                  {tpl.category} · {tpl.aspectRatio} ·{' '}
                  <span className="tabular-nums">{tpl.usesCount} uses</span>
                  {tpl.status === 'pending' && ' · Pending review'}
                </p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-white">{tpl.title}</h3>
                <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-zinc-400">
                  {tpl.description}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-violet-300/10 pt-3.5 text-xs">
                  <span className="font-mono tabular-nums text-zinc-300">
                    {tpl.priceCredits === 0
                      ? 'Free'
                      : tpl.unlocked
                      ? 'Unlocked'
                      : `${tpl.priceCredits} cr`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelected(tpl)}
                      className="text-zinc-400 transition-colors hover:text-white"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUse(tpl)}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-600/25 px-3 py-1.5 font-medium text-violet-200 transition-colors hover:bg-violet-600/45"
                    >
                      {!tpl.unlocked && tpl.priceCredits > 0 ? (
                        <>
                          <Lock className="h-3 w-3" /> Unlock
                        </>
                      ) : (
                        'Use Template'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bk-glass-elevated relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs text-violet-300">
              {selected.category} · by {selected.authorName} · {selected.aspectRatio}
            </p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-white">{selected.title}</h3>
            <p className="mt-2 text-sm text-zinc-400">{selected.description}</p>

            {selected.previewImageUrl && (
              <img
                src={selected.previewImageUrl}
                alt={selected.title}
                referrerPolicy="no-referrer"
                className="mt-4 max-h-64 w-full rounded-xl object-cover"
              />
            )}

            <div className="mt-5">
              <p className="mb-1.5 text-xs font-medium text-zinc-300">Prompt Specification</p>
              <div className="rounded-xl bg-black/50 p-4 text-xs leading-relaxed text-zinc-200">
                {selected.prompt}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white"
              >
                Close
              </button>
              {!selected.unlocked && selected.priceCredits > 0 ? (
                <button
                  type="button"
                  disabled={buyingId === selected.id}
                  onClick={() => handleBuy(selected)}
                  className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
                >
                  {buyingId === selected.id
                    ? 'Unlocking...'
                    : `Unlock for ${selected.priceCredits} Credits`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const tpl = selected;
                    setSelected(null);
                    void handleUse(tpl);
                  }}
                  className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  Open in Studio
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submit Template Modal */}
      {showSubmit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateTemplate}
            className="bk-glass-elevated relative w-full max-w-lg space-y-4 rounded-2xl p-6"
          >
            <button
              type="button"
              onClick={() => setShowSubmit(false)}
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-xl font-semibold text-white">Submit Community Template</h3>
            <p className="text-xs text-zinc-400">
              Non-admin submissions enter the moderation queue before appearing publicly.
            </p>

            <input
              required
              minLength={3}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Template title"
              className="w-full rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as TemplateRecord['category'])}
                className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 text-xs text-white"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as ProjectType)}
                className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 text-xs text-white"
              >
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="prompt">Prompt</option>
                <option value="character">Character</option>
              </select>
              <input
                type="number"
                min={0}
                max={500}
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                placeholder="Price cr"
                className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 font-mono text-xs tabular-nums text-white"
              />
            </div>
            <input
              required
              minLength={10}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description of what this template produces"
              className="w-full rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
            <textarea
              required
              minLength={10}
              rows={4}
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="Full production prompt..."
              className="w-full resize-none rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmit(false)}
                className="rounded-xl px-4 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit for Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

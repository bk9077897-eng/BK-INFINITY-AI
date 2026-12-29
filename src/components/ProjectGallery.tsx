import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Download, Store, Trash2, X } from 'lucide-react';
import { apiRequest, formatRelativeDate } from '../lib/api.ts';
import type { ProjectRecord, ProjectType, PublicUser, StudioPrefill } from '../lib/types.ts';

interface ProjectGalleryProps {
  user: PublicUser | null;
  onRequireAuth: () => void;
  onOpenInStudio: (target: ProjectType, prefill: StudioPrefill) => void;
}

export function ProjectGallery({
  user,
  onRequireAuth,
  onOpenInStudio,
}: ProjectGalleryProps) {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [filter, setFilter] = useState<'all' | ProjectType>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<ProjectRecord | null>(null);
  const [publishTarget, setPublishTarget] = useState<ProjectRecord | null>(null);
  const [pubDesc, setPubDesc] = useState('');
  const [pubPrice, setPubPrice] = useState(15);
  const [pubCategory, setPubCategory] = useState('Cinematic');
  const [publishing, setPublishing] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ projects: ProjectRecord[] }>(
        `/api/projects?type=${filter}`
      );
      setProjects(res.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load gallery.');
    } finally {
      setLoading(false);
    }
  }, [user, filter]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/projects/${id}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!publishTarget) return;
    setPublishing(true);
    try {
      await apiRequest(`/api/projects/${publishTarget.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({
          category: pubCategory,
          description: pubDesc.trim(),
          priceCredits: pubPrice,
        }),
      });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === publishTarget.id ? { ...p, publishedToMarketplace: true } : p
        )
      );
      setPublishTarget(null);
      setPubDesc('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  };

  if (!user) {
    return (
      <div className="bk-glass rounded-2xl p-12 text-center">
        <h2 className="font-display text-2xl font-semibold text-white">Your Project Gallery</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
          Sign in to access saved images, rendered videos, prompt blueprints, and character bibles across sessions.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 bk-violet-glow"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">User Project Gallery</h2>
          <p className="mt-1 text-sm text-zinc-400">
            <span className="tabular-nums">{projects.length}</span> saved items · Download, remix, or publish to the Marketplace
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-black/40 p-1">
          {(['all', 'image', 'video', 'prompt', 'character'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === t ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t === 'all' ? 'All' : `${t}s`}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="bk-glass rounded-2xl p-12 text-center">
          <p className="font-display text-xl font-semibold text-white">No projects saved yet</p>
          <p className="mt-2 text-sm text-zinc-400">
            Generate your first prompt blueprint, character bible, image, or video to populate this gallery.
          </p>
          <button
            type="button"
            onClick={() => onOpenInStudio('prompt', {})}
            className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500"
          >
            Open Prompt Studio
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <div key={p.id} className="bk-glass flex flex-col overflow-hidden rounded-2xl">
              {p.type === 'image' && p.assetUrl ? (
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="h-44 w-full overflow-hidden bg-black"
                >
                  <img src={p.assetUrl} alt={p.title} className="h-full w-full object-cover" />
                </button>
              ) : p.type === 'video' && p.assetUrl ? (
                <video src={p.assetUrl} controls className="h-44 w-full bg-black object-cover" />
              ) : (
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="flex h-32 w-full flex-col justify-between bg-gradient-to-br from-violet-950/50 via-[#0E0B18] to-black p-4 text-left"
                >
                  <span className="font-mono text-[11px] uppercase text-violet-300">{p.type}</span>
                  <p className="line-clamp-2 text-xs text-zinc-300">{p.prompt}</p>
                </button>
              )}

              <div className="flex flex-1 flex-col p-4">
                <p className="text-[11px] text-zinc-500">
                  {p.type} · <span className="tabular-nums">{p.creditsUsed} cr</span> ·{' '}
                  {formatRelativeDate(p.createdAt)}
                </p>
                <h3 className="mt-1 truncate font-display text-base font-semibold text-white">
                  {p.title}
                </h3>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-violet-300/10 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenInStudio(p.type === 'video' ? 'video' : 'image', {
                        prompt: p.prompt,
                        negativePrompt: p.negativePrompt,
                        aspectRatio: p.aspectRatio,
                        title: p.title,
                      })
                    }
                    className="text-xs font-medium text-violet-300 hover:text-violet-200"
                  >
                    Reuse
                  </button>
                  <div className="flex items-center gap-2">
                    {!p.publishedToMarketplace && (
                      <button
                        type="button"
                        onClick={() => {
                          setPublishTarget(p);
                          setPubDesc(p.prompt.slice(0, 120));
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-violet-300"
                        title="Publish to Marketplace"
                      >
                        <Store className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(p.prompt)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
                      title="Copy prompt"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {p.assetUrl && (
                      <a
                        href={p.assetUrl}
                        download
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bk-glass-elevated relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs text-violet-300">
              {selected.type} · {selected.model} · {formatRelativeDate(selected.createdAt)}
            </p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-white">{selected.title}</h3>
            {selected.type === 'image' && selected.assetUrl && (
              <img src={selected.assetUrl} alt={selected.title} className="mt-4 max-h-96 w-full rounded-xl object-contain bg-black" />
            )}
            <p className="mt-4 rounded-xl bg-black/50 p-4 text-xs leading-relaxed text-zinc-200">
              {selected.prompt}
            </p>
          </div>
        </div>
      )}

      {/* Publish to Marketplace Modal */}
      {publishTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handlePublish}
            className="bk-glass-elevated relative w-full max-w-md space-y-4 rounded-2xl p-6"
          >
            <button
              type="button"
              onClick={() => setPublishTarget(null)}
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-xl font-semibold text-white">Publish to Marketplace</h3>
            <p className="text-xs text-zinc-400">
              Creators earn 80% of every credit unlock after moderation approval.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={pubCategory}
                onChange={(e) => setPubCategory(e.target.value)}
                className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 text-xs text-white"
              >
                <option>Cinematic</option>
                <option>Product 3D</option>
                <option>Portraits</option>
                <option>Sci-Fi Worlds</option>
                <option>Character Bible</option>
                <option>Social Reels</option>
              </select>
              <input
                type="number"
                min={0}
                max={500}
                value={pubPrice}
                onChange={(e) => setPubPrice(Number(e.target.value))}
                className="rounded-xl border border-violet-300/15 bg-black/50 px-3 py-2 font-mono text-xs tabular-nums text-white"
                placeholder="Credits"
              />
            </div>
            <textarea
              required
              minLength={10}
              rows={3}
              value={pubDesc}
              onChange={(e) => setPubDesc(e.target.value)}
              placeholder="Marketplace description..."
              className="w-full resize-none rounded-xl border border-violet-300/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPublishTarget(null)}
                className="rounded-xl px-4 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={publishing}
                className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
              >
                {publishing ? 'Publishing...' : 'Submit Listing'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

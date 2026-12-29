import { useState } from 'react';
import { Check, Copy, ImageIcon, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { CharacterBibleResult, PublicUser, StudioPrefill } from '../lib/types.ts';

interface CharacterStudioProps {
  user: PublicUser | null;
  onCreditsChange: (credits: number) => void;
  onRequireAuth: () => void;
  onSendToImage: (prefill: StudioPrefill) => void;
}

export function CharacterStudio({
  user,
  onCreditsChange,
  onRequireAuth,
  onSendToImage,
}: CharacterStudioProps) {
  const [name, setName] = useState('');
  const [archetype, setArchetype] = useState('');
  const [genre, setGenre] = useState('Neo-noir sci-fi');
  const [traits, setTraits] = useState('');
  const [palette, setPalette] = useState('Obsidian black, muted amethyst, brushed titanium');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bible, setBible] = useState<CharacterBibleResult | null>(null);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleGenerate = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (name.trim().length < 2 || archetype.trim().length < 2 || traits.trim().length < 5) {
      setError('Complete character name, role, and visual traits before generating.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        result: CharacterBibleResult;
        creditsRemaining: number;
      }>('/api/ai/character', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          archetype: archetype.trim(),
          genre: genre.trim(),
          traits: traits.trim(),
          palette: palette.trim(),
        }),
      });
      setBible(res.result);
      onCreditsChange(res.creditsRemaining);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Character bible generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="bk-glass space-y-5 rounded-2xl p-6 xl:col-span-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            AI Character Prompt Studio
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Lock consistent identity tokens, turnaround views, expressions, and scene prompts
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Character Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sera Voss"
              className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Role / Archetype</label>
            <input
              type="text"
              value={archetype}
              onChange={(e) => setArchetype(e.target.value)}
              placeholder="Orbital cartographer"
              className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Genre / World</label>
          <input
            type="text"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Visual Traits, Face, Hair &amp; Personality
          </label>
          <textarea
            rows={4}
            value={traits}
            onChange={(e) => setTraits(e.target.value)}
            placeholder="Early 30s, sharp amber eyes, sleek tied-back dark hair with silver streak, calm focused posture, subtle scar along right brow..."
            className="w-full resize-none rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Wardrobe Color Palette</label>
          <input
            type="text"
            value={palette}
            onChange={(e) => setPalette(e.target.value)}
            className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-violet-500 disabled:opacity-60 bk-violet-glow"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? 'Building Character Bible...' : 'Generate Character Bible · 5 Credits'}
        </button>
      </div>

      <div className="bk-glass flex min-h-[460px] flex-col rounded-2xl p-6 xl:col-span-7">
        {bible ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-violet-300/10 pb-4">
              <div>
                <p className="text-xs text-violet-300">Character Consistency Bible · Saved to Gallery</p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-white">{bible.name}</h3>
                <p className="mt-1 text-sm text-zinc-400">{bible.summary}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSendToImage({
                    prompt: bible.turnaroundPrompt,
                    negativePrompt: bible.negativePrompt,
                    aspectRatio: '3:4',
                    title: `${bible.name} — Turnaround`,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/25 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/40"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Render in Image Studio
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">Identity Anchor Token</span>
                  <button
                    type="button"
                    onClick={() => copyText('anchor', bible.identityAnchor)}
                    className="inline-flex items-center gap-1 text-violet-300"
                  >
                    {copiedKey === 'anchor' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === 'anchor' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="rounded-xl bg-black/45 p-3.5 text-sm leading-relaxed text-zinc-100">
                  {bible.identityAnchor}
                </p>
              </div>

              <div className="border-t border-violet-300/10 pt-3">
                <p className="text-xs font-medium text-zinc-400">Wardrobe &amp; Silhouette</p>
                <p className="mt-1.5 text-sm text-zinc-200">{bible.wardrobeSpec}</p>
              </div>

              <div className="border-t border-violet-300/10 pt-3">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">Turnaround Sheet Prompt</span>
                  <button
                    type="button"
                    onClick={() => copyText('turn', bible.turnaroundPrompt)}
                    className="inline-flex items-center gap-1 text-violet-300"
                  >
                    {copiedKey === 'turn' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === 'turn' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="rounded-xl bg-black/40 p-3.5 text-xs leading-relaxed text-zinc-200">
                  {bible.turnaroundPrompt}
                </p>
              </div>
            </div>

            {bible.expressionPrompts.length > 0 && (
              <div className="border-t border-violet-300/10 pt-4">
                <p className="mb-3 text-xs font-medium text-zinc-300">Expression Prompts</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {bible.expressionPrompts.map((exp, i) => (
                    <div key={`${exp.emotion}-${i}`} className="rounded-xl bg-black/35 p-3.5">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-xs font-semibold text-violet-300">{exp.emotion}</span>
                        <button
                          type="button"
                          onClick={() => copyText(`exp_${i}`, exp.prompt)}
                          className="text-xs text-zinc-400 hover:text-white"
                        >
                          {copiedKey === `exp_${i}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-300">{exp.prompt}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {bible.scenePrompts.length > 0 && (
              <div className="border-t border-violet-300/10 pt-4">
                <p className="mb-3 text-xs font-medium text-zinc-300">Scene Variants</p>
                <div className="space-y-2.5">
                  {bible.scenePrompts.map((scene, i) => (
                    <div key={`${scene.setting}-${i}`} className="flex flex-col gap-1.5 rounded-xl bg-black/35 p-3.5 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold text-violet-300">{scene.setting}</p>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-300">{scene.prompt}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onSendToImage({
                            prompt: scene.prompt,
                            negativePrompt: bible.negativePrompt,
                            title: `${bible.name} — ${scene.setting}`,
                          })
                        }
                        className="shrink-0 rounded-lg border border-violet-300/20 px-2.5 py-1 text-xs text-zinc-200 hover:border-violet-400"
                      >
                        Use
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-display text-xl font-semibold text-zinc-200">
              Design consistent characters across scenes
            </p>
            <p className="mt-2 max-w-md text-sm text-zinc-500">
              Generate reusable facial/hair anchors, wardrobe details, turnaround prompts, and expression packs ready for Image and Video Studios.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

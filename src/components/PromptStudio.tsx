import { useState } from 'react';
import { Check, Copy, Film, ImageIcon, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { PromptBlueprintResult, PublicUser, StudioPrefill } from '../lib/types.ts';

interface PromptStudioProps {
  user: PublicUser | null;
  onCreditsChange: (credits: number) => void;
  onRequireAuth: () => void;
  onSendToImage: (prefill: StudioPrefill) => void;
  onSendToVideo: (prefill: StudioPrefill) => void;
}

export function PromptStudio({
  user,
  onCreditsChange,
  onRequireAuth,
  onSendToImage,
  onSendToVideo,
}: PromptStudioProps) {
  const [concept, setConcept] = useState('');
  const [medium, setMedium] = useState<'image' | 'video'>('image');
  const [style, setStyle] = useState('Cinematic obsidian luxury');
  const [mood, setMood] = useState('Dramatic atmospheric');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [result, setResult] = useState<PromptBlueprintResult | null>(null);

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
    if (concept.trim().length < 3) {
      setError('Describe the concept you want engineered into a prompt.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        result: PromptBlueprintResult;
        creditsRemaining: number;
      }>('/api/ai/prompt', {
        method: 'POST',
        body: JSON.stringify({
          concept: concept.trim(),
          medium,
          style,
          mood,
          aspectRatio,
        }),
      });
      setResult(res.result);
      onCreditsChange(res.creditsRemaining);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt blueprint generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="bk-glass space-y-5 rounded-2xl p-6 xl:col-span-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">AI Prompt Generator</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Powered by Gemini Helium · Produces camera optics, lighting specs, and 3 variations
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Creative Concept</label>
          <textarea
            rows={4}
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="A floating glass observatory overlooking a storm-lit violet nebula ocean..."
            className="w-full resize-none rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Target Medium</label>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/40 p-1">
            {(['image', 'video'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMedium(m)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize transition-colors ${
                  medium === m ? 'bg-violet-600/30 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m === 'image' ? 'Still Image Prompt' : 'Video Motion Prompt'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Visual Style</label>
            <input
              type="text"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Mood &amp; Atmosphere</label>
            <input
              type="text"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Target Aspect Ratio</label>
          <div className="grid grid-cols-5 gap-1.5">
            {['16:9', '9:16', '4:3', '3:4', '1:1'].map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspectRatio(ratio)}
                className={`rounded-lg py-2 font-mono text-xs tabular-nums transition-colors ${
                  aspectRatio === ratio ? 'bg-violet-600 text-white' : 'bg-black/40 text-zinc-400 hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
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
          {loading ? 'Engineering Blueprint...' : 'Generate Prompt Blueprint · 2 Credits'}
        </button>
      </div>

      <div className="bk-glass flex min-h-[460px] flex-col rounded-2xl p-6 xl:col-span-7">
        {result ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-violet-300/10 pb-4">
              <div>
                <p className="text-xs text-violet-300">Saved to Project Gallery</p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-white">{result.title}</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSendToImage({
                      prompt: result.primaryPrompt,
                      negativePrompt: result.negativePrompt,
                      aspectRatio,
                      title: result.title,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/25 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/40"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Send to Image
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToVideo({
                      prompt: result.primaryPrompt,
                      title: result.title,
                      aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300/20 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-violet-400/50"
                >
                  <Film className="h-3.5 w-3.5" />
                  Send to Video
                </button>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-300">Primary Production Prompt</span>
                <button
                  type="button"
                  onClick={() => copyText('primary', result.primaryPrompt)}
                  className="inline-flex items-center gap-1 text-violet-300 hover:text-violet-200"
                >
                  {copiedKey === 'primary' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'primary' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="rounded-xl bg-black/45 p-4 text-sm leading-relaxed text-zinc-100">
                {result.primaryPrompt}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="border-t border-violet-300/10 pt-3">
                <p className="text-xs font-medium text-zinc-400">Camera &amp; Optics</p>
                <p className="mt-1.5 text-sm text-zinc-200">{result.cameraSpec}</p>
              </div>
              <div className="border-t border-violet-300/10 pt-3">
                <p className="text-xs font-medium text-zinc-400">Lighting Direction</p>
                <p className="mt-1.5 text-sm text-zinc-200">{result.lightingSpec}</p>
              </div>
            </div>

            <div className="border-t border-violet-300/10 pt-3">
              <p className="text-xs font-medium text-zinc-400">Negative Prompt</p>
              <p className="mt-1 font-mono text-xs text-zinc-400">{result.negativePrompt}</p>
            </div>

            {result.variations.length > 0 && (
              <div className="space-y-3 border-t border-violet-300/10 pt-4">
                <p className="text-xs font-medium text-zinc-300">Alternative Variations</p>
                {result.variations.map((v, idx) => (
                  <div key={v.label} className="rounded-xl bg-black/35 p-4">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-violet-300">{v.label}</span>
                      <button
                        type="button"
                        onClick={() => copyText(`var_${idx}`, v.prompt)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
                      >
                        {copiedKey === `var_${idx}` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedKey === `var_${idx}` ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-300">{v.prompt}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-display text-xl font-semibold text-zinc-200">
              Engineered prompts ready for render
            </p>
            <p className="mt-2 max-w-md text-sm text-zinc-500">
              Generate complete optics, lighting, negative prompts, and variations, then launch them directly in the Image or Video Studio.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Download, Film, ImagePlus, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest, calcImageCredits } from '../lib/api.ts';
import type { ProjectRecord, PublicUser, StudioPrefill } from '../lib/types.ts';

interface ImageStudioProps {
  user: PublicUser | null;
  prefill: StudioPrefill | null;
  onConsumePrefill: () => void;
  onCreditsChange: (credits: number) => void;
  onRequireAuth: () => void;
  onSendToVideo: (prefill: StudioPrefill) => void;
}

const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] as const;

export function ImageStudio({
  user,
  prefill,
  onConsumePrefill,
  onCreditsChange,
  onRequireAuth,
  onSendToVideo,
}: ImageStudioProps) {
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [model, setModel] = useState<'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-3'>(
    'gemini-3.1-flash-lite-image'
  );
  const [aspectRatio, setAspectRatio] = useState<(typeof ASPECT_RATIOS)[number]>('16:9');
  const [resolution, setResolution] = useState<'1K' | '2K' | '4K'>('1K');
  const [referenceDataUrl, setReferenceDataUrl] = useState<string | null>(null);
  const [enhancing, setEnhancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [result, setResult] = useState<ProjectRecord | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.prompt) setPrompt(prefill.prompt);
    if (prefill.negativePrompt) setNegativePrompt(prefill.negativePrompt);
    if (prefill.title) setTitle(prefill.title);
    if (
      prefill.aspectRatio &&
      (ASPECT_RATIOS as readonly string[]).includes(prefill.aspectRatio)
    ) {
      setAspectRatio(prefill.aspectRatio as (typeof ASPECT_RATIOS)[number]);
    }
    if (prefill.referenceImageDataUrl) setReferenceDataUrl(prefill.referenceImageDataUrl);
    onConsumePrefill();
  }, [prefill, onConsumePrefill]);

  const creditCost = calcImageCredits(model, resolution);

  const handleUploadRef = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPEG, or WebP reference image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Reference image must be 6 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReferenceDataUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEnhance = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (prompt.trim().length < 3) {
      setError('Enter a short idea before enhancing your prompt.');
      return;
    }
    setError('');
    setEnhancing(true);
    setStatusMessage('Refining composition, optics, and lighting cues...');
    try {
      const res = await apiRequest<{
        enhancedPrompt: string;
        negativePrompt: string;
        notes: string;
        creditsRemaining: number;
      }>('/api/ai/enhance', {
        method: 'POST',
        body: JSON.stringify({ prompt, target: 'image' }),
      });
      setPrompt(res.enhancedPrompt);
      setNegativePrompt(res.negativePrompt);
      setStatusMessage(res.notes);
      onCreditsChange(res.creditsRemaining);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt enhancement failed.');
      setStatusMessage('');
    } finally {
      setEnhancing(false);
    }
  };

  const handleGenerate = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (prompt.trim().length < 3) {
      setError('Describe the image you want to create.');
      return;
    }
    setError('');
    setGenerating(true);
    setStatusMessage('Generating image on server-side Gemini endpoint...');
    try {
      const res = await apiRequest<{ project: ProjectRecord; creditsRemaining: number }>(
        '/api/ai/image',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim() || undefined,
            prompt: prompt.trim(),
            negativePrompt: negativePrompt.trim() || undefined,
            model,
            aspectRatio,
            resolution,
            referenceImageDataUrl: referenceDataUrl || undefined,
          }),
        }
      );
      setResult(res.project);
      onCreditsChange(res.creditsRemaining);
      setStatusMessage('Saved automatically to your Project Gallery.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image generation failed.');
      setStatusMessage('');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Control Panel */}
      <div className="bk-glass rounded-2xl p-6 xl:col-span-5 space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">AI Image Generator</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Real server-side image synthesis and image-to-image editing · Automatic credit refund on failure
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Project Title (optional)</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Obsidian monolith campaign"
            className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-zinc-300">Prompt</label>
            <button
              type="button"
              onClick={handleEnhance}
              disabled={enhancing || generating}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 transition-colors hover:text-violet-200 disabled:opacity-50"
            >
              {enhancing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Enhance Prompt (1 cr)
            </button>
          </div>
          <textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe subject, environment, lighting, lens, and surface materials..."
            className="w-full resize-none rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Negative Prompt</label>
          <input
            type="text"
            value={negativePrompt}
            onChange={(e) => setNegativePrompt(e.target.value)}
            placeholder="watermark, blurry, extra limbs, oversaturated glare"
            className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2 text-sm text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        {/* Model Selector */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Generation Engine</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setModel('gemini-3.1-flash-lite-image')}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                model === 'gemini-3.1-flash-lite-image'
                  ? 'border-violet-400/60 bg-violet-600/20 text-white'
                  : 'border-violet-300/10 bg-black/35 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="block text-xs font-semibold">Flash Image</span>
              <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-zinc-400">
                10 cr · Fast 1K
              </span>
            </button>
            <button
              type="button"
              onClick={() => setModel('gemini-nano-banana-3')}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                model === 'gemini-nano-banana-3'
                  ? 'border-violet-400/60 bg-violet-600/20 text-white'
                  : 'border-violet-300/10 bg-black/35 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="block text-xs font-semibold">Nano Banana 3</span>
              <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-zinc-400">
                18–38 cr · 1K–4K
              </span>
            </button>
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Aspect Ratio</label>
          <div className="grid grid-cols-6 gap-1.5">
            {ASPECT_RATIOS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspectRatio(ratio)}
                className={`rounded-lg py-2 font-mono text-xs tabular-nums transition-colors ${
                  aspectRatio === ratio
                    ? 'bg-violet-600 text-white'
                    : 'bg-black/40 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
        </div>

        {model === 'gemini-nano-banana-3' && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Resolution</label>
            <div className="grid grid-cols-3 gap-2">
              {(['1K', '2K', '4K'] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setResolution(res)}
                  className={`rounded-lg py-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                    resolution === res
                      ? 'bg-violet-600 text-white'
                      : 'bg-black/40 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {res}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Reference Image Upload */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">Reference Image (optional edit)</label>
            {referenceDataUrl && (
              <button
                type="button"
                onClick={() => setReferenceDataUrl(null)}
                className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleUploadRef(e.target.files?.[0])}
          />
          {referenceDataUrl ? (
            <div className="flex items-center gap-3 rounded-xl border border-violet-300/15 bg-black/40 p-2.5">
              <img
                src={referenceDataUrl}
                alt="Uploaded reference"
                className="h-14 w-14 rounded-lg object-cover"
              />
              <div className="text-xs text-zinc-300">
                <p className="font-medium">Reference image attached</p>
                <p className="text-zinc-500">Your prompt will edit or transform this visual.</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-violet-300/20 bg-black/30 py-3 text-xs text-zinc-400 transition-colors hover:border-violet-400/50 hover:text-zinc-200"
            >
              <ImagePlus className="h-4 w-4" />
              Upload PNG, JPEG, or WebP (max 6 MB)
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-200">
            {error}
          </div>
        )}

        {statusMessage && !error && (
          <p className="text-xs text-violet-200/85">{statusMessage}</p>
        )}

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating || enhancing}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-violet-500 disabled:opacity-60 bk-violet-glow"
        >
          {generating && <Loader2 className="h-4 w-4 animate-spin" />}
          {generating ? 'Generating Image...' : `Generate Image · ${creditCost} Credits`}
        </button>

        <p className="text-[11px] leading-relaxed text-zinc-500">
          External API notice: image models require a billing-enabled Gemini API key configured in Settings &gt; Secrets.
        </p>
      </div>

      {/* Preview Canvas */}
      <div className="bk-glass flex min-h-[460px] flex-col rounded-2xl p-6 xl:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-400">
            {result ? (
              <span>
                {result.title} · {result.model} · {result.aspectRatio} ·{' '}
                <span className="tabular-nums">{result.resolution}</span>
              </span>
            ) : (
              <span>Output Canvas · Saved automatically to Project Gallery</span>
            )}
          </div>

          {result?.assetUrl && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSendToVideo({
                    prompt: result.prompt,
                    title: `${result.title} — Motion`,
                    aspectRatio: result.aspectRatio === '9:16' ? '9:16' : '16:9',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300/20 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-violet-400/50"
              >
                <Film className="h-3.5 w-3.5" />
                Animate Prompt
              </button>
              <a
                href={result.assetUrl}
                download={`${result.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'bk_infinity'}.png`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/25 px-3 py-1.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-600/40"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            </div>
          )}
        </div>

        <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-violet-300/10 bg-[#07050C]">
          {generating ? (
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <Loader2 className="h-9 w-9 animate-spin text-violet-400" />
              <p className="font-display text-lg font-medium text-white">Rendering your frame</p>
              <p className="max-w-sm text-xs text-zinc-400">
                Sending prompt securely to {model}. Your credits are protected and refunded automatically on error.
              </p>
            </div>
          ) : result?.assetUrl ? (
            <img
              src={result.assetUrl}
              alt={result.title}
              className="max-h-[620px] w-full object-contain"
            />
          ) : (
            <div className="flex max-w-md flex-col items-center px-6 text-center">
              <p className="font-display text-xl font-semibold text-zinc-200">
                Ready for your next visual
              </p>
              <p className="mt-2 text-sm text-zinc-500">
                Write a prompt on the left, refine it with Prompt Enhancer, or pick a curated frame from the Template Library.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

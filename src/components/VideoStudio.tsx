import { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest, calcVideoCredits } from '../lib/api.ts';
import type { ProjectRecord, PublicUser, StudioPrefill } from '../lib/types.ts';

interface VideoStudioProps {
  user: PublicUser | null;
  prefill: StudioPrefill | null;
  onConsumePrefill: () => void;
  onCreditsChange: (credits: number) => void;
  onRequireAuth: () => void;
}

export function VideoStudio({
  user,
  prefill,
  onConsumePrefill,
  onCreditsChange,
  onRequireAuth,
}: VideoStudioProps) {
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [durationSeconds, setDurationSeconds] = useState(6);
  const [resolution, setResolution] = useState<'360p' | '720p' | '1080p' | '4k'>('720p');
  const [startFrameDataUrl, setStartFrameDataUrl] = useState<string | null>(null);
  const [enhancing, setEnhancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [result, setResult] = useState<ProjectRecord | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.prompt) setPrompt(prefill.prompt);
    if (prefill.title) setTitle(prefill.title);
    if (prefill.aspectRatio === '9:16' || prefill.aspectRatio === '16:9') {
      setAspectRatio(prefill.aspectRatio);
    }
    if (prefill.referenceImageDataUrl) setStartFrameDataUrl(prefill.referenceImageDataUrl);
    onConsumePrefill();
  }, [prefill, onConsumePrefill]);

  useEffect(() => {
    if (!generating) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  const creditCost = calcVideoCredits(resolution, durationSeconds);

  const handleUploadFrame = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Start frame must be a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Start frame must be 6 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStartFrameDataUrl(reader.result);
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
      setError('Enter a scene idea before enhancing.');
      return;
    }
    setError('');
    setEnhancing(true);
    try {
      const res = await apiRequest<{
        enhancedPrompt: string;
        notes: string;
        creditsRemaining: number;
      }>('/api/ai/enhance', {
        method: 'POST',
        body: JSON.stringify({ prompt, target: 'video' }),
      });
      setPrompt(res.enhancedPrompt);
      setStatusMessage(res.notes);
      onCreditsChange(res.creditsRemaining);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt enhancement failed.');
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
      setError('Describe the video motion, camera movement, and scene.');
      return;
    }
    setError('');
    setGenerating(true);
    setStatusMessage('Generating video via Gemini Omni Flash (v1beta). This can take 1–3 minutes...');
    try {
      const res = await apiRequest<{ project: ProjectRecord; creditsRemaining: number }>(
        '/api/ai/video',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim() || undefined,
            prompt: prompt.trim(),
            aspectRatio,
            durationSeconds,
            resolution,
            referenceImageDataUrl: startFrameDataUrl || undefined,
          }),
        }
      );
      setResult(res.project);
      onCreditsChange(res.creditsRemaining);
      setStatusMessage('Video rendered and saved to your Project Gallery.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video generation failed.');
      setStatusMessage('');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <div className="bk-glass rounded-2xl p-6 xl:col-span-5 space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">AI Video Generator</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Text-to-video &amp; image-to-video via Gemini Omni 1.2 Flash · 3s–15s · Auto-refund on failure
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">Video Title (optional)</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Twilight pavilion aerial reveal"
            className="w-full rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-zinc-300">Scene &amp; Camera Prompt</label>
            <button
              type="button"
              onClick={handleEnhance}
              disabled={enhancing || generating}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200 disabled:opacity-50"
            >
              {enhancing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Enhance (1 cr)
            </button>
          </div>
          <textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Slow dolly push-in across wet volcanic stone, soft amethyst rim light sweeping across a glass monolith..."
            className="w-full resize-none rounded-xl border border-violet-300/15 bg-black/45 px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Aspect Ratio</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['16:9', '9:16'] as const).map((ratio) => (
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

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Resolution</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as '360p' | '720p' | '1080p' | '4k')}
              className="w-full rounded-lg border border-violet-300/15 bg-black/50 px-3 py-2 font-mono text-xs text-white focus:border-violet-400 focus:outline-none"
            >
              <option value="360p">360p Draft</option>
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD (+20 cr)</option>
              <option value="4k">4K Cinema (+45 cr)</option>
            </select>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label className="font-medium text-zinc-300">Duration</label>
            <span className="font-mono tabular-nums text-violet-300">{durationSeconds} seconds</span>
          </div>
          <input
            type="range"
            min={3}
            max={15}
            step={1}
            value={durationSeconds}
            onChange={(e) => setDurationSeconds(Number(e.target.value))}
            className="w-full accent-violet-500"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] tabular-nums text-zinc-500">
            <span>3s</span>
            <span>9s</span>
            <span>15s</span>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">Start Frame Image (optional)</label>
            {startFrameDataUrl && (
              <button
                type="button"
                onClick={() => setStartFrameDataUrl(null)}
                className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleUploadFrame(e.target.files?.[0])}
          />
          {startFrameDataUrl ? (
            <div className="flex items-center gap-3 rounded-xl border border-violet-300/15 bg-black/40 p-2.5">
              <img
                src={startFrameDataUrl}
                alt="Start frame"
                className="h-14 w-20 rounded-lg object-cover"
              />
              <div className="text-xs text-zinc-300">
                <p className="font-medium">Image-to-video active</p>
                <p className="text-zinc-500">Animates smoothly from this reference frame.</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-violet-300/20 bg-black/30 py-3 text-xs text-zinc-400 transition-colors hover:border-violet-400/50 hover:text-zinc-200"
            >
              <ImagePlus className="h-4 w-4" />
              Attach start frame to animate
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
          {generating ? `Rendering · ${elapsedSec}s elapsed` : `Generate Video · ${creditCost} Credits`}
        </button>

        <p className="text-[11px] leading-relaxed text-zinc-500">
          External API notice: video generation uses gemini-omni-1.2-flash and requires a billing-enabled Gemini API key in Settings &gt; Secrets.
        </p>
      </div>

      <div className="bk-glass flex min-h-[460px] flex-col rounded-2xl p-6 xl:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-zinc-400">
            {result
              ? `${result.title} · ${result.resolution} · ${result.duration} · ${result.aspectRatio}`
              : 'Video Monitor · Outputs save directly to Project Gallery'}
          </span>
          {result?.assetUrl && (
            <a
              href={result.assetUrl}
              download={`${result.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'bk_video'}.mp4`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/25 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/40"
            >
              <Download className="h-3.5 w-3.5" />
              Download MP4
            </a>
          )}
        </div>

        <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-violet-300/10 bg-[#07050C]">
          {generating ? (
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-violet-400" />
              <p className="font-display text-lg font-medium text-white">
                Synthesizing video sequence
              </p>
              <p className="font-mono text-sm tabular-nums text-violet-300">{elapsedSec}s elapsed</p>
              <p className="max-w-sm text-xs text-zinc-400">
                Keep this tab open while Gemini Omni Flash completes the render.
              </p>
            </div>
          ) : result?.assetUrl ? (
            <video
              src={result.assetUrl}
              controls
              playsInline
              className="max-h-[600px] w-full rounded-lg bg-black"
            />
          ) : (
            <div className="flex max-w-md flex-col items-center px-6 text-center">
              <p className="font-display text-xl font-semibold text-zinc-200">
                Direct your next sequence
              </p>
              <p className="mt-2 text-sm text-zinc-500">
                Configure aspect ratio, duration, and camera motion on the left to generate a real video clip.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

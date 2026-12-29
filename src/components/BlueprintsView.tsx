import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

const BLUEPRINTS = [
  { key: 'setup', label: 'Setup & API Docs' },
  { key: 'supabase', label: 'Supabase SQL & RLS' },
  { key: 'fastapi', label: 'Python FastAPI' },
  { key: 'flutter', label: 'Flutter Android' },
] as const;

export function BlueprintsView() {
  const [activeKey, setActiveKey] = useState<(typeof BLUEPRINTS)[number]['key']>('setup');
  const [filename, setFilename] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ filename: string; content: string }>(`/api/blueprints/${activeKey}`)
      .then((res) => {
        if (!active) return;
        setFilename(res.filename);
        setContent(res.content);
      })
      .catch(() => {
        if (!active) return;
        setFilename('');
        setContent('Unable to load blueprint file.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeKey]);

  const handleCopy = () => {
    void navigator.clipboard.writeText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${activeKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">
          Multi-Platform Architecture Blueprints
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Production reference files for Supabase migrations, Python FastAPI backend, Flutter Android client, and REST API documentation
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl bg-black/40 p-1 w-fit">
        {BLUEPRINTS.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => setActiveKey(b.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeKey === b.key ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>

      <div className="bk-glass overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-violet-300/10 px-5 py-3">
          <span className="font-mono text-xs text-violet-300">blueprints/{filename || activeKey}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300/15 px-3 py-1.5 text-xs text-zinc-300 hover:text-white"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/25 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/40"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>
        <pre className="max-h-[600px] overflow-auto bg-[#07050C] p-5 font-mono text-xs leading-relaxed text-zinc-300">
          {loading ? 'Loading blueprint...' : content}
        </pre>
      </div>
    </div>
  );
}

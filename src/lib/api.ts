// Session token lives strictly in JS memory (never written to localStorage/sessionStorage).
let memoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  memoryToken = token;
}

export function getSessionToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  payload: Record<string, unknown>;

  constructor(message: string, status: number, payload: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? ((await response.json()) as Record<string, unknown>)
    : {};

  if (!response.ok) {
    const msg =
      typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(msg, response.status, data);
  }

  return data as T;
}

export function formatRelativeDate(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function calcImageCredits(
  model: string,
  resolution: '1K' | '2K' | '4K'
): number {
  if (model === 'gemini-nano-banana-3') {
    if (resolution === '4K') return 38;
    if (resolution === '2K') return 25;
    return 18;
  }
  return 10;
}

export function calcVideoCredits(resolution: string, durationSec: number): number {
  const clamped = Math.max(3, Math.min(15, Math.round(durationSec)));
  let cost = 45;
  if (clamped > 5) cost += (clamped - 5) * 4;
  if (resolution === '1080p') cost += 20;
  if (resolution === '4k') cost += 45;
  return cost;
}

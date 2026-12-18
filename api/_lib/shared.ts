// Чат (/api/chat) ба дуу → текст (/api/transcribe)-д хамтын туслахууд.

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

// ---------- Rate limit (IP тус бүр, санах ойд) ----------

export interface RateLimiter {
  take(key: string, nowMs: number): boolean;
}

/** Энгийн цонхтой тоолуур. Serverless instance бүрт тусдаа (best-effort), IP-г хадгалахгүй, лог руу бичихгүй. */
export function memoryRateLimiter(limit: number, windowMs: number, maxKeys = 5000): RateLimiter {
  const hits = new Map<string, { start: number; n: number }>();
  return {
    take(key, nowMs) {
      const h = hits.get(key);
      if (!h || nowMs - h.start >= windowMs) {
        if (hits.size >= maxKeys) hits.clear();
        hits.set(key, { start: nowMs, n: 1 });
        return true;
      }
      if (h.n >= limit) return false;
      h.n += 1;
      return true;
    },
  };
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  const first = fwd?.split(',')[0]?.trim();
  return first || request.headers.get('x-real-ip') || 'unknown';
}

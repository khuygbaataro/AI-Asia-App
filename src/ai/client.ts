// AI санал (mood map) клиент: /api/ai. CLAUDE.md §3, §5.
// Утаснаас гарах зүйл (энд л бүрддэг, өөр газраас нэмэхгүй):
//   suggest: мэдрэмжийн id, эрч 1–5, нойр (цаг), стресс 1–5, тухайн мэдрэмжийн дасгалын id + гарчиг.
//   weekly:  нэгтгэсэн тоо (мэдрэмж тус бүрийн тоо, дундаж нойр/стресс, дасгалын өмнө/дараа дундаж, идэвхтэй өдөр).
// Хэзээ ч: нэр, ID, тэмдэглэл/бичвэр, тестийн хариу/оноо, огноо.
// Ямар ч алдаа (503, сүлжээ, хугацаа, буруу хариу) → null. Апп чимээгүй дүрмийн сонголт руу орно.
// Хариуг лог руу бичихгүй, хадгалахгүй (долоо хоногийн ажиглалтыг зөвхөн санах ойд кэшлэнэ).

import { detectCrisis } from '../../_review/src/safety/crisis';
import type { DbData } from '../db/types';
import { exerciseImpact, lastDays, moodCounts } from '../psych/growth';
import { dayKey } from '../psych/habit';

export interface SuggestPayload {
  moodId: string;
  intensity: number;
  sleepHours: number | null;
  stress: number | null;
  candidates: { id: string; title: string }[];
}

export interface WeeklyPayload {
  rangeDays: 7 | 30;
  activeDays: number;
  entries: number;
  moodCounts: { moodId: string; count: number }[];
  avgSleepHours: number | null;
  avgStress: number | null;
  exercise: {
    completed: number;
    rated: number;
    avgBefore: number | null;
    avgAfter: number | null;
    helpedYes: number;
  };
}

export interface AiSuggestion {
  ids: string[];
  reason: string;
}

export const MAX_CANDIDATES = 20;

const round1 = (n: number): number => Math.round(n * 10) / 10;
const avg = (xs: number[]): number | null => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const intOrNull = (v: number | null | undefined, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;

// ---------- Payload builders (зөвхөн whitelist талбар) ----------

export interface SuggestInput {
  moodId: string;
  intensity: number;
  /** Нойрны сонголтын түлхүүр (ui.mood.sleepOptions[].k). */
  sleepKey: string | null;
  stress: number | null;
  candidates: readonly { id: string; title: string }[];
}

export function buildSuggestPayload(input: SuggestInput, sleepHours: Record<string, number>): SuggestPayload | null {
  const intensity = intOrNull(input.intensity, 1, 5);
  if (intensity === null || input.candidates.length === 0) return null;
  const sleep = input.sleepKey ? sleepHours[input.sleepKey] : undefined;
  return {
    moodId: input.moodId,
    intensity,
    sleepHours: typeof sleep === 'number' ? sleep : null,
    stress: intOrNull(input.stress, 1, 5),
    candidates: input.candidates.slice(0, MAX_CANDIDATES).map((c) => ({ id: c.id, title: c.title })),
  };
}

export function buildWeeklyPayload(
  data: DbData,
  now: Date,
  rangeDays: 7 | 30,
  sleepHours: Record<string, number>,
): WeeklyPayload {
  const keys = lastDays(now, rangeDays);
  const inKeys = (at: string) => keys.includes(dayKey(at));
  const moods = data.moods.filter((m) => inKeys(m.at));
  // Идэвхтэй өдөр: зөвхөн цагийн тэмдэг (тэмдэглэлийн текстийг огт уншихгүй).
  const stamps = [
    ...data.moods.map((m) => m.at),
    ...data.exercises.map((s) => s.completedAt).filter((x): x is string => x !== null),
    ...data.journal.map((j) => j.at),
  ];
  const activeDays = new Set(stamps.filter(inKeys).map((at) => dayKey(at))).size;
  const impact = exerciseImpact(data.exercises, keys);
  const sleeps = moods
    .map((m) => (m.sleep ? sleepHours[m.sleep] : undefined))
    .filter((h): h is number => typeof h === 'number');
  const stresses = moods.map((m) => m.stress).filter((x): x is number => x !== null);
  return {
    rangeDays,
    activeDays,
    entries: moods.length,
    moodCounts: moodCounts(data.moods, keys).map((c) => ({ moodId: c.moodId, count: c.count })),
    avgSleepHours: avg(sleeps),
    avgStress: avg(stresses),
    exercise: {
      completed: impact.completed,
      rated: impact.rated,
      avgBefore: impact.avgBefore,
      avgAfter: impact.avgAfter,
      helpedYes: impact.helpedYes,
    },
  };
}

// ---------- Fallback (AI-гүй, дүрмээр) ----------

/** AI ажиллахгүй үед: дүрмийн дараалал хэвээр (эхний дасгал). */
export function fallbackSuggestion(candidateIds: readonly string[]): string[] {
  return candidateIds.slice(0, 1);
}

export function fallbackWeekly(
  p: WeeklyPayload,
  t: { weeklyFallback: string; weeklyFallbackEmpty: string; weeklyFallbackNoMood: string },
): string {
  if (p.activeDays === 0) return t.weeklyFallbackEmpty;
  // Мэдрэмж тэмдэглээгүй ч дасгал/тэмдэглэл хийсэн өдөр байвал "0 удаа" гэж бичихгүй.
  if (p.entries === 0) return t.weeklyFallbackNoMood.replace('{days}', String(p.activeDays));
  return t.weeklyFallback.replace('{days}', String(p.activeDays)).replace('{entries}', String(p.entries));
}

// ---------- Fetch ----------

export interface AiDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  baseUrl: string;
  timeoutMs: number;
}

export function defaultAiDeps(): AiDeps {
  // Вэб дээр ижил origin ('' = /api/ai). Native (Expo Go) дээр нийтийн URL өгч болно (нууц биш).
  const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return { fetch: (u, i) => fetch(u, i), baseUrl: base, timeoutMs: 12_000 };
}

async function post(body: unknown, deps: AiDeps): Promise<Record<string, unknown> | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs);
  try {
    const res = await deps.fetch(`${deps.baseUrl}/api/ai`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return null; // 503 (түлхүүргүй), 429, 400 г.м.
    const json = (await res.json()) as unknown;
    if (typeof json !== 'object' || json === null) return null;
    const o = json as Record<string, unknown>;
    return o.ok === true ? o : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const cleanText = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  if (!t || t.length > max) return null;
  // Сервер шалгасан ч дахин: crisis маягийн текст хэзээ ч AI-ийн саналд гарахгүй.
  if (detectCrisis(t).crisis) return null;
  return t;
};

/** AI-ийн санал. Буцаасан ID бүр candidates дотор байх ёстой, үгүй бол null. */
export async function fetchSuggestion(payload: SuggestPayload, deps: AiDeps = defaultAiDeps()): Promise<AiSuggestion | null> {
  const r = await post({ kind: 'suggest', payload }, deps);
  if (!r || r.kind !== 'suggest' || !Array.isArray(r.ids)) return null;
  const allowed = new Set(payload.candidates.map((c) => c.id));
  const ids = r.ids.filter((x): x is string => typeof x === 'string' && allowed.has(x));
  if (ids.length === 0 || ids.length !== r.ids.length || ids.length > 2) return null;
  const reason = cleanText(r.reason, 200);
  if (!reason) return null;
  return { ids, reason };
}

const weeklyCache = new Map<string, string>();

/** Долоо хоногийн ажиглалт (ижил тоонд дахин дуудахгүй, санах ойд л кэшлэнэ). */
export async function fetchWeekly(payload: WeeklyPayload, deps: AiDeps = defaultAiDeps()): Promise<string | null> {
  const key = JSON.stringify(payload);
  const hit = weeklyCache.get(key);
  if (hit) return hit;
  const r = await post({ kind: 'weekly', payload }, deps);
  if (!r || r.kind !== 'weekly') return null;
  const text = cleanText(r.text, 450);
  if (!text) return null;
  weeklyCache.set(key, text);
  return text;
}

/**
 * Дэлгэцүүд зөвхөн эдгээрээр дуудна: allowed = aiAllowed(зөвшөөрөл, crisis-ийн дараах үе).
 * false бол сүлжээнд огт хүрэхгүй.
 */
export function suggestIfAllowed(allowed: boolean, payload: SuggestPayload, deps?: AiDeps): Promise<AiSuggestion | null> {
  return allowed ? fetchSuggestion(payload, deps) : Promise.resolve(null);
}

export function weeklyIfAllowed(allowed: boolean, payload: WeeklyPayload, deps?: AiDeps): Promise<string | null> {
  return allowed ? fetchWeekly(payload, deps) : Promise.resolve(null);
}

/** "Бүх өгөгдлөө устгах" болон тестэд. */
export function clearAiCache(): void {
  weeklyCache.clear();
}

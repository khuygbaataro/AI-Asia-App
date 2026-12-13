// /api/ai-ийн логик (тестлэгдэх цэвэр хэсэг). CLAUDE.md §3: AI зөвхөн mood map дээр.
//   suggest: сэтгэл зүйчийн сангаас (content/draft) 1–2 дасгалын ID сонгоно. Шинэ дасгал зохиохгүй.
//   weekly:  долоо хоногийн нэгтгэсэн тооноос 2–3 өгүүлбэрийн зөөлөн ажиглалт.
// Нууцлал: хүсэлтийн бие, IP, загварын хариуг ХЭЗЭЭ Ч лог руу бичихгүй. Юу ч хадгалахгүй.
// Хүлээн авах талбарууд нь хатуу whitelist: илүү талбар (тэмдэглэл, нэр, ID г.м.) ирвэл 400.
// Загварын хариу буруу, сангаас гадуурх ID, crisis/онош маягийн үг агуулсан бол хаяж, fallback.

import { detectCrisis } from '../../_review/src/safety/crisis';
import exercisesJson from '../../content/draft/exercises.json';
import moodsJson from '../../content/draft/moods.json';
import { fail, isSameOrigin, json } from './http';

// ---------- Сан (сервер талд уншина: клиентийн илгээсэн гарчигт итгэхгүй) ----------

interface LibExercise {
  id: string;
  title: string;
  minutes: number;
  outcome: string;
}
interface LibMood {
  id: string;
  label: string;
  exercises: string[];
}

const LIB_EXERCISES = new Map<string, LibExercise>(
  (exercisesJson as { exercises: LibExercise[] }).exercises.map((e) => [e.id, e]),
);
const LIB_MOODS = new Map<string, LibMood>((moodsJson as { moods: LibMood[] }).moods.map((m) => [m.id, m]));

// ---------- Оролт ----------

export const MAX_AI_BODY_BYTES = 8 * 1024;
export const MAX_CANDIDATES = 20;

export interface SuggestPayload {
  moodId: string;
  /** Дасгалын өмнөх эрч 1–5. */
  intensity: number;
  /** Нойр (цаг), заавал биш. */
  sleepHours: number | null;
  /** Стресс 1–5, заавал биш. */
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

export type AiRequest = { kind: 'suggest'; payload: SuggestPayload } | { kind: 'weekly'; payload: WeeklyPayload };

const ID_RE = /^[a-z0-9-]{1,40}$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const onlyKeys = (o: Obj, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isNum = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const optNum = (v: unknown, min: number, max: number): number | null | undefined =>
  v === null || v === undefined ? null : isNum(v, min, max) ? v : undefined;

function parseSuggest(p: unknown): SuggestPayload | null {
  if (!isObj(p) || !onlyKeys(p, ['moodId', 'intensity', 'sleepHours', 'stress', 'candidates'])) return null;
  const { moodId, intensity, candidates } = p;
  if (typeof moodId !== 'string' || !ID_RE.test(moodId)) return null;
  const mood = LIB_MOODS.get(moodId);
  if (!mood) return null;
  if (!isInt(intensity, 1, 5)) return null;
  const sleepHours = optNum(p.sleepHours, 0, 16);
  const stress = p.stress === null || p.stress === undefined ? null : isInt(p.stress, 1, 5) ? p.stress : undefined;
  if (sleepHours === undefined || stress === undefined) return null;
  if (!Array.isArray(candidates) || candidates.length === 0 || candidates.length > MAX_CANDIDATES) return null;
  const seen = new Set<string>();
  const out: { id: string; title: string }[] = [];
  for (const c of candidates) {
    if (!isObj(c) || !onlyKeys(c, ['id', 'title'])) return null;
    if (typeof c.id !== 'string' || !ID_RE.test(c.id) || seen.has(c.id)) return null;
    if (typeof c.title !== 'string' || c.title.length > 200) return null;
    // Нэр дэвшигч бүр тухайн мэдрэмжийн санд байх ёстой.
    const lib = LIB_EXERCISES.get(c.id);
    if (!lib || !mood.exercises.includes(c.id)) return null;
    seen.add(c.id);
    out.push({ id: c.id, title: lib.title });
  }
  return { moodId, intensity, sleepHours, stress, candidates: out };
}

function parseWeekly(p: unknown): WeeklyPayload | null {
  if (
    !isObj(p) ||
    !onlyKeys(p, ['rangeDays', 'activeDays', 'entries', 'moodCounts', 'avgSleepHours', 'avgStress', 'exercise'])
  ) {
    return null;
  }
  const { rangeDays, activeDays, entries, moodCounts, exercise } = p;
  if (rangeDays !== 7 && rangeDays !== 30) return null;
  if (!isInt(activeDays, 0, rangeDays) || !isInt(entries, 0, 1000)) return null;
  const avgSleepHours = optNum(p.avgSleepHours, 0, 16);
  const avgStress = optNum(p.avgStress, 1, 5);
  if (avgSleepHours === undefined || avgStress === undefined) return null;
  if (!Array.isArray(moodCounts) || moodCounts.length > LIB_MOODS.size) return null;
  const counts: { moodId: string; count: number }[] = [];
  for (const c of moodCounts) {
    if (!isObj(c) || !onlyKeys(c, ['moodId', 'count'])) return null;
    if (typeof c.moodId !== 'string' || !LIB_MOODS.has(c.moodId) || !isInt(c.count, 1, 1000)) return null;
    counts.push({ moodId: c.moodId, count: c.count });
  }
  if (!isObj(exercise) || !onlyKeys(exercise, ['completed', 'rated', 'avgBefore', 'avgAfter', 'helpedYes'])) return null;
  const avgBefore = optNum(exercise.avgBefore, 1, 5);
  const avgAfter = optNum(exercise.avgAfter, 1, 5);
  if (avgBefore === undefined || avgAfter === undefined) return null;
  if (!isInt(exercise.completed, 0, 1000) || !isInt(exercise.rated, 0, 1000) || !isInt(exercise.helpedYes, 0, 1000)) {
    return null;
  }
  return {
    rangeDays,
    activeDays,
    entries,
    moodCounts: counts,
    avgSleepHours,
    avgStress,
    exercise: { completed: exercise.completed, rated: exercise.rated, avgBefore, avgAfter, helpedYes: exercise.helpedYes },
  };
}

export function parseAiRequest(body: unknown): AiRequest | null {
  if (!isObj(body) || !onlyKeys(body, ['kind', 'payload'])) return null;
  if (body.kind === 'suggest') {
    const payload = parseSuggest(body.payload);
    return payload ? { kind: 'suggest', payload } : null;
  }
  if (body.kind === 'weekly') {
    const payload = parseWeekly(body.payload);
    return payload ? { kind: 'weekly', payload } : null;
  }
  return null;
}

// ---------- Гаралтын шалгалт ----------

/** Онош, эмчилгээний амлалт, дарамт, холбоо барих мэдээлэл: AI-ийн текстэд байвал хаяна. */
const FORBIDDEN = [
  'онош',
  'эмгэг',
  'гутрал',
  'депресс',
  'халшр',
  // хэт магтаал (safety-crisis §2.6)
  'гайхалтай',
  'төгс',
  'супер',
  'өвчин',
  'эмчил',
  'эдгэ',
  'эм уу',
  'ёстой',
  'заавал',
  'амиа',
  'үхэ',
  'http',
  'www',
  '@',
];

/** Богино, кирилл монгол текст эсэх, хориотой үг, crisis үг байхгүй эсэх. */
export function safeText(text: unknown, maxLen: number): string | null {
  if (typeof text !== 'string') return null;
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length < 4 || t.length > maxLen) return null;
  const letters = t.match(/\p{L}/gu) ?? [];
  const cyr = t.match(/[Ѐ-ӿ]/g) ?? [];
  if (letters.length === 0 || cyr.length / letters.length < 0.85) return null;
  if (/\d{4,}/.test(t)) return null; // утасны дугаар г.м. (тусламжийн утсыг апп өөрөө харуулна)
  const low = t.toLowerCase();
  if (FORBIDDEN.some((w) => low.includes(w))) return null;
  if (detectCrisis(t).crisis) return null;
  return t;
}

export const MAX_REASON = 180;
export const MAX_OBSERVATION = 420;

export interface SuggestResult {
  ids: string[];
  reason: string;
}

export function validateSuggest(raw: unknown, candidateIds: readonly string[]): SuggestResult | null {
  if (!isObj(raw)) return null;
  const { ids } = raw;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 2) return null;
  if (!ids.every((id): id is string => typeof id === 'string' && candidateIds.includes(id))) return null;
  if (new Set(ids).size !== ids.length) return null;
  const reason = safeText(raw.reason, MAX_REASON);
  if (!reason) return null;
  return { ids, reason };
}

export function validateWeekly(raw: unknown): { text: string } | null {
  if (!isObj(raw)) return null;
  const text = safeText(raw.text, MAX_OBSERVATION);
  if (!text) return null;
  // 2–3 өгүүлбэр (1–4 хүртэл тэвчинэ).
  // Тоон доторх цэгийг (7.5 цаг) өгүүлбэрийн төгсгөл гэж тоолохгүй.
  const sentences = text.split(/(?<!\d)[.!?…]+(?!\d)/).filter((x) => x.trim().length > 0).length;
  if (sentences < 1 || sentences > 4) return null;
  return { text };
}

// ---------- Prompt ----------

export const SYSTEM_PROMPT = [
  'You are a small helper inside «Амар», a Mongolian self-care prototype app for students and young workers (18–45).',
  'You only ever see numbers and ids, never personal text. You never see names or test answers.',
  'Hard rules:',
  '- Never diagnose, never name a disorder or illness, never interpret test scores.',
  '- Never give advice beyond the provided exercise library. Never invent exercises.',
  '- Never do crisis counseling. Never mention self-harm, death, medicines, phone numbers or links. The app shows its own help line.',
  '- No promises to cure or heal. No pressure words like "must" (ёстой, заавал). No praise-heavy or fake empathy.',
  '- Write in plain, warm, spoken Mongolian Cyrillic, addressing the user informally as "чи". Short and gentle; feelings are normal.',
  '- Exercises are offered as optional: phrase like "хүсвэл", "оролдоод үзэж болно".',
  'Reply only with the JSON object the schema asks for.',
].join('\n');

function suggestUserMessage(p: SuggestPayload): string {
  const mood = LIB_MOODS.get(p.moodId);
  const library = p.candidates.map((c) => {
    const e = LIB_EXERCISES.get(c.id);
    return { id: c.id, title: e?.title ?? c.title, minutes: e?.minutes ?? null, outcome: (e?.outcome ?? '').slice(0, 220) };
  });
  return [
    'Task: pick 1 or 2 exercises from the library below that fit this moment best, and give one short Mongolian sentence (max 25 words) explaining gently why, addressing the user as "чи".',
    'Pick only ids from the library. Prefer shorter exercises when intensity is high (4–5).',
    JSON.stringify({
      mood: mood?.label ?? p.moodId,
      intensity_1_to_5: p.intensity,
      sleep_hours: p.sleepHours,
      stress_1_to_5: p.stress,
      library,
    }),
  ].join('\n');
}

function weeklyUserMessage(p: WeeklyPayload): string {
  const moods = p.moodCounts.map((c) => ({ mood: LIB_MOODS.get(c.moodId)?.label ?? c.moodId, count: c.count }));
  return [
    `Task: write a gentle observation of 2–3 short Mongolian sentences about the last ${p.rangeDays} days, from these aggregated numbers only.`,
    'Describe patterns neutrally (e.g. which feelings appeared more, how the self-rated intensity changed after exercises, sleep and stress levels). No judgement, no diagnosis, no advice beyond suggesting the app exercises are there if wanted. Do not compare to norms.',
    'The exercise before/after values are self-rated feeling intensity 1–5 (lower after = feeling eased).',
    JSON.stringify({
      days: p.rangeDays,
      active_days: p.activeDays,
      mood_entries: p.entries,
      moods,
      avg_sleep_hours: p.avgSleepHours,
      avg_stress_1_to_5: p.avgStress,
      exercises: p.exercise,
    }),
  ].join('\n');
}

function suggestSchema(ids: readonly string[]): Obj {
  return {
    type: 'object',
    properties: {
      ids: { type: 'array', items: { type: 'string', enum: [...ids] } },
      reason: { type: 'string' },
    },
    required: ['ids', 'reason'],
    additionalProperties: false,
  };
}

const WEEKLY_SCHEMA: Obj = {
  type: 'object',
  properties: { text: { type: 'string' } },
  required: ['text'],
  additionalProperties: false,
};

// ---------- Claude API (fetch, Messages API) ----------

export const AI_MODEL = 'claude-haiku-5-5';
export const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
export const ANTHROPIC_VERSION = '2026-10-21';

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface ModelCall {
  system: string;
  user: string;
  schema: Obj;
  maxTokens: number;
}

/** Загварын JSON гаралт (parse хийсэн), алдаа/татгалзал/хугацаа хэтэрвэл null. */
export type ModelCaller = (call: ModelCall, timeoutMs: number) => Promise<unknown>;

export function claudeCaller(apiKey: string, doFetch: FetchLike = (u, i) => fetch(u, i)): ModelCaller {
  return async (call, timeoutMs) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await doFetch(ANTHROPIC_URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model: AI_MODEL,
          max_tokens: call.maxTokens,
          // Энгийн сонголт/товч бичвэр: бага effort = хурдан, хямд.
          output_config: { effort: 'low', format: { type: 'json_schema', schema: call.schema } },
          system: call.system,
          messages: [{ role: 'user', content: call.user }],
        }),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { stop_reason?: unknown; content?: unknown };
      if (body.stop_reason !== 'end_turn') return null; // refusal, max_tokens г.м. → fallback
      if (!Array.isArray(body.content)) return null;
      const text = body.content
        .filter((b): b is { type: 'text'; text: string } => isObj(b) && b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('');
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}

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

// ---------- Handler ----------

export interface AiDeps {
  /** null = ANTHROPIC_API_KEY тохируулаагүй → 503, клиент чимээгүй fallback. */
  callModel: ModelCaller | null;
  limiter: RateLimiter;
  now: () => number;
  timeoutMs: number;
}

const sharedLimiter = memoryRateLimiter(30, 10 * 60 * 1000);

export function aiDepsFromEnv(env: Record<string, string | undefined>, timeoutMs = 10_000): AiDeps {
  const key = env.ANTHROPIC_API_KEY?.trim();
  return { callModel: key ? claudeCaller(key) : null, limiter: sharedLimiter, now: Date.now, timeoutMs };
}

async function readSmallJson(request: Request): Promise<unknown> {
  const len = Number(request.headers.get('content-length') ?? '0');
  if (len > MAX_AI_BODY_BYTES) return undefined;
  const ct = request.headers.get('content-type') ?? '';
  if (!ct.toLowerCase().startsWith('application/json')) return undefined;
  try {
    const text = await request.text();
    if (text.length > MAX_AI_BODY_BYTES) return undefined;
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * POST /api/ai  { kind: 'suggest' | 'weekly', payload }
 * Амжилттай: 200 { ok: true, kind, ids, reason } эсвэл { ok: true, kind, text }.
 * Загвар алдаа/хүчингүй хариу: 200 { ok: false, error: 'fallback' } → клиент дүрмийн сонголт.
 */
export async function handleAi(request: Request, deps: AiDeps): Promise<Response> {
  if (request.method !== 'POST') return fail('badRequest');
  // Origin заавал (хөтчөөс ижил origin). Origin-гүй (curl, скрипт) хүсэлтийг татгалзана.
  if (!request.headers.get('origin') || !isSameOrigin(request)) return fail('forbidden');
  if (!deps.callModel) return fail('notConfigured');
  if (!deps.limiter.take(clientIp(request), deps.now())) return fail('limit');
  const body = await readSmallJson(request);
  const req = parseAiRequest(body);
  if (!req) return fail('badRequest');

  if (req.kind === 'suggest') {
    const ids = req.payload.candidates.map((c) => c.id);
    const raw = await deps.callModel(
      { system: SYSTEM_PROMPT, user: suggestUserMessage(req.payload), schema: suggestSchema(ids), maxTokens: 1024 },
      deps.timeoutMs,
    );
    const out = validateSuggest(raw, ids);
    if (!out) return json({ ok: false, error: 'fallback' });
    return json({ ok: true, kind: 'suggest', ids: out.ids, reason: out.reason });
  }

  const raw = await deps.callModel(
    { system: SYSTEM_PROMPT, user: weeklyUserMessage(req.payload), schema: WEEKLY_SCHEMA, maxTokens: 1024 },
    deps.timeoutMs,
  );
  const out = validateWeekly(raw);
  if (!out) return json({ ok: false, error: 'fallback' });
  return json({ ok: true, kind: 'weekly', text: out.text });
}

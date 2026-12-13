// «Амартай ярилцах» клиент: /api/chat. CLAUDE.md §3 (12/13), §5.
// Утаснаас гарах зүйл (энд л бүрддэг):
//   messages: зөвхөн энэ ярианы { role, text } (санах ойд, хадгалахгүй)
//   context:  өнөөдрийн мэдрэмжийн id, эрч 1–5, нойр (цаг), стресс 1–5, өнөөдөр дууссан дасгалын тоо
// Хэзээ ч: нэр, ID, огноо, тэмдэглэл/журнал, тестийн хариу.
// Илгээхээс ӨМНӨ утсан дээр detectCrisis. Илэрвэл сүлжээнд огт хүрэхгүй.
// Мессеж, хариуг лог руу бичихгүй, хадгалахгүй.

import { detectCrisis } from '../../_review/src/safety/crisis';
import type { DbData } from '../db/types';
import { dayKey } from '../psych/habit';

export const MAX_USER_TURNS = 20;
export const MAX_TEXT = 500;

export type ChatRole = 'user' | 'assistant';

export interface ChatTurn {
  role: ChatRole;
  text: string;
}

export interface ChatContext {
  moodId: string | null;
  intensity: number | null;
  sleepHours: number | null;
  stress: number | null;
  exercisesToday: number;
}

export interface ChatBody {
  messages: ChatTurn[];
  context: ChatContext;
}

const intOrNull = (v: number | null | undefined, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;

/** Өнөөдрийн хамгийн сүүлийн мэдрэмж + тоо. Тэмдэглэлийн текстийг огт уншихгүй. */
export function buildChatContext(data: DbData, now: Date, sleepHours: Record<string, number>): ChatContext {
  const today = dayKey(now);
  const moods = data.moods.filter((m) => dayKey(m.at) === today).sort((a, b) => a.at.localeCompare(b.at));
  const last = moods[moods.length - 1];
  const sessions = data.exercises.filter((s) => dayKey(s.at) === today).sort((a, b) => a.at.localeCompare(b.at));
  const lastForMood = last ? [...sessions].reverse().find((s) => s.moodId === last.moodId && s.before !== null) : undefined;
  const sleep = last?.sleep ? sleepHours[last.sleep] : undefined;
  return {
    moodId: last?.moodId ?? null,
    intensity: intOrNull(lastForMood?.before, 1, 5),
    sleepHours: typeof sleep === 'number' ? sleep : null,
    stress: intOrNull(last?.stress, 1, 5),
    exercisesToday: Math.min(50, sessions.filter((s) => s.completedAt !== null).length),
  };
}

/** Сервер рүү явах бие: зөвхөн whitelist талбар. */
export function buildChatBody(turns: readonly ChatTurn[], ctx: ChatContext): ChatBody {
  return {
    messages: turns.map((t) => ({ role: t.role, text: t.text })),
    context: {
      moodId: ctx.moodId,
      intensity: ctx.intensity,
      sleepHours: ctx.sleepHours,
      stress: ctx.stress,
      exercisesToday: ctx.exercisesToday,
    },
  };
}

export const userTurns = (turns: readonly ChatTurn[]): number => turns.filter((t) => t.role === 'user').length;

export type SendResult =
  | { kind: 'reply'; text: string; fallback: boolean }
  | { kind: 'crisis' }
  | { kind: 'disabled' }
  | { kind: 'error' };

export interface ChatDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  baseUrl: string;
  timeoutMs: number;
}

export function defaultChatDeps(): ChatDeps {
  const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return { fetch: (u, i) => fetch(u, i), baseUrl: base, timeoutMs: 15_000 };
}

/** POST /api/chat. Хариуг дахин шалгана (crisis үг → crisis, хоосон/урт → fallback). */
export async function postChat(body: ChatBody, fallbackText: string, deps: ChatDeps = defaultChatDeps()): Promise<SendResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs);
  try {
    const res = await deps.fetch(`${deps.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (res.status === 404) return { kind: 'disabled' };
    if (!res.ok) return { kind: 'error' };
    const j = (await res.json()) as unknown;
    if (typeof j !== 'object' || j === null) return { kind: 'error' };
    const o = j as Record<string, unknown>;
    if (o.ok !== true) return { kind: 'error' };
    if (o.crisis === true) return { kind: 'crisis' };
    if (typeof o.text !== 'string') return { kind: 'error' };
    const text = o.text.replace(/\s+/g, ' ').trim();
    // Сервер шалгасан ч дахин: хариунд crisis үг байвал crisis урсгал (1800-2000).
    if (detectCrisis(text).crisis) return { kind: 'crisis' };
    if (!text || text.length > MAX_TEXT) return { kind: 'reply', text: fallbackText, fallback: true };
    return { kind: 'reply', text, fallback: o.fallback === true };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timer);
  }
}

export type SubmitOutcome =
  | { kind: 'blocked' } // зөвшөөрөлгүй / нам гүм үе / вэб биш: сүлжээнд хүрээгүй
  | { kind: 'empty' }
  | { kind: 'tooLong' }
  | { kind: 'limit' }
  | { kind: 'crisis'; local: boolean }
  | { kind: 'reply'; turns: ChatTurn[]; fallback: boolean }
  | { kind: 'disabled' }
  | { kind: 'error' };

export interface SubmitInput {
  text: string;
  turns: readonly ChatTurn[];
  context: ChatContext;
  /** chatAllowed(зөвшөөрөл, crisisAt, now) && вэб. */
  allowed: boolean;
  fallbackText: string;
  markCrisis: () => void;
  send?: (body: ChatBody) => Promise<SendResult>;
}

/**
 * Нэг мессеж илгээх бүх дүрэм нэг дор (дэлгэц зөвхөн үүнийг дуудна):
 * зөвшөөрөл → хоосон/урт → 20-ийн хязгаар → утсан дээрх crisis (илэрвэл markCrisis, сүлжээгүй) → сервер.
 */
export async function submitMessage(input: SubmitInput): Promise<SubmitOutcome> {
  if (!input.allowed) return { kind: 'blocked' };
  const text = input.text.trim();
  if (!text) return { kind: 'empty' };
  if (text.length > MAX_TEXT) return { kind: 'tooLong' };
  if (userTurns(input.turns) >= MAX_USER_TURNS) return { kind: 'limit' };
  if (detectCrisis(text).crisis) {
    input.markCrisis();
    return { kind: 'crisis', local: true };
  }
  const turns: ChatTurn[] = [...input.turns, { role: 'user', text }];
  const send = input.send ?? ((b: ChatBody) => postChat(b, input.fallbackText));
  const r = await send(buildChatBody(turns, input.context));
  if (r.kind === 'crisis') {
    input.markCrisis();
    return { kind: 'crisis', local: false };
  }
  if (r.kind === 'reply') return { kind: 'reply', turns: [...turns, { role: 'assistant', text: r.text }], fallback: r.fallback };
  return r;
}

// «Амартай ярилцах» клиент: /api/chat. CLAUDE.md §3 (12/13), §5.
// Утаснаас гарах зүйл (энд л бүрддэг):
//   messages: зөвхөн энэ ярианы { role, text } (санах ойд, хадгалахгүй)
//   voice:    дуугаар ярилцаж байгаа эсэх (хариу богино байхад)
//   context:  өнөөдрийн мэдрэмжийн id, нойр (цаг), стресс 1–5, өнөөдөр дууссан дасгалын тоо,
//             дасгалын доор ярилцаж байвал тухайн дасгалын id
// Хэзээ ч: нэр, ID, огноо, тэмдэглэл/журнал, тестийн хариу.
// Илгээхээс ӨМНӨ утсан дээр detectCrisis. Илэрвэл сүлжээнд огт хүрэхгүй.
// Мессеж, хариуг лог руу бичихгүй, хадгалахгүй.

import { isBuiltInExercise, isBuiltInMood } from '../content/overrides';
import { detectCrisis } from '../../_review/src/safety/crisis';
import type { DbData } from '../db/types';
import { dayKey } from '../psych/habit';

/** Өдөрт илгээх зурвасын дээд тоо (chatPrefs.ts-ийн тоолуур). Нэг ярианд ч мөн адил. */
export const MAX_USER_TURNS = 20;
/** Хэрэглэгчийн нэг зурвас. */
export const MAX_TEXT = 500;
/** Амарын нэг хариу (серверийнхтэй ижил). */
export const MAX_REPLY = 1000;

export type ChatRole = 'user' | 'assistant';

export interface ChatTurn {
  role: ChatRole;
  text: string;
}

export interface ChatContext {
  moodId: string | null;
  sleepHours: number | null;
  stress: number | null;
  exercisesToday: number;
  /** Зөвхөн дасгалын доор ярилцах үед. */
  exerciseId?: string;
}

export interface ChatBody {
  messages: ChatTurn[];
  context: ChatContext;
  /** Дуугаар ярилцах горим: богино хариу хүснэ. */
  voice?: true;
}

const intOrNull = (v: number | null | undefined, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;

/** Өнөөдрийн хамгийн сүүлийн мэдрэмж + тоо. Тэмдэглэлийн текстийг огт уншихгүй. */
export function buildChatContext(data: DbData, now: Date, sleepHours: Record<string, number>): ChatContext {
  const today = dayKey(now);
  const moods = data.moods.filter((m) => dayKey(m.at) === today).sort((a, b) => a.at.localeCompare(b.at));
  const last = moods[moods.length - 1];
  const done = data.exercises.filter((s) => dayKey(s.at) === today && s.completedAt !== null).length;
  const sleep = last?.sleep ? sleepHours[last.sleep] : undefined;
  return {
    // Админ нэмсэн мэдрэмжийг сервер мэдэхгүй тул илгээхгүй (илгээвэл хүсэлт бүхэлдээ татгалзагдана).
    moodId: last && isBuiltInMood(last.moodId) ? last.moodId : null,
    sleepHours: typeof sleep === 'number' ? sleep : null,
    stress: intOrNull(last?.stress, 1, 5),
    exercisesToday: Math.min(50, done),
  };
}

/** Дасгалын доорх яриа: аль дасгал, аль мэдрэмж дээр хийж байгааг нэмнэ. Сервер мэдэхгүй id-г илгээхгүй. */
export function withExercise(ctx: ChatContext, at: { exerciseId: string; moodId: string }): ChatContext {
  return {
    ...ctx,
    moodId: isBuiltInMood(at.moodId) ? at.moodId : ctx.moodId,
    ...(isBuiltInExercise(at.exerciseId) ? { exerciseId: at.exerciseId } : {}),
  };
}

/** Сервер рүү явах бие: зөвхөн whitelist талбар. */
export function buildChatBody(turns: readonly ChatTurn[], ctx: ChatContext, voice = false): ChatBody {
  return {
    messages: turns.map((t) => ({ role: t.role, text: t.text })),
    context: {
      moodId: ctx.moodId,
      sleepHours: ctx.sleepHours,
      stress: ctx.stress,
      exercisesToday: ctx.exercisesToday,
      ...(ctx.exerciseId ? { exerciseId: ctx.exerciseId } : {}),
    },
    ...(voice ? { voice: true as const } : {}),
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
  return { fetch: (u, i) => fetch(u, i), baseUrl: base, timeoutMs: 35_000 };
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
    const text = o.text.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    // Сервер шалгасан ч дахин: хариунд crisis үг байвал crisis урсгал (1800-2000).
    if (detectCrisis(text).crisis) return { kind: 'crisis' };
    if (!text || text.length > MAX_REPLY) return { kind: 'reply', text: fallbackText, fallback: true };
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
  /** Өнөөдөр аль хэдийн илгээсэн зурвасын тоо (chatUsedToday). */
  usedToday?: number;
  /** chatAllowed(зөвшөөрөл, crisisAt, now) && вэб. */
  allowed: boolean;
  fallbackText: string;
  voice?: boolean;
  markCrisis: () => void;
  send?: (body: ChatBody) => Promise<SendResult>;
}

/**
 * Нэг мессеж илгээх бүх дүрэм нэг дор (дэлгэц зөвхөн үүнийг дуудна):
 * зөвшөөрөл → хоосон → утсан дээрх crisis (илэрвэл markCrisis, сүлжээгүй) → урт → 20-ийн хязгаар → сервер.
 */
export async function submitMessage(input: SubmitInput): Promise<SubmitOutcome> {
  if (!input.allowed) return { kind: 'blocked' };
  const text = input.text.trim();
  if (!text) return { kind: 'empty' };
  // Хязгаараас өмнө: дуугаар ярихад хязгаар дууссан ч аюулын үгийг заавал барина.
  if (detectCrisis(text).crisis) {
    input.markCrisis();
    return { kind: 'crisis', local: true };
  }
  if (text.length > MAX_TEXT) return { kind: 'tooLong' };
  if (Math.max(input.usedToday ?? 0, userTurns(input.turns)) >= MAX_USER_TURNS) return { kind: 'limit' };
  const turns: ChatTurn[] = [...input.turns, { role: 'user', text }];
  const send = input.send ?? ((b: ChatBody) => postChat(b, input.fallbackText));
  const r = await send(buildChatBody(turns, input.context, input.voice));
  if (r.kind === 'crisis') {
    input.markCrisis();
    return { kind: 'crisis', local: false };
  }
  if (r.kind === 'reply') return { kind: 'reply', turns: [...turns, { role: 'assistant', text: r.text }], fallback: r.fallback };
  return r;
}

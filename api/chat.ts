// POST /api/chat: «Амартай ярилцах» туршилтын чат. Логик нь _lib/chat.ts-д.
// CHAT_ENABLED === 'true' биш бол 404 (серверийн унтраалга, Vercel env). ANTHROPIC_API_KEY зөвхөн Vercel env-д.
// Мессежийн агуулгыг лог руу бичихгүй, хадгалахгүй.

import { chatDepsFromEnv, handleChat } from './_lib/chat';
import { handleOptions } from './_lib/handlers';

// Claude API-д 12 с (vercel.json maxDuration = 20 с).
const TIMEOUT_MS = 12_000;

export function POST(request: Request): Promise<Response> {
  return handleChat(request, chatDepsFromEnv(process.env, TIMEOUT_MS));
}

export function OPTIONS(): Response {
  return handleOptions();
}

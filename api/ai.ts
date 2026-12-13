// POST /api/ai: mood map-ийн AI санал (дасгал сонгох, долоо хоногийн ажиглалт). Логик нь _lib/ai.ts-д.
// ANTHROPIC_API_KEY зөвхөн Vercel env-д (EXPO_PUBLIC биш). Байхгүй бол 503 → апп дүрмээр ажиллана.
// Нэвтрэлт шаардахгүй (prototype), гэхдээ хүлээн авах талбар нь хатуу whitelist, IP-ээр хязгаарлана.

import { aiDepsFromEnv, handleAi } from './_lib/ai';
import { handleOptions } from './_lib/handlers';

// Claude API-д 10 с (vercel.json maxDuration = 15 с).
const TIMEOUT_MS = 10_000;

export function POST(request: Request): Promise<Response> {
  return handleAi(request, aiDepsFromEnv(process.env, TIMEOUT_MS));
}

export function OPTIONS(): Response {
  return handleOptions();
}

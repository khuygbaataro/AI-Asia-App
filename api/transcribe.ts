// POST /api/transcribe: тэмдэглэлийн дуу → текст (OpenAI). Логик нь _lib/transcribe.ts-д.
// OPENAI_API_KEY зөвхөн Vercel env-д (EXPO_PUBLIC биш). Байхгүй бол 503 → апп «гараар бичиж болно» гэж хэлнэ.

import { handleOptions } from './_lib/handlers';
import { handleTranscribe, transcribeDepsFromEnv } from './_lib/transcribe';

// OpenAI-д 35 с (vercel.json maxDuration = 45 с).
const TIMEOUT_MS = 35_000;

export function POST(request: Request): Promise<Response> {
  return handleTranscribe(request, transcribeDepsFromEnv(process.env, TIMEOUT_MS));
}

export function OPTIONS(): Response {
  return handleOptions();
}

// POST /api/speak: Амарын хариуг монголоор уншина (Чимэгэ). Логик нь _lib/speak.ts-д.
// CHIMEGE_TOKEN зөвхөн Vercel env-д. Байхгүй бол 503 → апп хариуг бичгээр харуулна.

import { handleOptions } from './_lib/handlers';
import { handleSpeak, speakDepsFromEnv } from './_lib/speak';

// Чимэгэд 20 с (vercel.json maxDuration = 25 с).
const TIMEOUT_MS = 20_000;

export function POST(request: Request): Promise<Response> {
  return handleSpeak(request, speakDepsFromEnv(process.env, TIMEOUT_MS));
}

export function OPTIONS(): Response {
  return handleOptions();
}

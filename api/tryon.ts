// POST /api/tryon: хэрэглэгчийн AI дүр (эсвэл зураг) + каталогийн бараа → try-on зураг (base64).
// Vercel serverless function (Node runtime). Логик нь _lib/handlers.ts-д.
// FASHN_API_KEY зөвхөн Vercel env-д (EXPO_PUBLIC биш). Байхгүй бол мок горим.

import { depsFromEnv, handleOptions, handleTryOn } from './_lib/handlers';

// Vercel maxDuration (vercel.json) = 60 с. Vendor-д 50 с.
const BUDGET_MS = 50_000;

export function POST(request: Request): Promise<Response> {
  return handleTryOn(request, depsFromEnv(process.env, BUDGET_MS));
}

export function OPTIONS(): Response {
  return handleOptions();
}

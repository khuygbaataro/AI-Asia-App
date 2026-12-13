// POST /api/avatar: хэрэглэгчийн зураг(ууд) + 3 enum (хүйс, биеийн хэлбэр, өндрийн бүлэг) → бодит AI дүр (base64).
// Юу ч хадгалахгүй. Үр дүнг утас өөрөө (хэрэглэгч зөвшөөрвөл) хадгална.

import { depsFromEnv, handleAvatar, handleOptions } from './_lib/handlers';

// Vercel maxDuration (vercel.json) = 120 с. face_reference ~20 с нэмдэг тул vendor-д 105 с.
const BUDGET_MS = 105_000;

export function POST(request: Request): Promise<Response> {
  return handleAvatar(request, depsFromEnv(process.env, BUDGET_MS));
}

export function OPTIONS(): Response {
  return handleOptions();
}

// POST /api/chatbot-helper: админ панелын «Туслах» (Sonnet). Логик нь _lib/chatbotHelper.ts-д.
// ANTHROPIC_API_KEY зөвхөн Vercel env-д. Хүсэлт, тохиргоог лог руу бичихгүй, хадгалахгүй.
import { handleHelper, helperDepsFromEnv } from './_lib/chatbotHelper';
import { handleOptions } from './_lib/handlers';

export function POST(request: Request): Promise<Response> {
  return handleHelper(request, helperDepsFromEnv(process.env));
}

export function OPTIONS(): Response {
  return handleOptions();
}

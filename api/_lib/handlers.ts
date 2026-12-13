// /api/tryon ба /api/avatar-ийн логик (тестлэгдэх цэвэр хэсэг).
// Дараалал: ижил origin → токен → бие шалгах → хязгаар (consume) → vendor.
// Юу ч хадгалахгүй: зураг санах ойд л байж, хариу буцаахад алга болно.

import { parseFigureInfo } from '../../src/pro/avatarInfo';
import { getProItem, isTryOnReady } from '../../src/pro/catalog';
import type { Authorizer } from './auth';
import { devAuthorizer, supabaseAuthorizer, supabaseEnv } from './auth';
import { bearerToken, checkImage, fail, isSameOrigin, json, readJson } from './http';
import type { TryOnVendor, VendorResult } from './vendor';
import { vendorFromEnv } from './vendor';

export interface HandlerDeps {
  vendor: TryOnVendor;
  /** null = Supabase тохируулаагүй, бодит vendor ажиллах боломжгүй. */
  authorize: Authorizer | null;
  now: () => number;
  /** Vendor-д өгөх хугацаа (мс). Vercel maxDuration-аас бага. */
  budgetMs: number;
  /** Pro горим (/api/avatar, /api/tryon) идэвхтэй эсэх. Зөвхөн сервер талын PRO_ENABLED === 'true' үед. Өгөгдмөлөөр унтраалттай (404). */
  proEnabled: boolean;
}

export function depsFromEnv(env: Record<string, string | undefined>, budgetMs: number): HandlerDeps {
  const vendor = vendorFromEnv(env);
  const sb = supabaseEnv(env);
  const authorize = sb ? supabaseAuthorizer(sb) : vendor.name === 'mock' ? devAuthorizer : null;
  return { vendor, authorize, now: Date.now, budgetMs, proEnabled: env.PRO_ENABLED === 'true' };
}

function respond(r: VendorResult, remaining: number, mock: boolean): Response {
  if (!r.ok) return fail(r.error);
  return json({ ok: true, image: r.image, overlayUrl: r.overlayUrl ?? null, mock, remaining });
}

async function guard(request: Request, deps: HandlerDeps) {
  if (request.method !== 'POST') return { res: fail('badRequest') };
  if (!isSameOrigin(request)) return { res: fail('forbidden') };
  if (!deps.authorize) return { res: fail('notConfigured') };
  const session = await deps.authorize(bearerToken(request));
  if (!session) return { res: fail('notSignedIn') };
  const body = await readJson(request);
  if (!body.ok) return { res: fail(body.error) };
  if (!body.value || typeof body.value !== 'object') return { res: fail('badRequest') };
  return { session, body: body.value as Record<string, unknown> };
}

/** POST /api/tryon  { modelImage: dataUri, itemId: string } */
export async function handleTryOn(request: Request, deps: HandlerDeps): Promise<Response> {
  if (!deps.proEnabled) return fail('disabled');
  const g = await guard(request, deps);
  if ('res' in g) return g.res as Response;
  const img = checkImage(g.body.modelImage);
  if (!img.ok) return fail(img.error);
  const item = typeof g.body.itemId === 'string' ? getProItem(g.body.itemId) : undefined;
  if (!item) return fail('badRequest');
  const mock = deps.vendor.name === 'mock';
  if (!mock && !isTryOnReady(item)) return fail('itemUnavailable');
  const used = await g.session.consume('tryon');
  if (!used.ok) return fail(used.reason === 'limit' ? 'limit' : 'failed');
  const r = await deps.vendor.tryOn(
    { modelImage: img.dataUri, garmentUrl: item.imageUrl, category: item.category },
    deps.now() + deps.budgetMs,
  );
  return respond(r, used.remaining, mock);
}

/** POST /api/avatar  { bodyPhoto: dataUri, facePhoto?: dataUri, info?: FigureInfo } */
export async function handleAvatar(request: Request, deps: HandlerDeps): Promise<Response> {
  if (!deps.proEnabled) return fail('disabled');
  const g = await guard(request, deps);
  if ('res' in g) return g.res as Response;
  const body = checkImage(g.body.bodyPhoto);
  if (!body.ok) return fail(body.error);
  let facePhoto: string | undefined;
  if (g.body.facePhoto !== undefined && g.body.facePhoto !== null) {
    const face = checkImage(g.body.facePhoto);
    if (!face.ok) return fail(face.error);
    if (face.bytes + body.bytes > 3.5 * 1024 * 1024) return fail('tooLarge');
    facePhoto = face.dataUri;
  }
  const info = parseFigureInfo(g.body.info);
  const used = await g.session.consume('avatar');
  if (!used.ok) return fail(used.reason === 'limit' ? 'limit' : 'failed');
  const r = await deps.vendor.createFigure({ bodyPhoto: body.dataUri, facePhoto, info }, deps.now() + deps.budgetMs);
  return respond(r, used.remaining, deps.vendor.name === 'mock');
}

/** OPTIONS: CORS толгой өгөхгүй (ижил origin л). */
export function handleOptions(): Response {
  return new Response(null, { status: 204, headers: { allow: 'POST, OPTIONS' } });
}

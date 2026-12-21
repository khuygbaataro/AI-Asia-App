// Нэргүй нэгдсэн тоолуур: админ панелын «Тайлан»-д. Сервер өдөр бүрийн нийт тоог л хадгална (0004_report.sql).
// Илгээхгүй зүйл: аль мэдрэмж, аль тест, хариу, оноо, тэмдэглэл, нэр, төхөөрөмжийн дугаар, нэвтрэлт.
// «Шинэ хүн», «өнөөдөр орсон» гэдгийг төхөөрөмж өөрөө мэдэж +1 илгээдэг тул таних дугаар хэрэггүй.
// Зөвхөн 16+ гэж баталж, зөвшөөрөл өгсөн хүнийг тоолно (allow). Зөвхөн вэбд: унтраах товч нь тэнд л бий.

import { Platform } from 'react-native';

import { cloudConfig } from './cloud/config';
import type { CloudConfig } from './cloud/config';
import { defaultStore } from './db/localStorage';
import type { KeyValueStore } from './db/localStorage';

export const USAGE_KEY = 'amar.usage';
/** Админаар нэвтэрсэн төхөөрөмжийг (багийн хүн) тоолохгүй. */
export const ADMIN_AUTH_KEY = 'amar.admin.auth';
export const METRICS = ['people', 'active', 'opens', 'seconds', 'moods', 'exercises', 'tests'] as const;
export type Metric = (typeof METRICS)[number];
type Counts = Partial<Record<Metric, number>>;

const AWAY_MS = 30 * 60_000;
const IDLE_MS = 3 * 60_000;
const TICK_S = 15;
/** Хугацааг 5 минут тутамд, апп нуугдахад илгээнэ: үйлдэл бүрийн яг цаг сервер рүү явахгүй. */
const FLUSH_TICKS = 20;

interface Saved {
  off?: boolean;
  seen?: boolean;
  day?: string;
  /** Сүүлд идэвхтэй байсан цаг: 30 минутаас илүү завсарлавал шинэ нээлт гэж тооцно. */
  at?: number;
  pending: Counts;
  /** Илгээгээгүй тоо аль өдрийнх вэ. Сервер өнөөдөрт бичдэг тул өмнөх өдрийнхийг хаяна. */
  pendingDay?: string;
}

/** Улаанбаатарын өдөр (UTC+8), серверийнхтэй адил. */
export const ubDay = (ms: number): string => new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10);

const add = (a: Counts, b: Counts): Counts =>
  Object.fromEntries(METRICS.map((m) => [m, (a[m] ?? 0) + (b[m] ?? 0)]).filter(([, n]) => Number(n) > 0));

export type Send = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>;

export function createUsage(config: CloudConfig | null, kv: KeyValueStore = defaultStore(), send: Send = (url, init) => fetch(url, init), now: () => number = Date.now) {
  let allowed: () => boolean = () => false;
  const read = (): Saved => {
    try {
      const v = JSON.parse(kv.getItem(USAGE_KEY) ?? '{}') as Partial<Saved>;
      return { ...v, pending: v.pending ?? {} };
    } catch {
      return { pending: {} };
    }
  };
  const write = (s: Saved) => {
    try {
      kv.setItem(USAGE_KEY, JSON.stringify(s));
    } catch {
      // Сан дүүрсэн: тоолуур аппад хэзээ ч саад болохгүй.
    }
  };
  const active = () => config !== null && !read().off && !kv.getItem(ADMIN_AUTH_KEY) && allowed();
  /** Өнөөдрийн илгээгээгүй тоо (өмнөх өдрийнх хаягдана). */
  const today = (s: Saved): Counts => (s.pendingDay === ubDay(now()) ? s.pending : {});
  const save = (s: Saved, c: Counts, extra: Partial<Saved> = {}) => write({ ...s, ...extra, pending: add(today(s), c), pendingDay: ubDay(now()) });

  const flush = async (): Promise<void> => {
    if (!config || !active()) return;
    const s = read();
    const batch = today(s);
    if (Object.keys(batch).length === 0) return;
    write({ ...s, pending: {} });
    const retry = await send(`${config.url}/rest/v1/rpc/usage_add`, {
      method: 'POST',
      headers: { apikey: config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p: batch }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
    }).then((r) => !r.ok && r.status >= 500, () => true);
    // Интернэтгүй, серверийн түр алдаа бол дахин илгээнэ. 4xx (SQL суугаагүй г.м.) бол хаяна.
    if (retry && active()) save(read(), batch);
  };

  return {
    /** Хэнийг тоолж болохыг (16+, зөвшөөрөл өгсөн) аппын төлөв хэлнэ. */
    allow(fn: () => boolean) {
      allowed = fn;
    },
    /** Апп нээгдэх, буцаж харагдах, зөвшөөрөл өгөх бүрт. Давхар тоолохгүй. */
    visit() {
      if (!active()) return;
      const s = read();
      const day = ubDay(now());
      const c: Counts = {};
      if (!s.seen) c.people = 1;
      if (s.day !== day) c.active = 1;
      if (!s.at || now() - s.at > AWAY_MS) c.opens = 1;
      save(s, c, { seen: true, day, at: now() });
      if (Object.keys(c).length > 0) void flush();
    },
    count(m: 'moods' | 'exercises' | 'tests') {
      if (active()) save(read(), { [m]: 1 }, { at: now() });
    },
    seconds(n: number) {
      if (active()) save(read(), { seconds: n }, { at: now() });
    },
    flush,
    isOff: () => Boolean(read().off),
    /** Унтраахад илгээгээгүй тоо устна. */
    setOff: (off: boolean) => write({ ...read(), off, pending: {} }),
    /** «Бүх өгөгдлөө устгах»: унтраасан сонголтыг л үлдээнэ. */
    reset: () => write({ off: read().off, pending: {} }),
  };
}

// Хөгжүүлэлтийн орчин, автомат шалгалтын хөтөч, native аппыг тоолохгүй.
const automated = typeof navigator !== 'undefined' && navigator.webdriver === true;
export const usage = createUsage(__DEV__ || automated || Platform.OS !== 'web' ? null : cloudConfig());

/** Нээлт, дэлгэц харагдаж байгаа хугацааг тоолно (вэб). 3 минут хүрэхгүй бол хугацаа зогсоно. */
export function startUsage(): (() => void) | undefined {
  if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;
  const inAdmin = () => window.location.pathname.startsWith('/admin');
  // Админ панел нь аппын хэрэглээ биш.
  if (inAdmin()) return undefined;
  let touched = Date.now();
  let ticks = 0;
  const touch = () => {
    // Удаан хөдөлгөөнгүй байгаад буцаж ирсэн бол шинэ нээлт, шинэ өдөр байж болно.
    if (Date.now() - touched > IDLE_MS) usage.visit();
    touched = Date.now();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'visible') touch();
    else void usage.flush();
  };
  const leave = () => void usage.flush();
  const timer = setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - touched > IDLE_MS || inAdmin()) return;
    usage.seconds(TICK_S);
    if (++ticks % FLUSH_TICKS === 0) void usage.flush();
  }, TICK_S * 1000);
  const inputs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
  for (const e of inputs) window.addEventListener(e, touch, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', leave);
  usage.visit();
  return () => {
    clearInterval(timer);
    for (const e of inputs) window.removeEventListener(e, touch);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', leave);
  };
}

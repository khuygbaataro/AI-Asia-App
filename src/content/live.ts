// Нийтлэгдсэн контентыг татах, утсан дээр хадгалах. Зөвхөн УНШИНА: хэрэглэгчийн нэвтрэлт, мэдээлэл илгээхгүй.
// Дараалал: хадгалсан хувилбар шууд → ард нь шинийг татна → хэрэглэгч тест, дасгалын дундуур биш үед солино.

import { create } from 'zustand';

import { cloudConfig } from '../cloud/config';
import type { CloudConfig } from '../cloud/config';
import { defaultStore } from '../db/localStorage';
import type { KeyValueStore } from '../db/localStorage';
import { applyContent, SECTIONS } from './overrides';
import type { SectionId } from './overrides';

export const CONTENT_STORAGE_KEY = 'amar.content';
const TIMEOUT_MS = 8000;

export interface LiveRow {
  section: SectionId;
  version: number;
  doc: unknown;
}

/** Контент солигдох бүрт нэмэгдэнэ: жагсаалт харуулдаг дэлгэцүүд үүнийг дагаж дахин зурагдана. */
export const useContentVersion = create<{ v: number }>(() => ({ v: 0 }));

function parseRows(v: unknown): LiveRow[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter(
    (r): r is LiveRow =>
      typeof r === 'object' && r !== null && SECTIONS.includes((r as LiveRow).section) && Number.isInteger((r as LiveRow).version),
  );
}

function applyRows(rows: readonly LiveRow[]): void {
  applyContent(Object.fromEntries(rows.map((r) => [r.section, r.doc])));
  useContentVersion.setState((s) => ({ v: s.v + 1 }));
}

function readCache(kv: KeyValueStore): LiveRow[] {
  try {
    return parseRows(JSON.parse(kv.getItem(CONTENT_STORAGE_KEY) ?? '[]')) ?? [];
  } catch {
    return [];
  }
}

/** Апп нээгдэх үед, дэлгэц зурагдахаас өмнө (синхрон). */
export function restoreContent(kv: KeyValueStore = defaultStore()): void {
  const rows = readCache(kv);
  if (rows.length > 0) applyRows(rows);
}

/** Энэ төхөөрөмж дээр шууд хэрэглэнэ. */
export function saveContent(rows: readonly LiveRow[], kv: KeyValueStore = defaultStore()): void {
  try {
    kv.setItem(CONTENT_STORAGE_KEY, JSON.stringify(rows));
  } catch {
    // Сан дүүрсэн: энэ удаа хэрэглээд, дараагийн нээлтэд дахин татна.
  }
  applyRows(rows);
}

/** Шинэ хувилбар байвал буцаана, үгүй (эсвэл сүлжээгүй) бол null. */
export async function fetchContent(
  config: CloudConfig | null = cloudConfig(),
  kv: KeyValueStore = defaultStore(),
  get: typeof fetch = fetch,
): Promise<LiveRow[] | null> {
  if (!config) return null;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const res = await get(`${config.url}/rest/v1/content_live?select=section,version,doc`, {
      headers: { apikey: config.key },
      signal: stop.signal,
    });
    if (!res.ok) return null;
    const rows = parseRows(await res.json());
    if (!rows) return null;
    const key = (list: LiveRow[]) => list.map((r) => `${r.section}:${r.version}`).sort().join();
    return key(rows) === key(readCache(kv)) ? null : rows;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Эдгээр дэлгэц дээр контентыг солихгүй: асуулт, дасгал дундуур нь өөрчлөгдөхгүй. */
export function isBusyPath(path: string): boolean {
  return /^\/(tests\/.+|mood|exercise|reflect|journal|chat|celebrate|emergency)/.test(path);
}

let waiting: readonly LiveRow[] | null = null;

/** Татсан шинэ хувилбарыг тохиромжтой дэлгэц дээр л хэрэглэнэ, үгүй бол дараагийн дэлгэцийг хүлээнэ. */
export function flushContent(path: string, rows: readonly LiveRow[] | null = null, kv: KeyValueStore = defaultStore()): void {
  waiting = rows ?? waiting;
  if (!waiting || isBusyPath(path)) return;
  const next = waiting;
  waiting = null;
  saveContent(next, kv);
}

// Үүлэнд хадгалах зөвшөөрлийн цагийг зөвхөн энэ утсан дээр хадгална (хоёр зөвшөөрөл тусдаа).
import type { KeyValueStore } from '../db/localStorage';
import { memoryStore } from '../db/localStorage';

export const CLOUD_CONSENT_KEY = 'amar.account.cloudConsent';

export interface CloudConsentRecord {
  cloudAt: string | null;
  abroadAt: string | null;
}

function defaultKv(): KeyValueStore {
  const g = globalThis as { localStorage?: KeyValueStore };
  try {
    if (g.localStorage) return g.localStorage;
  } catch {
    // санах ой руу
  }
  return memoryStore();
}

const fallback = defaultKv();

export function saveCloudConsent(cloud: boolean, abroad: boolean, now: Date, kv: KeyValueStore = fallback): CloudConsentRecord {
  const at = now.toISOString();
  const rec: CloudConsentRecord = { cloudAt: cloud ? at : null, abroadAt: abroad ? at : null };
  kv.setItem(CLOUD_CONSENT_KEY, JSON.stringify(rec));
  return rec;
}

export function readCloudConsent(kv: KeyValueStore = fallback): CloudConsentRecord | null {
  try {
    const raw = kv.getItem(CLOUD_CONSENT_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<CloudConsentRecord>;
    return {
      cloudAt: typeof o.cloudAt === 'string' ? o.cloudAt : null,
      abroadAt: typeof o.abroadAt === 'string' ? o.abroadAt : null,
    };
  } catch {
    return null;
  }
}

/** Хоёуланг нь зөвшөөрсөн үед л Google руу шилжинэ. */
export function hasCloudConsent(rec: CloudConsentRecord | null): boolean {
  return Boolean(rec?.cloudAt && rec.abroadAt);
}

export function clearCloudConsent(kv: KeyValueStore = fallback): void {
  kv.removeItem(CLOUD_CONSENT_KEY);
}

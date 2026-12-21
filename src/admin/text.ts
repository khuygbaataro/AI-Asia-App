// Админ панелын бичвэр (дэлгэцгүй модулиудад ч хэрэгтэй).
import adminJson from '../../content/draft/admin.json';

export const t = adminJson;
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (all, k: string) => (k in v ? String(v[k]) : all));

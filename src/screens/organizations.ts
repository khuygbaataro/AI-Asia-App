// Тусламжийн байгууллагын жагсаалтыг шүүх, залгах холбоос үүсгэх (цэвэр логик).
import type { Organization } from '../content';

export interface OrgFilter {
  query: string;
  type: string | null;
  freeOnly: boolean;
}

export function filterOrganizations(list: Organization[], f: OrgFilter): Organization[] {
  const q = f.query.trim().toLowerCase();
  return list.filter((o) => {
    if (f.type && o.type !== f.type) return false;
    if (f.freeOnly && o.free !== true) return false;
    if (!q) return true;
    return [o.name, o.description, o.city, o.address ?? ''].some((x) => x.toLowerCase().includes(q));
  });
}

/** "1800-2000" -> "tel:18002000". */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function orgTypes(list: Organization[]): string[] {
  return Array.from(new Set(list.map((o) => o.type)));
}

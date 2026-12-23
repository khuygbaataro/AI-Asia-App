// Админ панелын төлөв: серверт байгаа хувилбар (saved), миний ноорог (draft), аль хувилбараас эхэлсэн (base).
import { create } from 'zustand';

import type { LiveRow } from '../content/live';
import { saveContent } from '../content/live';
import { bundled, clone, SECTIONS, upgradeDoc, validateSection } from '../content/overrides';
import type { ContentDocs, Issue, SectionId } from '../content/overrides';
import type { KeyValueStore } from '../db/localStorage';
import { changesOf } from './edit';
import { AdminError } from './repo';
import type { AdminErrorCode, AdminRepo, Role } from './repo';

export const DRAFT_KEY = 'amar.admin.draft';

export type Phase = 'loading' | 'notConfigured' | 'notInstalled' | 'offline' | 'signedOut' | 'denied' | 'ready';
export type PublishResult = { ok: true; version: number } | { ok: false; issues: Issue[] } | { ok: false; error: AdminErrorCode };

type Versions = Record<SectionId, number>;
interface SavedDraft {
  base: Partial<Versions>;
  docs: Partial<ContentDocs>;
}

export interface AdminState {
  phase: Phase;
  email: string;
  role: Role | null;
  live: LiveRow[];
  saved: ContentDocs;
  draft: ContentDocs;
  base: Versions;
  start(): Promise<void>;
  signIn(): Promise<AdminErrorCode | null>;
  signOut(): Promise<void>;
  edit<S extends SectionId>(section: S, doc: ContentDocs[S]): void;
  /** Ноорог хаяад серверийн сүүлийн хувилбарыг авна. */
  discard(section: SectionId): Promise<AdminErrorCode | null>;
  publish(section: SectionId, note: string): Promise<PublishResult>;
  /** Хуучин хувилбарыг ноорог болгож ачаална: админ хараад өөрөө нийтэлнэ. version null = анхны контент. */
  loadVersion(section: SectionId, version: number | null): Promise<AdminErrorCode | null>;
}

const zero: Versions = { library: 0, tests: 0, organizations: 0, texts: 0, chatbot: 0 };
const allBundled = (): ContentDocs => ({
  library: bundled('library'), tests: bundled('tests'), organizations: bundled('organizations'), texts: {},
  chatbot: bundled('chatbot'),
});

/** Серверийн баримтыг засах хэлбэрт. null эсвэл уншигдахгүй бол анхны контент. */
function toDoc<S extends SectionId>(section: S, doc: unknown): ContentDocs[S] {
  if (doc === null || doc === undefined) return bundled(section);
  const next = upgradeDoc(section, doc);
  if (validateSection(section, next).some((i) => i.code === 'shape')) return bundled(section);
  return clone(next) as ContentDocs[S];
}

const code = (e: unknown): AdminErrorCode => (e instanceof AdminError ? e.code : 'network');

export function createAdminStore(repo: AdminRepo | null, kv: KeyValueStore) {
  return create<AdminState>((set, get) => {
    const dirty = (s: Pick<AdminState, 'saved' | 'draft'>) => SECTIONS.filter((x) => changesOf(x, s.saved, s.draft).length > 0);

    const readDraft = (): SavedDraft => {
      try {
        const v = JSON.parse(kv.getItem(DRAFT_KEY) ?? 'null') as Partial<SavedDraft> | null;
        return { base: v?.base ?? {}, docs: v?.docs ?? {} };
      } catch {
        return { base: {}, docs: {} };
      }
    };

    /** Зөвхөн энэ хэсгийг бичнэ: өөр цонхонд засаж буй бусад хэсгийн ноорогт хүрэхгүй. */
    const persist = (section: SectionId) => {
      const { draft, base } = get();
      const kept = readDraft();
      if (dirty(get()).includes(section)) {
        kept.base[section] = base[section];
        Object.assign(kept.docs, { [section]: draft[section] });
      } else {
        delete kept.base[section];
        delete kept.docs[section];
      }
      try {
        if (Object.keys(kept.docs).length === 0) kv.removeItem(DRAFT_KEY);
        else kv.setItem(DRAFT_KEY, JSON.stringify(kept));
      } catch {
        // Сан дүүрсэн: ноорог энэ цонхонд л үлдэнэ.
      }
    };

    const takeLive = (rows: LiveRow[]) => {
      const saved = allBundled();
      const base = { ...zero };
      for (const r of rows) {
        Object.assign(saved, { [r.section]: toDoc(r.section, r.doc) });
        base[r.section] = r.version;
      }
      return { live: rows, saved, base };
    };

    const openSection = (section: SectionId, rows: LiveRow[], newer?: Partial<ContentDocs>) => {
      const next = takeLive(rows);
      // Засаагүй хэсгүүд мөн шинэчлэгдэнэ; засаж байгаа өөр хэсгийн ноорогт хүрэхгүй.
      const keep = dirty(get()).filter((x) => x !== section);
      set((s) => {
        const draft = clone(next.saved);
        const base = { ...next.base };
        for (const k of keep) {
          Object.assign(draft, { [k]: s.draft[k] });
          base[k] = s.base[k];
        }
        return { live: rows, saved: next.saved, draft: { ...draft, ...newer }, base };
      });
      persist(section);
    };

    return {
      phase: repo ? 'loading' : 'notConfigured',
      email: '',
      role: null,
      live: [],
      saved: allBundled(),
      draft: allBundled(),
      base: { ...zero },

      start: async () => {
        if (!repo) return;
        set({ phase: 'loading' });
        try {
          const me = await repo.me();
          if (!me) return set({ phase: 'signedOut' });
          if (!me.role) return set({ phase: 'denied', email: me.email });
          const next = takeLive(await repo.live());
          const draft = clone(next.saved);
          const base = { ...next.base };
          // Дуусаагүй ноорог. Эхэлсэн хувилбар нь хуучирсан бол нийтлэхэд сервер «conflict» гэж хэлнэ.
          const old = readDraft();
          for (const s of SECTIONS) {
            const doc = upgradeDoc(s, old.docs[s]);
            if (doc === undefined || validateSection(s, doc).some((i) => i.code === 'shape')) continue;
            Object.assign(draft, { [s]: doc });
            base[s] = old.base[s] ?? base[s];
          }
          set({ phase: 'ready', email: me.email, role: me.role, live: next.live, saved: next.saved, draft, base });
        } catch (e) {
          const c = code(e);
          set({ phase: c === 'notInstalled' ? 'notInstalled' : c === 'notAdmin' ? 'denied' : 'offline' });
        }
      },

      signIn: async () => {
        try {
          await repo?.signIn();
          return null;
        } catch (e) {
          return code(e);
        }
      },
      signOut: async () => {
        await repo?.signOut();
        set({ phase: 'signedOut', email: '', role: null });
      },

      edit: (section, doc) => {
        set((s) => ({ draft: { ...s.draft, [section]: doc } }));
        persist(section);
      },

      discard: async (section) => {
        try {
          openSection(section, (await repo?.live()) ?? []);
          return null;
        } catch (e) {
          return code(e);
        }
      },

      publish: async (section, note) => {
        if (!repo) return { ok: false, error: 'network' };
        const doc = get().draft[section];
        const issues = validateSection(section, doc);
        if (issues.length > 0) return { ok: false, issues };
        // Анхны контенттой яг ижил бол null: дараагийн апп шинэчлэлтийн контент шууд үйлчилнэ.
        const same = changesOf(section, allBundled(), get().draft).length === 0;
        try {
          const version = await repo.publish(section, same ? null : doc, get().base[section], note.trim());
          const rows = [...get().live.filter((r) => r.section !== section), { section, version, doc: same ? null : clone(doc) }];
          // Хүсэлт явж байх зуур хийсэн засвар нийтлээгүй ноорог хэвээр үлдэнэ.
          const now = get().draft[section];
          openSection(section, rows, now === doc ? undefined : { [section]: now });
          saveContent(rows, kv);
          return { ok: true, version };
        } catch (e) {
          return { ok: false, error: code(e) };
        }
      },

      loadVersion: async (section, version) => {
        try {
          const doc = version === null ? null : await repo?.version(section, version);
          const rows = (await repo?.live()) ?? [];
          openSection(section, rows);
          get().edit(section, toDoc(section, doc));
          return null;
        } catch (e) {
          return code(e);
        }
      },
    };
  });
}

export type AdminStore = ReturnType<typeof createAdminStore>;

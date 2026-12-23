// Админы сервертэй харилцах хэсэг. Эрхийг сервер (0003_admin.sql) шалгана: энд байгаа `role` зөвхөн дэлгэцэд.
// Аппын хэрэглэгчийн нэвтрэлтээс тусдаа session (amar.admin.auth): админ нэвтэрснээр апп үүлэн горимд орохгүй.

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';

import { parseCallback } from '../cloud/auth';
import type { CloudConfig } from '../cloud/config';
import type { LiveRow } from '../content/live';
import type { BotConfig } from '../content/chatbot';
import type { Issue, SectionId } from '../content/overrides';
import type { KeyValueStore } from '../db/localStorage';
import { ADMIN_AUTH_KEY } from '../usage';
import { newId } from './edit';
import { formScript } from './formScript';
import type { SurveyRow, UsageRow } from './report';
import { t } from './text';

export type Role = 'owner' | 'editor';
export type AdminErrorCode = 'conflict' | 'notAdmin' | 'lastOwner' | 'tooLarge' | 'tooMany' | 'notInstalled' | 'network'
  | 'needsChatbotSql' | 'helperNotConfigured' | 'helperLimit' | 'helperFailed' | 'botNotConfigured' | 'botPreview';

export class AdminError extends Error {
  constructor(readonly code: AdminErrorCode) {
    super(code);
  }
}

export interface HistoryRow {
  section: SectionId;
  version: number;
  note: string;
  author: string;
  created_at: string;
  is_default: boolean;
}
export interface AdminRow {
  email: string;
  role: Role;
}

/** «Туршиж үзэх»: ботод илгээх зүйл, ботын хариу. Amarchatbot репогийн src/preview.ts-тэй ижил. */
export type BotInput = { type: 'start' } | { type: 'text'; text: string } | { type: 'payload'; payload: string };
export interface BotMessage {
  text: string;
  buttons?: ({ kind: 'url'; title: string; url: string } | { kind: 'postback'; title: string; payload: string })[];
  replies?: { title: string; payload: string }[];
}
/** `declined` = туслах боломжгүй гэсэн (хоосон бол шалтгаангүй). `issues` хоосон биш бол саналыг авахгүй. */
export type BotProposal = { declined: string } | { summary: string; config: BotConfig; issues: Issue[] };

export interface AdminRepo {
  /** null = нэвтрээгүй. role null = нэвтэрсэн ч админ биш. */
  me(): Promise<{ email: string; role: Role | null } | null>;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  live(): Promise<LiveRow[]>;
  publish(section: SectionId, doc: unknown, base: number, note: string): Promise<number>;
  history(): Promise<HistoryRow[]>;
  version(section: SectionId, version: number): Promise<unknown>;
  admins(): Promise<AdminRow[]>;
  setAdmin(email: string, role: Role): Promise<void>;
  removeAdmin(email: string): Promise<void>;
  usage(): Promise<UsageRow[]>;
  surveys(): Promise<SurveyRow[]>;
  /** Шинэ судалгаа бүртгэж, Google Form-д буулгах кодыг буцаана (нэг л удаа харагдана). */
  newSurvey(): Promise<string>;
  removeSurvey(id: string): Promise<void>;
  /** Sonnet туслах: зөвхөн санал буцаана, юу ч хадгалахгүй. */
  botHelp(request: string, config: BotConfig): Promise<BotProposal>;
  /** Ноорог тохиргоог жинхэнэ ботын кодоор туршина. Messenger рүү юу ч явахгүй. */
  botPreview(config: BotConfig, input: BotInput): Promise<{ messages: BotMessage[]; aiReady: boolean }>;
}

/** Серверийн алдааг ойлгомжтой код болгоно. */
export function errorCode(e: { code?: string; message?: string }): AdminErrorCode {
  const m = e.message ?? '';
  if (m.includes('conflict')) return 'conflict';
  if (m.includes('bad_section')) return 'needsChatbotSql';
  if (m.includes('last_owner')) return 'lastOwner';
  if (m.includes('too_large')) return 'tooLarge';
  if (m.includes('too_many')) return 'tooMany';
  // PGRST202/205: функц, хүснэгт алга = SQL ажиллуулаагүй.
  if (e.code === 'PGRST202' || e.code === 'PGRST205' || e.code === '42P01') return 'notInstalled';
  if (m.includes('not_admin') || e.code === '42501') return 'notAdmin';
  return 'network';
}

export function createSupabaseAdminRepo(config: CloudConfig, storage: KeyValueStore, page: { href: string; origin: string; clean: () => void }, chatbotUrl: string | null = null): AdminRepo {
  const client: SupabaseClient = createClient(config.url, config.key, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage, storageKey: ADMIN_AUTH_KEY },
  });
  const rpc = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw new AdminError(errorCode(error));
    return data as T;
  };
  /** Админы токентой POST. Сүлжээ тасарвал network. */
  const post = async (url: string, body: unknown): Promise<{ status: number; data: unknown }> => {
    const { data } = await client.auth.getSession();
    if (!data.session) throw new AdminError('notAdmin');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` },
        body: JSON.stringify(body),
      });
      return { status: res.status, data: await res.json().catch(() => null) };
    } catch {
      throw new AdminError('network');
    }
  };
  return {
    async me() {
      const { code } = parseCallback(page.href);
      if (code) {
        // Нэг удаагийн код: солиод хаягийн мөрөөс арилгана.
        await client.auth.exchangeCodeForSession(code).catch(() => undefined);
        page.clean();
      }
      const { data } = await client.auth.getSession();
      if (!data.session) return null;
      const me = await rpc<{ email: string | null; role: Role | null }>('admin_me');
      return { email: me.email ?? '', role: me.role };
    },
    async signIn() {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${page.origin}/admin`, queryParams: { prompt: 'select_account' } },
      });
      if (error) throw new AdminError('network');
    },
    async signOut() {
      await client.auth.signOut({ scope: 'local' });
    },
    async live() {
      const { data, error } = await client.from('content_live').select('section,version,doc');
      if (error) throw new AdminError(errorCode(error));
      return data as LiveRow[];
    },
    publish: (section, doc, base, note) => rpc<number>('admin_publish', { p_section: section, p_doc: doc, p_base: base, p_note: note }),
    history: () => rpc<HistoryRow[]>('admin_history'),
    version: (section, version) => rpc<unknown>('admin_version', { p_section: section, p_version: version }),
    admins: () => rpc<AdminRow[]>('admin_list'),
    setAdmin: (email, role) => rpc<void>('admin_set', { p_email: email, p_role: role }),
    removeAdmin: (email) => rpc<void>('admin_remove', { p_email: email }),
    usage: () => rpc<UsageRow[]>('admin_usage'),
    surveys: () => rpc<SurveyRow[]>('admin_surveys'),
    newSurvey: async () => formScript(config, await rpc<string>('admin_survey_new')),
    removeSurvey: (id) => rpc<void>('admin_survey_remove', { p_id: id }),
    async botHelp(request, config) {
      const { status, data } = await post('/api/chatbot-helper', { request, config });
      if (status === 200 && data) return data as BotProposal;
      if (status === 401 || status === 403) throw new AdminError('notAdmin');
      throw new AdminError(status === 503 ? 'helperNotConfigured' : status === 429 ? 'helperLimit' : status === 413 ? 'tooLarge' : 'helperFailed');
    },
    async botPreview(config, input) {
      if (!chatbotUrl) throw new AdminError('botNotConfigured');
      const { status, data } = await post(`${chatbotUrl}/api/preview`, { config, input });
      if (status === 200 && data) return data as { messages: BotMessage[]; aiReady: boolean };
      throw new AdminError(status === 403 ? 'notAdmin' : status === 503 ? 'botNotConfigured' : status === 413 ? 'tooLarge' : 'botPreview');
    },
  };
}

/** Зөвхөн хөгжүүлэлтийн орчинд (/admin?demo=1) ба тестэд: сервергүй, энэ төхөөрөмж дээр. */
export function createDemoAdminRepo(kv: KeyValueStore, now: () => Date = () => new Date()): AdminRepo {
  const KEY = 'amar.admin.demo';
  type Version = HistoryRow & { doc: unknown };
  interface Db {
    versions: Version[];
    admins: AdminRow[];
    usage?: UsageRow[];
    surveys?: SurveyRow[];
  }
  const me = 'demo@amar.test';
  const read = (): Db => JSON.parse(kv.getItem(KEY) ?? 'null') ?? { versions: [], admins: [{ email: me, role: 'owner' }] };
  const write = (db: Db) => kv.setItem(KEY, JSON.stringify(db));
  const latest = (db: Db, s: SectionId) => db.versions.filter((v) => v.section === s).sort((a, b) => b.version - a.version)[0];
  const guard = (db: Db) => {
    if (!db.admins.some((a) => a.role === 'owner')) throw new AdminError('lastOwner');
    write(db);
  };
  return {
    me: async () => ({ email: me, role: 'owner' }),
    signIn: async () => undefined,
    signOut: async () => undefined,
    live: async () => {
      const db = read();
      return [...new Set(db.versions.map((v) => v.section))].flatMap((s) => {
        const v = latest(db, s);
        return v ? [{ section: s, version: v.version, doc: v.doc }] : [];
      });
    },
    publish: async (section, doc, base, note) => {
      const db = read();
      const cur = latest(db, section)?.version ?? 0;
      if (cur !== base) throw new AdminError('conflict');
      db.versions.push({ section, version: cur + 1, doc, note, author: me, created_at: now().toISOString(), is_default: doc === null });
      write(db);
      return cur + 1;
    },
    history: async () => read().versions.map(({ doc: _doc, ...v }) => v).reverse(),
    version: async (section, version) => read().versions.find((v) => v.section === section && v.version === version)?.doc ?? null,
    admins: async () => read().admins,
    setAdmin: async (email, role) => {
      const db = read();
      const e = email.trim().toLowerCase();
      db.admins = [...db.admins.filter((a) => a.email !== e), { email: e, role }];
      guard(db);
    },
    removeAdmin: async (email) => {
      const db = read();
      db.admins = db.admins.filter((a) => a.email !== email);
      guard(db);
    },
    usage: async () => read().usage ?? [],
    surveys: async () => read().surveys ?? [],
    newSurvey: async () => {
      const db = read();
      const at = now().toISOString();
      write({ ...db, surveys: [...(db.surveys ?? []), { id: at, doc: null, created_at: at, updated_at: null }] });
      return formScript({ url: 'https://demo.test', key: 'demo' }, 'demo');
    },
    removeSurvey: async (id) => {
      const db = read();
      write({ ...db, surveys: (db.surveys ?? []).filter((x) => x.id !== id) });
    },
    // AI, бот дуудахгүй: дэлгэцийг л шалгана.
    botHelp: async (request, config) => ({
      summary: t.chatbot.demoHelp,
      config: { ...config, examples: [...config.examples, { id: newId('bot'), q: request.slice(0, 300), a: t.chatbot.demoAnswer }] },
      issues: [],
    }),
    botPreview: async (config, input) => ({
      aiReady: false,
      messages: [
        { text: t.chatbot.demoPreview },
        { text: input.type === 'start' ? config.phrases.greeting : config.phrases.notUnderstood, replies: [{ title: t.chatbot.tryStart, payload: 'GET_STARTED' }] },
      ],
    }),
  };
}

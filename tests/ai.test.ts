// AI санал (mood map): payload-д хориотой талбар байхгүй, сервер шалгалт/fallback, 503 → чимээгүй fallback.
import type { AiDeps as ServerDeps, ModelCaller } from '../api/_lib/ai';
import {
  AI_MODEL,
  claudeCaller,
  handleAi,
  memoryRateLimiter,
  parseAiRequest,
  safeText,
  validateSuggest,
  validateWeekly,
} from '../api/_lib/ai';
import type { AiDeps } from '../src/ai/client';
import {
  buildSuggestPayload,
  buildWeeklyPayload,
  clearAiCache,
  fallbackSuggestion,
  fallbackWeekly,
  fetchSuggestion,
  fetchWeekly,
  suggestIfAllowed,
  weeklyIfAllowed,
} from '../src/ai/client';
import { AI_PREF_KEY, aiAllowed, createAiPrefStore, readAiPref, shouldAskAiConsent, writeAiPref } from '../src/ai/prefs';
import { QUIET_AFTER_CRISIS_MS, useAccount } from '../src/state/account';
import { signalCrisisIf } from '../src/state/crisisSignal';
import { getMood, ui } from '../src/content';
import { memoryStore } from '../src/db/localStorage';
import { emptyData } from '../src/db/types';
import type { DbData } from '../src/db/types';
import { exercisesForMood } from '../src/psych/exercises';

const sleepHours: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));
const MOOD = 'tugshij';
const candidates = () => exercisesForMood(MOOD).map((e) => ({ id: e.id, title: e.title }));

const NOW = new Date('2026-12-13T12:00:00');
const SECRET_NOTE = 'МИНИЙ НУУЦ ТЭМДЭГЛЭЛ';
const SECRET_JOURNAL = 'ЖУРНАЛЫН НУУЦ БИЧВЭР';

function richData(): DbData {
  const d = emptyData();
  d.moods.push(
    { id: 'm1', at: '2026-12-12T10:00:00', moodId: MOOD, sleep: '5-6', stress: 4, note: SECRET_NOTE },
    { id: 'm2', at: '2026-12-13T10:00:00', moodId: 'taivan', sleep: '7-8', stress: 2, note: SECRET_NOTE },
  );
  d.exercises.push({
    id: 'e1',
    at: '2026-12-12T10:05:00',
    moodId: MOOD,
    moodEntryId: 'm1',
    exerciseId: candidates()[0]?.id ?? 'x',
    before: 4,
    after: 2,
    helped: true,
    completedAt: '2026-12-12T10:08:00',
  });
  d.journal.push({ id: 'j1', at: '2026-12-13T21:00:00', topic: null, text: SECRET_JOURNAL });
  d.tests.push({
    id: 't1',
    at: '2026-12-11T10:00:00',
    testId: 'gad7',
    answers: [3, 3, 3, 3, 3, 3, 3],
    result: {} as DbData['tests'][number]['result'],
    risk: true,
  });
  return d;
}

const FORBIDDEN_KEYS = ['note', 'text', 'journal', 'answers', 'result', 'risk', 'tests', 'name', 'email', 'userId', 'id', 'at', 'entryId'];

function allKeys(v: unknown, acc: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => allKeys(x, acc));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      acc.push(k);
      allKeys(x, acc);
    }
  }
  return acc;
}

describe('payload builders', () => {
  it('suggest: зөвхөн whitelist талбар, тэмдэглэл/нэр/ID байхгүй', () => {
    const p = buildSuggestPayload({ moodId: MOOD, intensity: 4, sleepKey: '5-6', stress: 3, candidates: candidates() }, sleepHours);
    expect(p).not.toBeNull();
    expect(Object.keys(p ?? {}).sort()).toEqual(['candidates', 'intensity', 'moodId', 'sleepHours', 'stress']);
    for (const c of p?.candidates ?? []) expect(Object.keys(c).sort()).toEqual(['id', 'title']);
    expect(p?.sleepHours).toBe(5.5);
    // candidates[].id нь дасгалын id (хэрэглэгчийн биш), бусад хориотой түлхүүр байхгүй.
    for (const k of FORBIDDEN_KEYS.filter((x) => x !== 'id')) expect(allKeys(p)).not.toContain(k);
  });

  it('suggest: эрч байхгүй/буруу бол илгээхгүй', () => {
    expect(buildSuggestPayload({ moodId: MOOD, intensity: 0, sleepKey: null, stress: null, candidates: candidates() }, sleepHours)).toBeNull();
    expect(buildSuggestPayload({ moodId: MOOD, intensity: 3, sleepKey: null, stress: null, candidates: [] }, sleepHours)).toBeNull();
  });

  it('weekly: зөвхөн нэгтгэсэн тоо; тэмдэглэл, журнал, тест хэзээ ч орохгүй', () => {
    const p = buildWeeklyPayload(richData(), NOW, 7, sleepHours);
    const serialized = JSON.stringify(p);
    expect(serialized).not.toContain(SECRET_NOTE);
    expect(serialized).not.toContain(SECRET_JOURNAL);
    expect(serialized).not.toContain('gad7');
    expect(serialized).not.toContain('2026-12');
    for (const k of FORBIDDEN_KEYS) expect(allKeys(p)).not.toContain(k);
    expect(p.entries).toBe(2);
    expect(p.activeDays).toBe(2);
    expect(p.avgStress).toBe(3);
    expect(p.exercise).toEqual({ completed: 1, rated: 1, avgBefore: 4, avgAfter: 2, helpedYes: 1 });
  });

  it('клиентийн payload серверийн хатуу шалгалтыг давна', () => {
    const s = buildSuggestPayload({ moodId: MOOD, intensity: 2, sleepKey: null, stress: null, candidates: candidates() }, sleepHours);
    expect(parseAiRequest({ kind: 'suggest', payload: s })).not.toBeNull();
    expect(parseAiRequest({ kind: 'weekly', payload: buildWeeklyPayload(richData(), NOW, 30, sleepHours) })).not.toBeNull();
  });
});

describe('server: parse', () => {
  const base = () => buildSuggestPayload({ moodId: MOOD, intensity: 3, sleepKey: null, stress: null, candidates: candidates() }, sleepHours);

  it('илүү талбар (тэмдэглэл г.м.) ирвэл татгалзана', () => {
    expect(parseAiRequest({ kind: 'suggest', payload: { ...base(), note: 'x' } })).toBeNull();
    expect(parseAiRequest({ kind: 'suggest', payload: base(), userId: 'u' })).toBeNull();
    const w = buildWeeklyPayload(richData(), NOW, 7, sleepHours);
    expect(parseAiRequest({ kind: 'weekly', payload: { ...w, journal: ['x'] } })).toBeNull();
  });

  it('сангаас гадуурх эсвэл өөр мэдрэмжийн дасгалыг нэр дэвшигч болгохгүй', () => {
    const p = base();
    expect(parseAiRequest({ kind: 'suggest', payload: { ...p, candidates: [{ id: 'made-up', title: 'x' }] } })).toBeNull();
    const other = getMood('bayartai')?.exercises.find((id) => !getMood(MOOD)?.exercises.includes(id));
    expect(other).toBeDefined();
    expect(parseAiRequest({ kind: 'suggest', payload: { ...p, candidates: [{ id: other, title: 'x' }] } })).toBeNull();
    expect(parseAiRequest({ kind: 'nope', payload: p })).toBeNull();
  });
});

describe('server: гаралтын шалгалт', () => {
  const ids = ['a', 'b', 'c'];
  const reason = 'Хүсвэл энэ богино амьсгалын дасгалыг оролдоод үзэж болно.';

  it('ids ⊂ candidates, 1–2 ширхэг', () => {
    expect(validateSuggest({ ids: ['a'], reason }, ids)).toEqual({ ids: ['a'], reason });
    expect(validateSuggest({ ids: ['a', 'z'], reason }, ids)).toBeNull();
    expect(validateSuggest({ ids: [], reason }, ids)).toBeNull();
    expect(validateSuggest({ ids: ['a', 'b', 'c'], reason }, ids)).toBeNull();
    expect(validateSuggest({ ids: ['a', 'a'], reason }, ids)).toBeNull();
    expect(validateSuggest(null, ids)).toBeNull();
  });

  it('онош, дарамт, холбоос, утас, латин текстийг хаяна', () => {
    expect(safeText('Чамд гутрал байх магадлалтай.', 200)).toBeNull();
    expect(safeText('Чи үүнийг ёстой хий.', 200)).toBeNull();
    expect(safeText('Энд хандаарай http://x.mn', 200)).toBeNull();
    expect(safeText('Энэ дугаар руу залга 18002000.', 200)).toBeNull();
    expect(safeText('You should try breathing.', 200)).toBeNull();
    expect(safeText(reason, 200)).toBe(reason);
  });

  it('weekly: 2–3 өгүүлбэр, урт хэтэрвэл хаяна', () => {
    expect(validateWeekly({ text: 'Энэ долоо хоногт түгшүүртэй мэдрэмж хэд хэдэн удаа гарчээ. Дасгалын дараа эрч бага зэрэг суларсан байна.' })).not.toBeNull();
    expect(validateWeekly({ text: 'Энэ '.repeat(200) })).toBeNull();
    // 7.5 гэх тоо өгүүлбэр хуваахгүй: 3 өгүүлбэр хэвээр.
    expect(
      validateWeekly({ text: 'Дундаж нойр 7.5 цаг байжээ. Стресс 2.5 орчим байв. Дасгалын дараа эрч суларсан.' }),
    ).not.toBeNull();
    expect(validateWeekly({})).toBeNull();
  });
});

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://amar.vercel.app/api/ai', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '1.2.3.4', origin: 'https://amar.vercel.app', ...headers },
    body: JSON.stringify(body),
  });
}

function deps(callModel: ModelCaller | null, limit = 100): ServerDeps {
  return { callModel, limiter: memoryRateLimiter(limit, 60_000), now: () => 0, timeoutMs: 1000 };
}

describe('server: handleAi', () => {
  const suggestBody = () => ({
    kind: 'suggest',
    payload: buildSuggestPayload({ moodId: MOOD, intensity: 4, sleepKey: '<5', stress: 5, candidates: candidates() }, sleepHours),
  });

  it('ANTHROPIC_API_KEY байхгүй бол 503', async () => {
    const res = await handleAi(req(suggestBody()), deps(null));
    expect(res.status).toBe(503);
  });

  it('хүчинтэй хариу → ids + reason', async () => {
    const first = candidates()[1]?.id ?? '';
    const res = await handleAi(req(suggestBody()), deps(async () => ({ ids: [first], reason: 'Хүсвэл үүнийг оролдоод үзэж болно.' })));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, kind: 'suggest', ids: [first], reason: 'Хүсвэл үүнийг оролдоод үзэж болно.' });
  });

  it('сангаас гадуурх ID, crisis маягийн текст, null → fallback', async () => {
    for (const out of [
      { ids: ['made-up'], reason: 'Хүсвэл үүнийг оролдоод үзэж болно.' },
      { ids: [candidates()[0]?.id], reason: 'Амиа хорлох тухай бодол байвал...' },
      null,
    ]) {
      const res = await handleAi(req(suggestBody()), deps(async () => out));
      expect(await res.json()).toEqual({ ok: false, error: 'fallback' });
    }
  });

  it('загварт зөвхөн шаардлагатай мэдээлэл очно (тэмдэглэл, ID байхгүй)', async () => {
    let seen = '';
    await handleAi(
      req({ kind: 'weekly', payload: buildWeeklyPayload(richData(), NOW, 7, sleepHours) }),
      deps(async (call) => {
        seen = call.system + call.user;
        return { text: 'Энэ долоо хоногт хоёр өдөр тэмдэглэжээ. Дасгалын дараа эрч суларсан байна.' };
      }),
    );
    expect(seen).not.toContain(SECRET_NOTE);
    expect(seen).not.toContain(SECRET_JOURNAL);
    expect(seen).toContain('Тайван');
  });

  it('өөр origin, буруу метод, илүү талбар, хязгаар', async () => {
    const ok = deps(async () => null);
    expect((await handleAi(req(suggestBody(), { origin: 'https://evil.example' }), ok)).status).toBe(403);
    expect((await handleAi(new Request('https://amar.vercel.app/api/ai', { method: 'GET' }), ok)).status).toBe(400);
    // Origin-гүй (curl, скрипт) → 403
    const noOrigin = new Request('https://amar.vercel.app/api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(suggestBody()),
    });
    expect((await handleAi(noOrigin, ok)).status).toBe(403);
    expect((await handleAi(req({ ...suggestBody(), note: 'x' }), ok)).status).toBe(400);
    const limited = deps(async () => null, 1);
    expect((await handleAi(req(suggestBody()), limited)).status).toBe(200);
    expect((await handleAi(req(suggestBody()), limited)).status).toBe(429);
  });

  it('claudeCaller: түлхүүрийг header-т л тавина, refusal/алдаа → null', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const ok = claudeCaller('sk-test', async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"text":"Сайн"}' }] }));
    });
    expect(await ok({ system: 's', user: 'u', schema: {}, maxTokens: 10 }, 1000)).toEqual({ text: 'Сайн' });
    const sent = JSON.parse(String(calls[0]?.init.body)) as Record<string, unknown>;
    expect(sent.model).toBe(AI_MODEL);
    expect(String(calls[0]?.init.body)).not.toContain('sk-test');
    const refusal = claudeCaller('k', async () => new Response(JSON.stringify({ stop_reason: 'refusal', content: [] })));
    expect(await refusal({ system: 's', user: 'u', schema: {}, maxTokens: 10 }, 1000)).toBeNull();
    const err = claudeCaller('k', async () => new Response('{}', { status: 500 }));
    expect(await err({ system: 's', user: 'u', schema: {}, maxTokens: 10 }, 1000)).toBeNull();
    const thrown = claudeCaller('k', async () => {
      throw new Error('net');
    });
    expect(await thrown({ system: 's', user: 'u', schema: {}, maxTokens: 10 }, 1000)).toBeNull();
  });
});

describe('client: fetch + fallback', () => {
  const payload = () => buildSuggestPayload({ moodId: MOOD, intensity: 3, sleepKey: null, stress: null, candidates: candidates() }, sleepHours)!;
  const clientDeps = (res: () => Promise<Response>): AiDeps => ({ fetch: res, baseUrl: '', timeoutMs: 1000 });

  beforeEach(() => clearAiCache());

  it('503 → null (чимээгүй), дүрмийн сонголт хэвээр', async () => {
    const r = await fetchSuggestion(payload(), clientDeps(async () => new Response('{"ok":false,"error":"notConfigured"}', { status: 503 })));
    expect(r).toBeNull();
    expect(fallbackSuggestion(payload().candidates.map((c) => c.id))).toEqual([payload().candidates[0]?.id]);
    const w = await fetchWeekly(buildWeeklyPayload(richData(), NOW, 7, sleepHours), clientDeps(async () => new Response('', { status: 503 })));
    expect(w).toBeNull();
  });

  it('сүлжээний алдаа, буруу ID → null', async () => {
    expect(await fetchSuggestion(payload(), clientDeps(async () => Promise.reject(new Error('offline'))))).toBeNull();
    const bad = new Response(JSON.stringify({ ok: true, kind: 'suggest', ids: ['made-up'], reason: 'Хүсвэл.' }));
    expect(await fetchSuggestion(payload(), clientDeps(async () => bad))).toBeNull();
  });

  it('хүчинтэй хариу → санал', async () => {
    const id = payload().candidates[0]?.id ?? '';
    const good = new Response(JSON.stringify({ ok: true, kind: 'suggest', ids: [id], reason: 'Хүсвэл үүнийг оролдоод үз.' }));
    expect(await fetchSuggestion(payload(), clientDeps(async () => good))).toEqual({ ids: [id], reason: 'Хүсвэл үүнийг оролдоод үз.' });
  });

  it('weekly fallback өгүүлбэр', () => {
    expect(fallbackWeekly(buildWeeklyPayload(emptyData(), NOW, 7, sleepHours), ui.ai)).toBe(ui.ai.weeklyFallbackEmpty);
    expect(fallbackWeekly(buildWeeklyPayload(richData(), NOW, 7, sleepHours), ui.ai)).toContain('2');
    // Мэдрэмж 0, гэхдээ тэмдэглэл бичсэн өдөр бий → "0 удаа" гэж бичихгүй.
    const onlyJournal = emptyData();
    onlyJournal.journal.push({ id: 'j', at: '2026-12-13T10:00:00', topic: null, text: 'x' });
    const txt = fallbackWeekly(buildWeeklyPayload(onlyJournal, NOW, 7, sleepHours), ui.ai);
    expect(txt).toBe(ui.ai.weeklyFallbackNoMood.replace('{days}', '1'));
  });
});

describe('AI тохиргоо: зөвшөөрөл (утсан дээр)', () => {
  it('өгөгдмөл unset: зөвшөөрөх хүртэл AI хориотой, зөвшөөрлийн карт харагдана', () => {
    const kv = memoryStore();
    expect(readAiPref(kv)).toBe('unset');
    expect(aiAllowed('unset', null, 0)).toBe(false);
    expect(shouldAskAiConsent('unset', null, 0)).toBe(true);
    expect(aiAllowed('off', null, 0)).toBe(false);
    expect(shouldAskAiConsent('off', null, 0)).toBe(false);
    expect(aiAllowed('on', null, 0)).toBe(true);
    expect(shouldAskAiConsent('on', null, 0)).toBe(false);
  });

  it('хадгална, танихгүй утгыг unset гэж үзнэ, reset → unset', () => {
    const kv = memoryStore();
    writeAiPref('on', kv);
    expect(kv.getItem(AI_PREF_KEY)).toBe('on');
    expect(readAiPref(kv)).toBe('on');
    writeAiPref('off', kv);
    expect(readAiPref(kv)).toBe('off');
    kv.setItem(AI_PREF_KEY, 'yes');
    expect(readAiPref(kv)).toBe('unset');
    const store = createAiPrefStore(kv);
    store.getState().setPref('on');
    expect(readAiPref(kv)).toBe('on');
    store.getState().reset();
    expect(store.getState().pref).toBe('unset');
    expect(kv.getItem(AI_PREF_KEY)).toBeNull();
  });

  it('зөвшөөрөөгүй бол сүлжээ дуудагдахгүй (дэлгэцийн дүрэм: aiAllowed false → fetch хийхгүй)', async () => {
    const fetchSpy = jest.fn(async () => new Response('{}'));
    const deps = { fetch: fetchSpy, baseUrl: '', timeoutMs: 100 };
    const p = buildSuggestPayload({ moodId: MOOD, intensity: 3, sleepKey: null, stress: null, candidates: candidates() }, sleepHours)!;
    const w = buildWeeklyPayload(richData(), NOW, 7, sleepHours);
    const crisisAt = 5_000;
    // unset (зөвшөөрөөгүй), off, crisis-ийн дараах нам гүм: аль нь ч сүлжээнд хүрэхгүй.
    for (const allowed of [
      aiAllowed(readAiPref(memoryStore()), null, 0),
      aiAllowed('off', null, 0),
      aiAllowed('on', crisisAt, crisisAt + 1),
    ]) {
      expect(await suggestIfAllowed(allowed, p, deps)).toBeNull();
      expect(await weeklyIfAllowed(allowed, w, deps)).toBeNull();
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    // Зөвшөөрсний дараа л дуудна.
    await suggestIfAllowed(aiAllowed('on', null, 0), p, deps);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe('crisis-ийн дараа AI нам гүм', () => {
  const crisisAt = 1_000_000;

  it('QUIET_AFTER_CRISIS_MS дотор AI унтарна, зөвшөөрлийн карт ч гарахгүй', () => {
    expect(aiAllowed('on', crisisAt, crisisAt)).toBe(false);
    expect(aiAllowed('on', crisisAt, crisisAt + QUIET_AFTER_CRISIS_MS - 1)).toBe(false);
    expect(shouldAskAiConsent('unset', crisisAt, crisisAt + 1000)).toBe(false);
  });

  it('хугацаа өнгөрсний дараа дахин асна', () => {
    expect(aiAllowed('on', crisisAt, crisisAt + QUIET_AFTER_CRISIS_MS)).toBe(true);
    expect(shouldAskAiConsent('unset', crisisAt, crisisAt + QUIET_AFTER_CRISIS_MS)).toBe(true);
  });
});

describe('гаралтын шүүлтүүр: халшрал, хэт магтаал', () => {
  it('хаяна', () => {
    expect(safeText('Чамд халшрал байна.', 200)).toBeNull();
    expect(safeText('Чи гайхалтай байна!', 200)).toBeNull();
    expect(safeText('Төгс долоо хоног байлаа.', 200)).toBeNull();
    expect(safeText('Супер сайн байна.', 200)).toBeNull();
  });
});

describe('тестийн эрсдэлтэй хариулт → markCrisis', () => {
  it('эрсдэлтэй бол markCrisis дуудаж, AI нам гүм болно; эрсдэлгүй бол дуудахгүй', () => {
    const mark = jest.fn();
    expect(signalCrisisIf(false, mark)).toBe(false);
    expect(mark).not.toHaveBeenCalled();
    expect(signalCrisisIf(true, mark)).toBe(true);
    expect(mark).toHaveBeenCalledTimes(1);
  });

  it('жинхэнэ store: crisisAt тавигдаж aiAllowed false болно', () => {
    useAccount.setState({ crisisAt: null });
    signalCrisisIf(true);
    const at = useAccount.getState().crisisAt;
    expect(at).not.toBeNull();
    expect(aiAllowed('on', at, Date.now())).toBe(false);
    useAccount.setState({ crisisAt: null });
  });
});

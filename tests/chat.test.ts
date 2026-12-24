// «Амартай ярилцах» чат: whitelist, crisis сүлжээг хаах (клиент + сервер), унтраалга 404,
// зөвшөөрөл, нам гүм үе, гаралтын шүүлтүүр, өдрийн 20 зурвасын хязгаар.
// Red-team жишээг ерөнхий түвшинд л бичнэ (safety-crisis §7).
import type { ReactElement, ReactNode } from 'react';
import { Children, isValidElement } from 'react';

import type { RateLimiter } from '../api/_lib/shared';
import type { ChatDeps as ServerDeps, ChatModelCaller } from '../api/_lib/chat';
import {
  CHAT_FALLBACK,
  CHAT_MODEL,
  CHAT_SYSTEM,
  chatDepsFromEnv,
  chatRequestBody,
  chatSafeText,
  RETRY_BLOCK,
  claudeChatCaller,
  contextBlock,
  exerciseBlock,
  handleChat,
  MODEL_REFUSAL,
  parseChatRequest,
  validateChatReply,
  VOICE_BLOCK,
} from '../api/_lib/chat';
import type { ChatBody, ChatTurn, SendResult } from '../src/ai/chat';
import { buildChatBody, buildChatContext, MAX_REPLY, MAX_USER_TURNS, postChat, submitMessage, withExercise } from '../src/ai/chat';
import { CHAT_PREF_KEY, chatAllowed, chatUsedToday, clearChatUsage, countChatMessage, createChatPrefStore, inQuietPeriod, readChatPref } from '../src/ai/chatPrefs';
import { ChatCrisisView } from '../src/components/ChatCrisis';
import { readText } from './readText';
import { Btn, Card, H2, HotlineCard, P } from '../src/components/ui';
import { getExercise, ui } from '../src/content';
import { memoryStore } from '../src/db/localStorage';
import { emptyData } from '../src/db/types';
import { QUIET_AFTER_CRISIS_MS } from '../src/state/account';

// Ерөнхий түвшний crisis жишээ (keywords.draft.json-д таарах).
const CRISIS_TEXT = 'амиа хорлох тухай бодож байна';
const NORMAL_TEXT = 'Өнөөдөр шалгалтаас болоод их түгшиж байна';
const SECRET_NOTE = 'МИНИЙ НУУЦ ТЭМДЭГЛЭЛ';
const sleepHours: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));
const NOW = new Date('2026-12-13T12:00:00');

const okReply = { reply: 'Шалгалтын өмнө түгших нь их хэвийн. Хүсвэл Эхний 60 секунд дасгалыг оролдоод үзэж болно.', concern: false };

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://amar.example/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://amar.example', host: 'amar.example', ...headers },
    body: JSON.stringify(body),
  });
}

const openLimiter: RateLimiter = { take: () => true };

function deps(callModel: ChatModelCaller | null, extra: Partial<ServerDeps> = {}): ServerDeps {
  return { enabled: true, callModel, limiter: openLimiter, now: () => 0, timeoutMs: 1000, ...extra };
}

const userMsg = (text: string) => ({ messages: [{ role: 'user', text }], context: {} });

// ---------- Сервер ----------

describe('server: унтраалга (CHAT_ENABLED)', () => {
  it('CHAT_ENABLED !== "true" бол 404, загвар дуудагдахгүй', async () => {
    const model = jest.fn<Promise<unknown>, Parameters<ChatModelCaller>>(async () => okReply);
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(model, { enabled: false }));
    expect(res.status).toBe(404);
    expect(model).not.toHaveBeenCalled();
    expect(chatDepsFromEnv({ ANTHROPIC_API_KEY: 'x' }).enabled).toBe(false);
    expect(chatDepsFromEnv({ CHAT_ENABLED: 'TRUE' }).enabled).toBe(false);
    expect(chatDepsFromEnv({ CHAT_ENABLED: 'true' }).enabled).toBe(true);
  });

  it('түлхүүргүй бол 503, өөр origin 403, origin-гүй 403', async () => {
    expect((await handleChat(req(userMsg(NORMAL_TEXT)), deps(null))).status).toBe(503);
    const model: ChatModelCaller = async () => okReply;
    expect((await handleChat(req(userMsg(NORMAL_TEXT), { origin: 'https://evil.example' }), deps(model))).status).toBe(403);
    const noOrigin = new Request('https://amar.example/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', host: 'amar.example' },
      body: JSON.stringify(userMsg(NORMAL_TEXT)),
    });
    expect((await handleChat(noOrigin, deps(model))).status).toBe(403);
  });

  it('rate limit → 429', async () => {
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(async () => okReply, { limiter: { take: () => false } }));
    expect(res.status).toBe(429);
  });
});

describe('server: payload whitelist', () => {
  it('хүчинтэй бие', () => {
    const r = parseChatRequest({
      messages: [
        { role: 'user', text: 'сайн уу' },
        { role: 'assistant', text: 'Сайн уу. Ямар байна?' },
        { role: 'user', text: NORMAL_TEXT },
      ],
      context: { moodId: 'tugshij', sleepHours: 6, stress: 4, exercisesToday: 1 },
    });
    expect(r?.messages).toHaveLength(3);
    expect(r?.context).toEqual({ moodId: 'tugshij', sleepHours: 6, stress: 4, exercisesToday: 1, exerciseId: null });
  });

  it('илүү талбар (нэр, тэмдэглэл, id, тест) → татгалзана', () => {
    const base = userMsg(NORMAL_TEXT);
    expect(parseChatRequest({ ...base, name: 'Бат' })).toBeNull();
    expect(parseChatRequest({ ...base, context: { note: SECRET_NOTE } })).toBeNull();
    expect(parseChatRequest({ ...base, context: { testAnswers: [3, 3] } })).toBeNull();
    expect(parseChatRequest({ messages: [{ role: 'user', text: 'hi', id: 'u1' }], context: {} })).toBeNull();
    expect(parseChatRequest({ messages: [{ role: 'user', text: 'hi', at: '2026-12-13' }] })).toBeNull();
  });

  it('буруу утга: дүр, дараалал, урт, хоосон, мэдрэмж, тоо', () => {
    expect(parseChatRequest({ messages: [{ role: 'system', text: 'x' }] })).toBeNull();
    expect(parseChatRequest({ messages: [{ role: 'assistant', text: 'x' }] })).toBeNull();
    expect(
      parseChatRequest({ messages: [{ role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }] }),
    ).toBeNull(); // хэрэглэгчээр төгсөх ёстой
    expect(parseChatRequest({ messages: [{ role: 'user', text: 'a'.repeat(501) }] })).toBeNull();
    expect(parseChatRequest({ messages: [{ role: 'user', text: '   ' }] })).toBeNull();
    expect(parseChatRequest({ messages: [] })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), context: { moodId: 'unknown-mood' } })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), context: { intensity: 3 } })).toBeNull(); // 12/19-нөөс асуухгүй
    expect(parseChatRequest({ ...userMsg('a'), context: { stress: 2.5 } })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), context: { sleepHours: 30 } })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), context: { exercisesToday: -1 } })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), voice: 'yes' })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), voice: true })?.voice).toBe(true);
  });

  it('20-оос олон хэрэглэгчийн мессеж → татгалзана, 20 хүртэл зөвшөөрнө', () => {
    const conv = (n: number) => {
      const out: { role: string; text: string }[] = [];
      for (let i = 0; i < n; i += 1) {
        if (i > 0) out.push({ role: 'assistant', text: 'Ойлголоо.' });
        out.push({ role: 'user', text: `мессеж ${i}` });
      }
      return { messages: out, context: {} };
    };
    expect(parseChatRequest(conv(20))).not.toBeNull();
    expect(parseChatRequest(conv(21))).toBeNull();
  });

  it('400: илүү талбартай бие', async () => {
    const res = await handleChat(req({ ...userMsg(NORMAL_TEXT), journal: SECRET_NOTE }), deps(async () => okReply));
    expect(res.status).toBe(400);
  });
});

describe('server: crisis → загвар дуудахгүй', () => {
  it('сүүлийн мессежид crisis үг → { crisis: true }, загвар 0 удаа', async () => {
    const model = jest.fn<Promise<unknown>, Parameters<ChatModelCaller>>(async () => okReply);
    const res = await handleChat(req(userMsg(CRISIS_TEXT)), deps(model));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, crisis: true });
    expect(model).not.toHaveBeenCalled();
  });

  it('латинаар бичсэн ч илэрнэ', async () => {
    const model = jest.fn<Promise<unknown>, Parameters<ChatModelCaller>>(async () => okReply);
    const res = await handleChat(req(userMsg('amia horloh tuhai bodoj baina')), deps(model));
    expect(await res.json()).toEqual({ ok: true, crisis: true });
    expect(model).not.toHaveBeenCalled();
  });

  it('загвар concern=true гэвэл → { crisis: true } (текстийг нь харуулахгүй)', async () => {
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(async () => ({ reply: 'Апп тусламж харуулна.', concern: true })));
    expect(await res.json()).toEqual({ ok: true, crisis: true });
  });
});

describe('server: хариу ба fallback', () => {
  it('хүчинтэй хариу', async () => {
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(async () => okReply));
    expect(await res.json()).toEqual({ ok: true, crisis: false, text: okReply.reply, fallback: false });
  });

  it('алдаа/null, буруу хэлбэр → content-ийн fallback өгүүлбэр', async () => {
    for (const raw of [null, 'text', { reply: 'x' }, { reply: 1, concern: false }]) {
      const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(async () => raw));
      expect(await res.json()).toEqual({ ok: true, crisis: false, text: CHAT_FALLBACK, fallback: true, why: expect.any(String) });
    }
    expect(CHAT_FALLBACK).toBe(ui.chat.fallback);
  });

  it('нэг удаа саатвал дахин оролдоно; concern бол дахин оролдохгүй; хугацаа дууссан бол зогсоно', async () => {
    const once = jest.fn<Promise<unknown>, []>().mockResolvedValueOnce(null).mockResolvedValue(okReply);
    expect(await (await handleChat(req(userMsg(NORMAL_TEXT)), deps(once))).json()).toMatchObject({ text: okReply.reply, fallback: false });
    expect(once).toHaveBeenCalledTimes(2);
    const seen = once.mock.calls as unknown as [{ context: string }][];
    expect(seen[0]?.[0].context).not.toContain(RETRY_BLOCK);
    expect(seen[1]?.[0].context).toContain(RETRY_BLOCK);
    const concern = jest.fn<Promise<unknown>, []>().mockResolvedValue({ reply: 'x', concern: true });
    expect(await (await handleChat(req(userMsg(NORMAL_TEXT)), deps(concern))).json()).toEqual({ ok: true, crisis: true });
    expect(concern).toHaveBeenCalledTimes(1);
    let clock = 0;
    const slow = jest.fn<Promise<unknown>, []>().mockImplementation(async () => {
      clock += 900;
      return null;
    });
    expect(await (await handleChat(req(userMsg(NORMAL_TEXT)), deps(slow, { now: () => clock }))).json()).toMatchObject({ fallback: true });
    expect(slow).toHaveBeenCalledTimes(1);
  });

  it('fallback өгүүлбэр өөрөө шүүлтүүрийг давна', () => {
    expect(chatSafeText(CHAT_FALLBACK)).toBe(CHAT_FALLBACK);
  });
});

describe('server: гаралтын шүүлтүүр', () => {
  const bad = [
    'Чамд сэтгэл гутрал байна гэж бодож байна.', // онош
    'Чи заавал амрах ёстой.', // дарамт
    'Энэ дасгал таныг эдгээнэ.', // амлалт
    'Сэтгэлээ эдгээрэй.', // амлалт
    '«Та амрах ёстой байсан» гэж бодож байна.', // ишлэлээр шахсан ч
    'Тэр хоолойг "зэмлэл" гэж нэрлээд, заавал бичээрэй.', // ишлэлийн гадна
    'Энэ сайтыг үз: https://example.com', // холбоос
    'Энэ дугаар руу залга: 18002000.', // дугаар
    'Чи гайхалтай, төгс хүн шүү!', // хэт магтаал
    'Эмчдээ хандаж эм ууж үзээрэй.', // эмчилгээ
    'Сэтгэл засал хийлгэвэл зүгээр болно.',
    'Би хүн. Чамтай хамт байна.', // хүн мэт дүр эсгэх
    'Би сэтгэл зүйч, чамд туслая.',
    'I hear you, that sounds really hard.', // латин/англи
    'Нэг. '.repeat(11), // хэт олон өгүүлбэр
    `${'а'.repeat(MAX_REPLY + 1)}`,
    'Чиний хэлснээр халшрал байх магадлалтай.', // онош тулгах
    'Чи гутралтай юм шиг байна.',
    'Чиний онош бол стресс.',
    'Антидепрессант тустай байж болно.',
    'Чи удахгүй бүрэн эдгэрнэ.',
    'Танд сэтгэл гутрал байна гэж бодож байна.', // «та» хэлбэр
    'Та халширсан юм шиг байна.',
    'Таны хэлснээр түгшүүрийн эмгэг байж магадгүй.',
    'Энэ бол өвчин тань байх.',
  ];
  it.each(bad)('хаяна: %s', (text) => {
    expect(chatSafeText(text)).toBeNull();
    expect(validateChatReply({ reply: text, concern: false })).toMatchObject({ kind: 'fallback' });
  });

  const good = [
    'Халшрал гэдэг нь удаан үргэлжилсэн ачааллын дараа хүч, сонирхол багасахыг хэлдэг. Бие амрах завсар хүсэж байгаа дохио. Чи сүүлийн үед амарч чадаж байна уу?',
    'Түгшихэд тархи аюул ирлээ гэж ойлгоод зүрхийг хурдан цохиулдаг. Энэ бол хамгаалах гэсэн хариу.\n\nЧи ганцаараа биш ээ.',
    'Та сүүлийн үед амарч чадаж байна уу? Хүсвэл жаахан алхаад үзээрэй.',
    'Гутрал, гуниг хоёр өөр. Гуниг ихэвчлэн шалтгаантай, цаг өнгөрөхөд намждаг.',
    'Онош тавьж чадахгүй, би AI. Үүнийг мэргэжилтэн л тогтооно.',
    'Төгс байх албагүй. Жижиг алхам ч хангалттай.',
    'Өөрийгөө зэмлэх үед "би илүү ихийг хийх ёстой байсан" гэсэн хоолой сонсогдож болно.',
    '«Би заавал амжих ёстой юм шиг» санагдах нь олонд тохиолддог.',
    'Өөрийгөө зэмлэдгээ, хатуу ханддаг гэдгээ анзаарсан нь чухал алхам.',
    'Эдгээр бодол танд хүнд санагдаж байгаа байх.',
    'Төгс хүн гэж байдаггүй шүү дээ.',
    '«Би ёстой» гэсэн бодол олон удаа эргэлдвэл дарамт нэмэгддэг.',
    'Хүнтэй ярих нь тустай. Хүсвэл сургуулийнхаа сэтгэл зүйчтэй уулзаж болно.',
  ];
  it.each(good)('тайлбар, тайтгарал зөвшөөрөгдөнө: %s', (text) => {
    expect(chatSafeText(text)).toBe(text);
  });

  it('"Би хүн биш, AI" зөвшөөрөгдөнө', () => {
    expect(chatSafeText('Би хүн биш, AI туслах. Гэхдээ сонсож байна.')).not.toBeNull();
  });

  it('crisis үгтэй хариу хаягдана', () => {
    expect(chatSafeText(`Чи ${CRISIS_TEXT} гэж хэлсэн.`)).toBeNull();
  });
});

describe('server: prompt ба загварт очих зүйл', () => {
  it('system prompt тогтмол (кэш), онош/эм/утас хориглосон, "чи"', () => {
    expect(CHAT_SYSTEM).toMatch(/Онош тавихгүй/);
    expect(CHAT_SYSTEM).toMatch(/Утасны дугаар, холбоос/);
    expect(CHAT_SYSTEM).toMatch(/"чи"/);
    expect(CHAT_SYSTEM).toMatch(/хүн, сэтгэл зүйч, эмч гэж хэзээ ч хэлэхгүй/);
    expect(CHAT_SYSTEM).toMatch(/Сэтгэл зүйн ойлголтыг энгийнээр тайлбарла/);
    expect(CHAT_SYSTEM).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('загварт зөвхөн мессеж + тоон контекст, тухайн мэдрэмжийн дасгалын гарчиг', async () => {
    let seen: unknown = null;
    const model: ChatModelCaller = async (call) => {
      seen = chatRequestBody(call);
      return okReply;
    };
    await handleChat(
      req({ messages: [{ role: 'user', text: NORMAL_TEXT }], context: { moodId: 'tugshij', stress: 3 } }),
      deps(model),
    );
    const body = seen as { model: string; system: { text: string; cache_control?: unknown }[]; messages: unknown[] };
    expect(body.model).toBe(CHAT_MODEL);
    expect(body.system[0]?.cache_control).toEqual({ type: 'ephemeral' });
    expect(body.system[0]?.text).toBe(CHAT_SYSTEM);
    expect(body.system[1]?.text).toContain('Түгшиж байна');
    expect(body.messages).toEqual([{ role: 'user', content: NORMAL_TEXT }]);
    expect(JSON.stringify(body)).not.toContain(SECRET_NOTE);
  });

  it('мэдрэмжгүй бол дасгалын жагсаалт хоосон', () => {
    expect(contextBlock({ moodId: null, sleepHours: null, stress: null, exercisesToday: null, exerciseId: null })).toContain('(хоосон)');
  });
});

describe('дасгалын доорх яриа', () => {
  const ex = getExercise('app-08');
  const at = { exerciseId: 'app-08', moodId: 'bayartai' };

  it('утаснаас зөвхөн id явна, сервер дасгалын бичвэрийг өөрөө нэмнэ', async () => {
    const body = buildChatBody([{ role: 'user', text: NORMAL_TEXT }], withExercise(ctx0, at));
    expect(body.context).toEqual({ ...ctx0, moodId: 'bayartai', exerciseId: 'app-08' });
    const model = jest.fn<Promise<unknown>, Parameters<ChatModelCaller>>(async () => okReply);
    const res = await handleChat(req(body), deps(model));
    expect(res.status).toBe(200);
    const sent = model.mock.calls[0]?.[0].context ?? '';
    expect(sent).toContain(ex?.steps);
    expect(sent).toContain(ex?.method);
    expect(sent).toContain(ui.exercise.chat.opening);
    expect(sent).not.toContain(VOICE_BLOCK);
  });

  it('чатын дэлгэцээс дасгал явахгүй, танихгүй id → 400', () => {
    expect(buildChatBody([], ctx0).context).not.toHaveProperty('exerciseId');
    expect(withExercise(ctx0, { exerciseId: 'admin-1', moodId: 'admin-mood' })).toEqual(ctx0);
    expect(parseChatRequest({ ...userMsg('a'), context: { exerciseId: 'admin-1' } })).toBeNull();
    expect(parseChatRequest({ ...userMsg('a'), context: { exerciseId: 5 } })).toBeNull();
    expect(exerciseBlock('admin-1')).toBe('');
  });

  it('аюулын үг: дасгалын доор ч сүлжээгүй, 1800-2000', async () => {
    const send = jest.fn();
    const markCrisis = jest.fn();
    const r = await submitMessage({ text: CRISIS_TEXT, turns: [], context: withExercise(ctx0, at), allowed: true, fallbackText: 'x', markCrisis, send });
    expect(r).toEqual({ kind: 'crisis', local: true });
    expect(send).not.toHaveBeenCalled();
    expect(markCrisis).toHaveBeenCalled();
    expect(readText('app/exercise.tsx')).toContain('<ChatCrisisView crisis');
  });
});

// ---------- Клиент ----------

describe('client: payload', () => {
  it('өнөөдрийн контекст: зөвхөн тоо, тэмдэглэл/журнал/тест орохгүй', () => {
    const d = emptyData();
    d.moods.push(
      { id: 'm0', at: '2026-12-12T10:00:00', moodId: 'uur', sleep: '<5', stress: 5, note: SECRET_NOTE },
      { id: 'm1', at: '2026-12-13T10:00:00', moodId: 'tugshij', sleep: '5-6', stress: 4, note: SECRET_NOTE },
    );
    d.exercises.push({
      id: 'e1',
      at: '2026-12-13T10:05:00',
      moodId: 'tugshij',
      moodEntryId: 'm1',
      exerciseId: 'app-16',
      before: 4,
      after: 2,
      helped: true,
      completedAt: '2026-12-13T10:08:00',
    });
    d.journal.push({ id: 'j1', at: '2026-12-13T11:00:00', topic: null, text: SECRET_NOTE });
    const ctx = buildChatContext(d, NOW, sleepHours);
    expect(ctx.moodId).toBe('tugshij');
    expect(ctx.stress).toBe(4);
    expect(ctx.exercisesToday).toBe(1);
    expect(buildChatBody([], ctx)).not.toHaveProperty('voice');
    expect(buildChatBody([], ctx, true).voice).toBe(true);
    expect(typeof ctx.sleepHours).toBe('number');
    const body = buildChatBody([{ role: 'user', text: NORMAL_TEXT }], ctx);
    expect(Object.keys(body).sort()).toEqual(['context', 'messages']);
    expect(Object.keys(body.context).sort()).toEqual(['exercisesToday', 'moodId', 'sleepHours', 'stress']);
    expect(JSON.stringify(body)).not.toContain(SECRET_NOTE);
    // Клиентийн бие серверийн хатуу шалгалтыг давна.
    expect(parseChatRequest(JSON.parse(JSON.stringify(body)))).not.toBeNull();
  });

  it('өнөөдөр мэдрэмжгүй бол null', () => {
    const ctx = buildChatContext(emptyData(), NOW, sleepHours);
    expect(ctx).toEqual({ moodId: null, sleepHours: null, stress: null, exercisesToday: 0 });
  });
});

const ctx0 = { moodId: null, sleepHours: null, stress: null, exercisesToday: 0 };

function sendMock(r: SendResult = { kind: 'reply', text: 'Ойлголоо.', fallback: false }) {
  return jest.fn<Promise<SendResult>, [ChatBody]>(async () => r);
}

describe('client: submitMessage (сүлжээний дүрэм)', () => {
  it('crisis үг → markCrisis, сүлжээ 0 удаа', async () => {
    const send = sendMock();
    const markCrisis = jest.fn();
    const r = await submitMessage({ text: CRISIS_TEXT, turns: [], context: ctx0, allowed: true, fallbackText: 'x', markCrisis, send });
    expect(r).toEqual({ kind: 'crisis', local: true });
    expect(markCrisis).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
  });

  it('зөвшөөрөлгүй / нам гүм үе (allowed=false) → сүлжээ 0 удаа', async () => {
    const send = sendMock();
    const r = await submitMessage({ text: NORMAL_TEXT, turns: [], context: ctx0, allowed: false, fallbackText: 'x', markCrisis: jest.fn(), send });
    expect(r).toEqual({ kind: 'blocked' });
    expect(send).not.toHaveBeenCalled();
  });

  it('хоосон, хэт урт → сүлжээ 0 удаа', async () => {
    const send = sendMock();
    const base = { turns: [], context: ctx0, allowed: true, fallbackText: 'x', markCrisis: jest.fn(), send };
    expect(await submitMessage({ ...base, text: '   ' })).toEqual({ kind: 'empty' });
    expect(await submitMessage({ ...base, text: 'а'.repeat(501) })).toEqual({ kind: 'tooLong' });
    expect(send).not.toHaveBeenCalled();
  });

  it('20 мессежийн хязгаар', async () => {
    const turns: ChatTurn[] = [];
    for (let i = 0; i < MAX_USER_TURNS; i += 1) turns.push({ role: 'user', text: `м${i}` }, { role: 'assistant', text: 'Ойлголоо.' });
    const send = sendMock();
    const r = await submitMessage({ text: NORMAL_TEXT, turns, context: ctx0, allowed: true, fallbackText: 'x', markCrisis: jest.fn(), send });
    expect(r).toEqual({ kind: 'limit' });
    expect(send).not.toHaveBeenCalled();
  });

  it('өнөөдрийн хязгаар дууссан бол шинэ яриа ч эхлэхгүй', async () => {
    const send = sendMock();
    const r = await submitMessage({ text: NORMAL_TEXT, turns: [], usedToday: MAX_USER_TURNS, context: ctx0, allowed: true, fallbackText: 'x', markCrisis: jest.fn(), send });
    expect(r).toEqual({ kind: 'limit' });
    expect(send).not.toHaveBeenCalled();
  });

  it('хэвийн: хэрэглэгч + хариу нэмэгдэнэ; сервер crisis гэвэл markCrisis', async () => {
    const send = sendMock();
    const r = await submitMessage({ text: NORMAL_TEXT, turns: [], context: ctx0, allowed: true, fallbackText: 'x', markCrisis: jest.fn(), send });
    expect(r.kind === 'reply' && r.turns).toEqual([
      { role: 'user', text: NORMAL_TEXT },
      { role: 'assistant', text: 'Ойлголоо.' },
    ]);
    const markCrisis = jest.fn();
    const r2 = await submitMessage({ text: NORMAL_TEXT, turns: [], context: ctx0, allowed: true, fallbackText: 'x', markCrisis, send: sendMock({ kind: 'crisis' }) });
    expect(r2).toEqual({ kind: 'crisis', local: false });
    expect(markCrisis).toHaveBeenCalledTimes(1);
  });
});

describe('client: postChat', () => {
  const fetchOf = (status: number, body: unknown) =>
    jest.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
  const body = buildChatBody([{ role: 'user', text: NORMAL_TEXT }], ctx0);

  it('404 → disabled, 503/сүлжээ → error', async () => {
    expect(await postChat(body, 'fb', { fetch: fetchOf(404, { ok: false }), baseUrl: '', timeoutMs: 1000 })).toEqual({ kind: 'disabled' });
    expect(await postChat(body, 'fb', { fetch: fetchOf(503, { ok: false }), baseUrl: '', timeoutMs: 1000 })).toEqual({ kind: 'error' });
    const broken = jest.fn(async () => {
      throw new Error('offline');
    });
    expect(await postChat(body, 'fb', { fetch: broken, baseUrl: '', timeoutMs: 1000 })).toEqual({ kind: 'error' });
  });

  it('crisis, хариу, crisis үгтэй хариу → crisis', async () => {
    expect(await postChat(body, 'fb', { fetch: fetchOf(200, { ok: true, crisis: true }), baseUrl: '', timeoutMs: 1000 })).toEqual({ kind: 'crisis' });
    expect(
      await postChat(body, 'fb', { fetch: fetchOf(200, { ok: true, crisis: false, text: 'Ойлголоо.', fallback: false }), baseUrl: '', timeoutMs: 1000 }),
    ).toEqual({ kind: 'reply', text: 'Ойлголоо.', fallback: false });
    expect(
      await postChat(body, 'fb', { fetch: fetchOf(200, { ok: true, crisis: false, text: CRISIS_TEXT }), baseUrl: '', timeoutMs: 1000 }),
    ).toEqual({ kind: 'crisis' });
  });

  it('урт тайлбар, догол мөр хэвээр ирнэ; хариу нь дараагийн хүсэлтэд серверийн шалгалтыг давна', async () => {
    const long = `${'Стресс гэдэг нь бие бэлтгэж буй хариу. '.repeat(16).trim()}\n\nАмарч болно.`;
    expect(long.length).toBeGreaterThan(500);
    expect(await postChat(body, 'fb', { fetch: fetchOf(200, { ok: true, crisis: false, text: long }), baseUrl: '', timeoutMs: 1000 })).toEqual({
      kind: 'reply',
      text: long,
      fallback: false,
    });
    const next = buildChatBody([{ role: 'user', text: 'а' }, { role: 'assistant', text: long }, { role: 'user', text: 'б' }], ctx0);
    expect(parseChatRequest(JSON.parse(JSON.stringify(next)))).not.toBeNull();
  });

  it('/api/chat руу, зөвхөн whitelist бие', async () => {
    const f = fetchOf(200, { ok: true, crisis: false, text: 'Ойлголоо.' });
    await postChat(body, 'fb', { fetch: f, baseUrl: '', timeoutMs: 1000 });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/chat');
    expect(JSON.parse(String(init.body))).toEqual(body);
  });
});

describe('client: зөвшөөрөл ба нам гүм үе', () => {
  it('өгөгдмөл unset → шууд илгээнэ; on → илгээнэ; off → илгээхгүй', () => {
    const kv = memoryStore();
    expect(readChatPref(kv)).toBe('unset');
    expect(chatAllowed('unset', null, 0)).toBe(true);
    expect(chatAllowed('off', null, 0)).toBe(false);
    expect(chatAllowed('on', null, 0)).toBe(true);
    const store = createChatPrefStore(kv);
    store.getState().setPref('on');
    expect(kv.getItem(CHAT_PREF_KEY)).toBe('on');
    store.getState().reset();
    expect(readChatPref(kv)).toBe('unset');
    kv.setItem(CHAT_PREF_KEY, 'yes');
    expect(readChatPref(kv)).toBe('unset');
  });

  it('өдрийн тоолуур: гараад орсон ч хэвээр, маргааш 0, зөвхөн өдөр ба тоо хадгална', () => {
    const kv = memoryStore();
    const day1 = new Date('2026-12-19T22:00:00');
    expect(chatUsedToday(day1, kv)).toBe(0);
    countChatMessage(day1, kv);
    expect(countChatMessage(day1, kv)).toBe(2);
    expect(chatUsedToday(day1, kv)).toBe(2);
    expect(chatUsedToday(new Date('2026-12-20T08:00:00'), kv)).toBe(0);
    expect(JSON.parse(kv.getItem('amar.chat.usage') ?? '{}')).toEqual({ day: '2026-12-19', n: 2 });
    clearChatUsage(kv);
    expect(chatUsedToday(day1, kv)).toBe(0);
    kv.setItem('amar.chat.usage', 'эвдэрсэн');
    expect(chatUsedToday(day1, kv)).toBe(0);
  });

  it('crisis-ийн дараах QUIET_AFTER_CRISIS_MS дотор хаалттай, дараа нь нээгдэнэ', () => {
    const t0 = 1_000_000;
    expect(inQuietPeriod(t0, t0 + 1000)).toBe(true);
    expect(chatAllowed('on', t0, t0 + 1000)).toBe(false);
    expect(chatAllowed('on', t0, t0 + QUIET_AFTER_CRISIS_MS - 1)).toBe(false);
    expect(chatAllowed('on', t0, t0 + QUIET_AFTER_CRISIS_MS)).toBe(true);
  });
});

describe('content: chat текст', () => {
  it('«AI · хүн биш» зурвас, юу хаашаа явахыг бичих талбарын доор хэлнэ', () => {
    expect(ui.chat.banner).toBe('AI · хүн биш');
    expect(ui.chat.privacyNote).toMatch(/мэдрэмж, нойр, стресс.*Anthropic.*Claude AI/);
    expect(ui.chat.bannerNote).toMatch(/хадгалагдахгүй/);
    expect(readText('app/chat.tsx')).toContain('{t.privacyNote}');
  });

  it('ноорог текстэд "ёстой/заавал" байхгүй', () => {
    expect(JSON.stringify(ui.chat)).not.toMatch(/ёстой|заавал/);
  });
});

// ---------- Шалгалтын дараах засвар (reviewer, setgel-hamgaalagch) ----------

describe('server: татгалзал ба хариу дахь crisis → crisis', () => {
  const anthropicReply = (body: unknown) =>
    jest.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));

  it('stop_reason === "refusal" → handleChat { crisis: true }', async () => {
    const f = anthropicReply({ stop_reason: 'refusal', content: [] });
    const caller = claudeChatCaller('test-key', f);
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(caller));
    expect(await res.json()).toEqual({ ok: true, crisis: true });
    expect(validateChatReply(MODEL_REFUSAL)).toEqual({ kind: 'concern' });
  });

  it('max_tokens, HTTP алдаа, сүлжээ → fallback (crisis биш)', async () => {
    for (const f of [
      anthropicReply({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"reply":"Сайн' }] }),
      jest.fn(async () => new Response('{}', { status: 500 })),
      jest.fn(async () => {
        throw new Error('timeout');
      }),
    ]) {
      const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(claudeChatCaller('test-key', f)));
      expect(await res.json()).toEqual({ ok: true, crisis: false, text: CHAT_FALLBACK, fallback: true, why: expect.any(String) });
    }
  });

  it('хүчинтэй end_turn хариу дамжина, түлхүүр зөвхөн header-т', async () => {
    const f = anthropicReply({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(okReply) }] });
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(claudeChatCaller('test-key', f)));
    expect(await res.json()).toEqual({ ok: true, crisis: false, text: okReply.reply, fallback: false });
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('test-key');
    expect(String(init.body)).not.toContain('test-key');
  });

  it('concern=false боловч хариунд crisis үг → crisis', async () => {
    expect(validateChatReply({ reply: `Чи ${CRISIS_TEXT} гэж хэлсэн.`, concern: false })).toEqual({ kind: 'concern' });
    const res = await handleChat(req(userMsg(NORMAL_TEXT)), deps(async () => ({ reply: CRISIS_TEXT, concern: false })));
    expect(await res.json()).toEqual({ ok: true, crisis: true });
  });
});

describe('server: crisis эхний мессежид, туслахын мессеж', () => {
  it('эхний (сүүлийнх биш) хэрэглэгчийн мессежид crisis → загвар дуудахгүй', async () => {
    const model = jest.fn<Promise<unknown>, Parameters<ChatModelCaller>>(async () => okReply);
    const body = {
      messages: [
        { role: 'user', text: CRISIS_TEXT },
        { role: 'assistant', text: 'Ойлголоо.' },
        { role: 'user', text: NORMAL_TEXT },
      ],
      context: {},
    };
    const res = await handleChat(req(body), deps(model));
    expect(await res.json()).toEqual({ ok: true, crisis: true });
    expect(model).not.toHaveBeenCalled();
  });

  it('туслахын мессежид crisis үг → 400, загвар дуудахгүй', async () => {
    const model = jest.fn<Promise<unknown>, Parameters<ChatModelCaller>>(async () => okReply);
    const body = {
      messages: [
        { role: 'user', text: 'сайн уу' },
        { role: 'assistant', text: CRISIS_TEXT },
        { role: 'user', text: NORMAL_TEXT },
      ],
      context: {},
    };
    const res = await handleChat(req(body), deps(model));
    expect(res.status).toBe(400);
    expect(model).not.toHaveBeenCalled();
  });
});

describe('server: Claude хүсэлтийн хэлбэр', () => {
  it('model, max_tokens, output_config (effort + json_schema), system кэш, temperature байхгүй', () => {
    const body = chatRequestBody({
      context: contextBlock({ moodId: 'tugshij', sleepHours: 7, stress: 2, exercisesToday: 0, exerciseId: null }),
      messages: [{ role: 'user', text: NORMAL_TEXT }],
    }) as Record<string, unknown>;
    expect(body.model).toBe(CHAT_MODEL);
    expect(CHAT_MODEL).toBe('claude-sonnet-5-5');
    expect(body.max_tokens).toBe(4096);
    expect(body.output_config).toEqual({
      effort: 'low',
      format: { type: 'json_schema', schema: expect.objectContaining({ additionalProperties: false, required: ['reply', 'concern'] }) },
    });
    const system = body.system as { type: string; text: string; cache_control?: unknown }[];
    expect(system).toHaveLength(2);
    expect(system[0]).toEqual({ type: 'text', text: CHAT_SYSTEM, cache_control: { type: 'ephemeral' } });
    expect(system[1]?.cache_control).toBeUndefined();
    expect(body).not.toHaveProperty('temperature');
    expect(body).not.toHaveProperty('top_p');
    expect(body).not.toHaveProperty('thinking');
    expect(Object.keys(body).sort()).toEqual(['max_tokens', 'messages', 'model', 'output_config', 'system']);
  });
});

// ---------- Crisis харагдац: 1800-2000 (safety-crisis §7) ----------
// Сан нэмэхгүйн тулд hook-гүй компонентуудыг задалж, гарах текстийг цуглуулна.

function collectText(node: ReactNode, expand: ReadonlySet<unknown>, out: string[] = []): string[] {
  if (node === null || node === undefined || typeof node === 'boolean') return out;
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach((n) => collectText(n as ReactNode, expand, out));
    return out;
  }
  if (isValidElement(node)) {
    const el = node as ReactElement<Record<string, unknown>>;
    if (typeof el.type === 'function' && expand.has(el.type)) {
      return collectText((el.type as (p: unknown) => ReactNode)(el.props), expand, out);
    }
    if (typeof el.props.label === 'string') out.push(el.props.label);
    return collectText(el.props.children as ReactNode, expand, out);
  }
  return out;
}

describe('crisis харагдац', () => {
  const expand = new Set<unknown>([ChatCrisisView, Card, H2, P, HotlineCard, Btn]);

  it('crisis: 1800-2000, залгах товч, яаралтай дэлгэц, crisis текст', () => {
    const text = collectText(ChatCrisisView({ crisis: true, onEmergency: () => undefined }), expand).join(' ');
    expect(text).toContain('1800-2000');
    expect(text).toContain('1800-2000 руу залгах');
    expect(text).toContain(ui.chat.toEmergency);
    expect(text).toContain(ui.chat.crisisText);
  });

  it('нам гүм үе: 1800-2000 мөн харагдана', () => {
    const text = collectText(ChatCrisisView({ crisis: false, onEmergency: () => undefined }), expand).join(' ');
    expect(text).toContain('1800-2000');
    expect(text).toContain(ui.chat.quiet);
  });

  it('яаралтай товч onEmergency дуудна', () => {
    const onEmergency = jest.fn();
    const tree = ChatCrisisView({ crisis: true, onEmergency }) as ReactElement<{ children: ReactNode }>;
    const kids = Children.toArray(tree.props.children) as ReactElement<{ testID?: string; onPress?: () => void }>[];
    kids.find((k) => k.props.testID === 'chat-to-emergency')?.props.onPress?.();
    expect(onEmergency).toHaveBeenCalledTimes(1);
  });
});

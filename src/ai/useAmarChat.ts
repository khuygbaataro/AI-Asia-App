// Амартай ярих нэг ярианы төлөв: чатын дэлгэц (app/chat.tsx), дасгалын доорх яриа (src/components/ExerciseChat.tsx).
// - Илгээх бүрт утсан дээр detectCrisis (submitMessage дотор). Илэрвэл сүлжээгүй, 1800-2000 харуулна.
// - Өдөрт MAX_USER_TURNS зурвас, хоёр газар нийлээд. Crisis-ийн дараах нам гүм үед хаалттай.
// - Мессеж зөвхөн санах ойд. Дэлгэцээс гарахад арилна. Хадгалахгүй, лог руу бичихгүй.
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { ui } from '../content';
import { isOffline } from '../pwa';
import { useAccount } from '../state/account';
import { useApp } from '../state/store';
import type { ChatTurn } from './chat';
import { buildChatContext, MAX_USER_TURNS, submitMessage, withExercise } from './chat';
import { chatAllowed, chatUsedToday, countChatMessage, inQuietPeriod, useChatPref } from './chatPrefs';
import type { SayResult } from './voiceChat';

const t = ui.chat;
const IS_WEB = Platform.OS === 'web';
const SLEEP_HOURS: Record<string, number> = Object.fromEntries(ui.mood.sleepOptions.map((o) => [o.k, o.h]));

export type ChatNotice = 'error' | 'offline' | 'tooLong' | 'disabled' | null;

/** at: дасгалын доор ярилцаж байвал аль дасгал, аль мэдрэмж. */
export function useAmarChat(at?: { exerciseId: string; moodId: string }) {
  const pref = useChatPref((s) => s.pref);
  const setPref = useChatPref((s) => s.setPref);
  const crisisAt = useAccount((s) => s.crisisAt);
  const markCrisis = useAccount((s) => s.markCrisis);
  const data = useApp((s) => s.data);

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [notice, setNotice] = useState<ChatNotice>(null);
  const [crisis, setCrisis] = useState(false);
  const [closed, setClosed] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  // Давхар илгээхээс сэргийлэх түгжээ, дэлгэцээс гарсны дараа ирсэн хариуг хаях үеийн дугаар.
  const sendingRef = useRef(false);
  const generationRef = useRef(0);
  // Дуугаар ярихад дараагийн зурвас дэлгэц шинэчлэгдэхээс өмнө явж болно.
  const turnsRef = useRef<ChatTurn[]>([]);

  // Дэлгэцээс гарахад (blur) яриаг бүрэн арилгана.
  useFocusEffect(
    useCallback(
      () => () => {
        generationRef.current += 1;
        sendingRef.current = false;
        turnsRef.current = [];
        setTurns([]);
        setDraft('');
        setNotice(null);
        setPending(false);
        setSending(null);
        setVoiceOpen(false);
      },
      [],
    ),
  );

  // Дэлгэц нээгдсэн цаг: crisisAt үүнээс хойш тавигдвал нам гүм үе гэж тооцогдоно.
  const [now] = useState(() => Date.now());
  const quiet = inQuietPeriod(crisisAt, now);
  const allowed = IS_WEB && chatAllowed(pref, crisisAt, now) && !closed;
  const [used, setUsed] = useState(() => chatUsedToday(new Date()));
  const atLimit = used >= MAX_USER_TURNS;

  /** Бичсэн, ярьсан хоёр ижил замаар: утсан дээрх аюулын шалгалт, өдрийн хязгаар бүгд submitMessage дотор. */
  const send = async (text: string, voice = false): Promise<SayResult> => {
    if (sendingRef.current) return { kind: 'error' };
    sendingRef.current = true;
    const gen = generationRef.current;
    setNotice(null);
    setPending(true);
    // Хариу хүлээх зуур хэрэглэгчийн мессежийг шууд харуулна (оролтыг цэвэрлэнэ).
    setSending(text.trim());
    setDraft('');
    const res = await submitMessage({
      text,
      turns: turnsRef.current,
      context: at ? withExercise(buildChatContext(data, new Date(), SLEEP_HOURS), at) : buildChatContext(data, new Date(), SLEEP_HOURS),
      usedToday: chatUsedToday(new Date()),
      allowed,
      fallbackText: t.fallback,
      voice,
      // markCrisis дэлгэцээс гарсан ч ажиллана (нам гүм үе хадгалагдана).
      markCrisis,
    });
    // Хариу ирсэн зурвасыг л тоолно (алдаа гарвал хязгаараас хасагдахгүй).
    if (res.kind === 'reply') setUsed(countChatMessage(new Date()));
    if (res.kind === 'limit') setUsed(MAX_USER_TURNS);
    // Дэлгэцээс гарсны дараа ирсэн хариуг хаяна (яриа аль хэдийн арилсан).
    if (gen !== generationRef.current) return { kind: 'end' };
    sendingRef.current = false;
    setPending(false);
    setSending(null);
    switch (res.kind) {
      case 'reply':
        turnsRef.current = res.turns;
        setTurns(res.turns);
        return { kind: 'reply', text: res.turns.at(-1)?.text ?? '', more: chatUsedToday(new Date()) < MAX_USER_TURNS };
      case 'crisis':
        turnsRef.current = [];
        setTurns([]);
        setCrisis(true);
        break;
      case 'tooLong':
        setDraft(text);
        setNotice('tooLong');
        break;
      case 'disabled':
        setClosed(true);
        setNotice('disabled');
        break;
      case 'error':
        setDraft(text);
        setNotice(isOffline() ? 'offline' : 'error');
        return { kind: 'error' };
      default:
        setDraft(text);
        break;
    }
    return { kind: 'end' };
  };

  /** Бичих, ярих боломжтой эсэх. */
  const open = IS_WEB && pref !== 'off' && !crisis && !quiet && !closed;

  return { turns, draft, setDraft, pending, sending, notice, setNotice, crisis, quiet, pref, setPref, used, atLimit, open, voiceOpen, setVoiceOpen, send };
}

export type AmarChat = ReturnType<typeof useAmarChat>;

// Интрогийн алхмын state machine (UI-аас тусдаа, тесттэй). Хэрэглэгч өөрөө удирдана:
// 'ask' алхамд таймераар цааш явахгүй, зөвхөн хариулт эсвэл «Алгасах»-аар.

export type IntroStep = 'enter' | 'greet' | 'ask' | 'reply' | 'paper' | 'done';
export type IntroAnswer = 'ok' | 'notok';

export interface IntroState {
  step: IntroStep;
  /** Түр хэрэглэгдэнэ: хаашаа ч хадгалахгүй, илгээхгүй. */
  answer: IntroAnswer | null;
}

export type IntroEvent =
  | { type: 'timer' }
  | { type: 'answer'; answer: IntroAnswer; still: boolean }
  | { type: 'skip' }
  | { type: 'interrupt' };

/** Хөдөлгөөнгүй горимд шууд асуулт дээрээс эхэлнэ. */
export function introInitial(still: boolean): IntroState {
  return { step: still ? 'ask' : 'enter', answer: null };
}

export function introReducer(state: IntroState, event: IntroEvent): IntroState {
  switch (event.type) {
    case 'timer':
      if (state.step === 'enter') return { ...state, step: 'greet' };
      if (state.step === 'greet') return { ...state, step: 'ask' };
      if (state.step === 'reply') return { ...state, step: 'paper' };
      if (state.step === 'paper') return { ...state, step: 'done' };
      return state; // 'ask' ба 'done' таймераар хөдлөхгүй
    case 'answer':
      if (state.step !== 'ask') return state;
      return event.still ? { step: 'done', answer: event.answer } : { step: 'reply', answer: event.answer };
    case 'skip':
      return { ...state, step: 'done' };
    case 'interrupt':
      // Яаралтай дэлгэцээс буцаж ирэхэд: хөдөлгөөнгүй асуулт.
      return { step: 'ask', answer: null };
    default:
      return state;
  }
}

import { GROW_LEVELS, introLevel } from '../src/amar/introGrowth';
import type { IntroState } from '../src/screens/introFlow';
import { introInitial, introReducer } from '../src/screens/introFlow';

const run = (s: IntroState, n: number): IntroState => {
  let cur = s;
  for (let i = 0; i < n; i += 1) cur = introReducer(cur, { type: 'timer' });
  return cur;
};

describe('интро алхмын state machine', () => {
  it('enter → greet → ask, ask дээр таймераар цааш явахгүй', () => {
    const atAsk = run(introInitial(false), 2);
    expect(atAsk.step).toBe('ask');
    expect(run(atAsk, 10).step).toBe('ask');
  });

  it('«Амар байна» → reply → paper → done', () => {
    const ask = run(introInitial(false), 2);
    const replied = introReducer(ask, { type: 'answer', answer: 'ok', still: false });
    expect(replied).toEqual({ step: 'reply', answer: 'ok' });
    expect(run(replied, 1).step).toBe('paper');
    expect(run(replied, 2).step).toBe('done');
  });

  it('«Тийм ч амар биш ээ» ижил цаасны урсгалаар явна', () => {
    const ask = run(introInitial(false), 2);
    const replied = introReducer(ask, { type: 'answer', answer: 'notok', still: false });
    expect(replied.answer).toBe('notok');
    expect(run(replied, 2).step).toBe('done');
  });

  it('асуултаас өмнө хариулт хүчинтэй биш', () => {
    const s = introReducer(introInitial(false), { type: 'answer', answer: 'ok', still: false });
    expect(s.step).toBe('enter');
  });

  it('хөдөлгөөнгүй горим: асуултаас эхэлж, хариулмагц шууд done', () => {
    const s = introInitial(true);
    expect(s.step).toBe('ask');
    expect(introReducer(s, { type: 'answer', answer: 'notok', still: true }).step).toBe('done');
  });

  it('алгасах дурын алхмаас done; яаралтай дэлгэцээс буцвал ask', () => {
    expect(introReducer(introInitial(false), { type: 'skip' }).step).toBe('done');
    const mid = run(introInitial(false), 1);
    expect(introReducer(mid, { type: 'interrupt' })).toEqual({ step: 'ask', answer: null });
  });
});

describe('интрогийн ургалт', () => {
  it('үрнээс эхэлж, буурахгүй, 8-р шатанд дуусна', () => {
    expect(introLevel(0)).toBe(1);
    const levels = GROW_LEVELS.map((_, i) => introLevel(i));
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    expect(introLevel(GROW_LEVELS.length - 1)).toBe(8);
    expect(introLevel(99)).toBe(8);
  });
});

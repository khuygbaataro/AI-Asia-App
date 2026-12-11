import { SCENE_H, SCENE_W, sceneFit } from '../src/components/IntroScene';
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

describe('сценийн масштаб', () => {
  it('390 × 844 дээр яг таарна', () => {
    expect(sceneFit(SCENE_W, SCENE_H)).toEqual({ k: 1, ox: 0, oy: 0 });
  });
  it('өргөн дэлгэц дээр дундаа байрлана', () => {
    const f = sceneFit(584, 844);
    expect(f.k).toBeCloseTo(584 / SCENE_W);
    expect(f.ox).toBeCloseTo(0);
    expect(f.oy).toBeLessThan(0);
  });
});

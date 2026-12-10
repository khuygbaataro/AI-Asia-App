import { plantStage } from '../src/psych/plant';

describe('маскот ургамал: нийт өдрөөр, хэзээ ч буурахгүй', () => {
  it.each([
    [0, 0],
    [1, 1],
    [6, 1],
    [7, 2],
    [13, 2],
    [14, 3],
    [29, 3],
    [30, 4],
    [365, 4],
  ])('%i өдөр → шат %i', (days, stage) => {
    expect(plantStage(days)).toBe(stage);
  });
  it('өдөр нэмэгдэхэд шат буурахгүй', () => {
    let prev = 0;
    for (let d = 0; d <= 60; d += 1) {
      const st = plantStage(d);
      expect(st).toBeGreaterThanOrEqual(prev);
      prev = st;
    }
  });
});

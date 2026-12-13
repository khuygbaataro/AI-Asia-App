import { getProItem, proCatalog, validateProItem } from '../src/pro/catalog';
import type { ProItem } from '../src/pro/catalog';
import { garmentTransform, slotOf, toggleEquip } from '../src/pro/dress';
import { createPoseStore, defaultPose, isPlausible, poseFromLandmarks } from '../src/pro/pose';
import { memoryStore } from '../src/db/localStorage';

const item = (id: string): ProItem => {
  const it = getProItem(id);
  if (!it) throw new Error(id);
  return it;
};

describe('toggleEquip', () => {
  it('өмсөөд, дахин дарахад тайлна', () => {
    const tee = item('ph-top-tshirt');
    const a = toggleEquip({}, tee, 'teal');
    expect(a.top).toEqual({ id: 'ph-top-tshirt', variant: 'teal' });
    expect(toggleEquip(a, tee, 'teal')).toEqual({});
    expect(toggleEquip(a, tee, 'coral').top?.variant).toBe('coral');
  });
  it('даашинз дээд доодыг тайлна, дээд нь даашинзыг тайлна', () => {
    const dress = item('ph-onepiece-dress');
    const withParts = toggleEquip(toggleEquip({}, item('ph-top-tshirt'), null), item('ph-bottom-jeans'), null);
    const d = toggleEquip(withParts, dress, null);
    expect(Object.keys(d)).toEqual(['dress']);
    expect(Object.keys(toggleEquip(d, item('ph-bottom-jeans'), null))).toEqual(['bottom']);
  });
  it('куртка нь тусдаа давхарга', () => {
    expect(slotOf(item('ph-top-hoodie'))).toBe('outer');
    const e = toggleEquip(toggleEquip({}, item('ph-top-tshirt'), null), item('ph-top-hoodie'), null);
    expect(Object.keys(e).sort()).toEqual(['outer', 'top']);
  });
});

describe('garmentTransform', () => {
  const pose = defaultPose(0.75);
  it('хувцасны цэгүүд биеийн цэгт яг давхцана', () => {
    for (const id of ['ph-top-tshirt', 'ph-bottom-jeans', 'ph-onepiece-dress']) {
      const it = item(id);
      const c = it.cutout!;
      const W = 300;
      const H = 400;
      const gw = 300;
      const gh = gw / c.aspect;
      const t = garmentTransform(it, pose, W, H, gw)!;
      const cos = Math.cos(t.rotation) * t.scale;
      const sin = Math.sin(t.rotation) * t.scale;
      const map = (p: { x: number; y: number }) => ({ x: cos * p.x * gw - sin * p.y * gh + t.tx, y: sin * p.x * gw + cos * p.y * gh + t.ty });
      const l = map(c.anchors.left);
      const r = map(c.anchors.right);
      const [bl, br] = id === 'ph-bottom-jeans' ? [pose.points.leftHip, pose.points.rightHip] : [pose.points.leftShoulder, pose.points.rightShoulder];
      expect(l.x).toBeCloseTo(bl.x * W, 3);
      expect(l.y).toBeCloseTo(bl.y * H, 3);
      expect(r.x).toBeCloseTo(br.x * W, 3);
      expect(r.y).toBeCloseTo(br.y * H, 3);
    }
  });
  it('биеийг хазайлгавал хувцас эргэнэ', () => {
    const tilted = { ...pose, points: { ...pose.points, rightShoulder: { x: 0.62, y: 0.3 } } };
    expect(garmentTransform(item('ph-top-tshirt'), tilted, 300, 400, 300)!.rotation).toBeGreaterThan(0.1);
  });
});

describe('pose', () => {
  it('стандарт таамаглал бодитой', () => expect(isPlausible(defaultPose(0.75).points)).toBe(true));
  it('landmark → цэгүүд, зүүн баруун x-ээр эрэмбэлэгдэнэ', () => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
    lm[11] = { x: 0.62, y: 0.22 };
    lm[12] = { x: 0.38, y: 0.22 };
    lm[23] = { x: 0.56, y: 0.52 };
    lm[24] = { x: 0.44, y: 0.52 };
    lm[25] = { x: 0.56, y: 0.73 };
    lm[26] = { x: 0.44, y: 0.73 };
    lm[27] = { x: 0.56, y: 0.93 };
    lm[28] = { x: 0.44, y: 0.93 };
    const p = poseFromLandmarks(lm)!;
    expect(p.leftShoulder.x).toBeLessThan(p.rightShoulder.x);
  });
  it('буруу цэгийг хүлээж авахгүй', () => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
    expect(poseFromLandmarks(lm)).toBeNull();
    expect(poseFromLandmarks([])).toBeNull();
  });
  it('хадгалалт: асаалтгүй бол localStorage-д бичихгүй', () => {
    const kv = memoryStore();
    let persist = false;
    const st = createPoseStore(kv, () => persist);
    st.set(defaultPose(0.75));
    expect(st.get()).not.toBeNull();
    expect(kv.getItem('amar.pro.pose')).toBeNull();
    persist = true;
    st.set(defaultPose(0.75));
    expect(kv.getItem('amar.pro.pose')).not.toBeNull();
    st.clear();
    expect(st.get()).toBeNull();
  });
});

describe('cutout валидаци', () => {
  it('бүх каталог хүчинтэй', () => {
    for (const it of proCatalog.items) expect(validateProItem(it)).toEqual([]);
  });
  it('муу холбох цэг, бодит барааны url-гүй cutout-ыг татгалзана', () => {
    const tee = item('ph-top-tshirt');
    expect(validateProItem({ ...tee, cutout: { ...tee.cutout!, anchors: { left: { x: 0.8, y: 0.1 }, right: { x: 0.2, y: 0.1 } } } })).toContain('cutout.anchors');
    expect(validateProItem({ ...tee, cutout: { ...tee.cutout!, aspect: 0 } })).toContain('cutout.aspect');
    expect(validateProItem({ ...tee, cutout: { ...tee.cutout!, url: 'http://x/a.png' } })).toContain('cutout.url');
  });
});

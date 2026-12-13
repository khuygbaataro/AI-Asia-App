// Pro горим: "хичээл" маягийн урсгал. Танилцуулга → зөвшөөрөл → зураг → хэмжээ → галбир → AI дүр.
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BreathingLoader, Bullets, Check, FigureImage, MeasurementsForm, NotSignedIn, PhotoPicker } from '../../src/components/pro';
import { Btn, Card, Chip, H1, H2, LessonScreen, P } from '../../src/components/ui';
import { proText } from '../../src/content';
import type { FigureBuild, FigureInfo } from '../../src/pro/avatarInfo';
import { FIGURE_BUILDS, heightBandOf } from '../../src/pro/avatarInfo';
import { useProAccess } from '../../src/pro/signedIn';
import type { ProError } from '../../src/pro/tryon';
import { generateAvatar } from '../../src/pro/tryon';
import { useProFlow } from '../../src/state/proFlow';
import { useProState } from '../../src/state/pro';
import { colors, font, fonts, radius, space } from '../../src/theme';

type Step = 'intro' | 'consent' | 'photo' | 'measure' | 'build' | 'make';
const STEPS: Step[] = ['intro', 'consent', 'photo', 'measure', 'build', 'make'];

type Make = { phase: 'loading' } | { phase: 'result'; mock: boolean } | { phase: 'error'; error: ProError };

function errorText(e: ProError): string {
  switch (e) {
    case 'limit':
      return proText.aiFigure.retryLimit;
    case 'offline':
      return proText.tryOn.offline.text;
    case 'badImage':
      return proText.errors.badImage;
    case 'tooLarge':
      return proText.errors.tooLarge;
    case 'pose':
      return proText.aiFigure.error.photoText;
    case 'timeout':
      return proText.errors.timeout;
    case 'notSignedIn':
      return proText.tryOn.notSignedIn.text;
    default:
      return proText.aiFigure.error.text;
  }
}

export default function ProFlow() {
  const router = useRouter();
  const access = useProAccess();
  const st = useProState();
  const flow = useProFlow();
  const [step, setStep] = useState<Step>('intro');
  const [consent, setConsent] = useState([false, false, false]);
  const [own, setOwn] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [make, setMake] = useState<Make>({ phase: 'loading' });
  const run = useRef(0);

  useEffect(() => {
    st.hydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exit = () => router.replace('/(tabs)/avatar');
  const idx = STEPS.indexOf(step);
  const progress = step === 'make' && make.phase === 'result' ? 1 : idx / STEPS.length;

  if (access !== 'ok') {
    return (
      <LessonScreen progress={0} onClose={exit}>
        {access === 'notSignedIn' ? <NotSignedIn onClose={exit} /> : null}
      </LessonScreen>
    );
  }

  const startMake = async () => {
    // Зөвшөөрөлгүйгээр зураг гадагш явуулахгүй.
    if (!flow.consented) return;
    const my = ++run.current;
    setStep('make');
    setMake({ phase: 'loading' });
    const body = st.body;
    if (!body) {
      setMake({ phase: 'error', error: 'badImage' });
      return;
    }
    const info: FigureInfo = {};
    if (flow.build) info.build = flow.build;
    const band = heightBandOf(st.measurements.heightCm);
    if (band) info.heightBand = band;
    const res = await generateAvatar({ body, face: st.face ?? undefined }, info);
    if (my !== run.current) return; // "Болих" дарсан
    if (!res.ok) {
      setMake({ phase: 'error', error: res.error });
      return;
    }
    st.setPhoto('figure', res.value.image);
    setMake({ phase: 'result', mock: res.value.mock });
  };

  const cancelMake = () => {
    run.current++;
    setStep('build');
  };

  const allConsent = consent.every(Boolean);
  const c = proText.consent;

  // ---------- Алхам бүр ----------
  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (step === 'intro') {
    const t = proText.intro;
    body = (
      <>
        <H1>{t.title}</H1>
        <View style={{ gap: space.sm }}>
          {t.steps.map((x, i) => (
            <View key={x} style={s.stepRow}>
              <View style={s.stepNo}>
                <Text style={s.stepNoText}>{i + 1}</Text>
              </View>
              <Text style={s.stepText}>{x}</Text>
            </View>
          ))}
        </View>
        <Card tone="soft">
          <P small>{t.aiNote}</P>
          <P small>{t.noPaymentNote}</P>
        </Card>
        <P muted small>{t.gentleExit}</P>
      </>
    );
    footer = (
      <>
        <Btn testID="pro-start" label={t.start} onPress={() => setStep('consent')} />
        <Btn kind="ghost" label={t.later} onPress={exit} />
      </>
    );
  } else if (step === 'consent') {
    body = (
      <>
        <H1>{c.title}</H1>
        <P>{c.intro}</P>
        <Card>
          <H2>{c.sentTitle}</H2>
          <P small>{c.sentFigureTitle}</P>
          <Bullets items={c.sentFigureItems} />
          <P small>{c.sentTryOnTitle}</P>
          <Bullets items={c.sentTryOnItems} />
          <P small muted>{c.sentPending}</P>
        </Card>
        <Card tone="soft">
          <H2>{c.notSentTitle}</H2>
          <Bullets items={c.notSentItems} />
        </Card>
        <Card>
          <H2>{c.whereTitle}</H2>
          <P small>{c.whereText}</P>
          <H2>{c.howLongTitle}</H2>
          <P small>{c.howLongText}</P>
          <P small muted>{c.vendorLogs}</P>
          <H2>{c.useTitle}</H2>
          <P small>{c.useText}</P>
          <H2>{c.measurementsTitle}</H2>
          <P small>{c.measurementsText}</P>
        </Card>
        <Check testID="consent-ai" label={c.checkAi} value={consent[0] ?? false} onChange={(v) => setConsent([v, consent[1] ?? false, consent[2] ?? false])} />
        <Check testID="consent-abroad" label={c.checkAbroad} value={consent[1] ?? false} onChange={(v) => setConsent([consent[0] ?? false, v, consent[2] ?? false])} />
        <Check testID="consent-measure" label={c.checkMeasurements} value={consent[2] ?? false} onChange={(v) => setConsent([consent[0] ?? false, consent[1] ?? false, v])} />
        {!allConsent ? <P small muted>{c.needAll}</P> : null}
        <P small muted>{c.withdrawNote}</P>
        <P small muted>{c.draftDocs}</P>
      </>
    );
    footer = (
      <>
        <Btn
          testID="consent-accept"
          label={c.accept}
          disabled={!allConsent}
          onPress={() => {
            flow.setConsented(true);
            setStep('photo');
          }}
        />
        <P small muted>{c.declineNote}</P>
        <Btn kind="ghost" label={c.decline} onPress={exit} />
      </>
    );
  } else if (step === 'photo') {
    const t = proText.photoGuide;
    const p = proText.photo;
    body = (
      <>
        <H1>{t.title}</H1>
        <P>{t.intro}</P>
        <Bullets items={t.tips} />
        <Card tone="soft">
          <H2>{t.notAllowedTitle}</H2>
          <Bullets items={t.notAllowed} />
        </Card>
        <View style={s.labelRow}>
          <H2>{p.bodyTitle}</H2>
          <Text style={s.req}>{p.required}</Text>
        </View>
        <P small muted>{p.bodyHint}</P>
        <PhotoPicker
          testID="photo-body"
          capture="environment"
          value={st.body}
          onPick={(u) => {
            setPhotoError(null);
            st.setPhoto('body', u);
          }}
          onError={(e) => setPhotoError(e === 'unsupported' ? p.unsupported : e === 'tooLarge' ? proText.errors.tooLarge : proText.errors.badImage)}
        />
        {photoError ? <P>{photoError}</P> : null}
        <View style={s.labelRow}>
          <H2>{p.faceTitle}</H2>
          <Text style={s.opt}>{p.optional}</Text>
        </View>
        <P small muted>{t.faceOptional}</P>
        <PhotoPicker
          testID="photo-face"
          capture="user"
          value={st.face}
          onPick={(u) => st.setPhoto('face', u)}
          onError={(e) => setPhotoError(e === 'tooLarge' ? proText.errors.tooLarge : proText.errors.badImage)}
        />
        {st.face ? <Btn kind="ghost" label={p.remove} onPress={() => st.setPhoto('face', null)} /> : null}
        <Check testID="own-photo" label={t.ownPhotoCheck} value={own} onChange={setOwn} />
        <P small muted>{t.storedNote}</P>
        <P small muted>{t.locationNote}</P>
      </>
    );
    footer = (
      <>
        {!st.body ? <P small muted>{p.needBody}</P> : null}
        <Btn testID="photo-next" label={proText.screen.continue} disabled={!st.body || !own} onPress={() => setStep('measure')} />
        <Btn kind="ghost" label={proText.screen.back} onPress={() => setStep('consent')} />
      </>
    );
  } else if (step === 'measure') {
    const m = proText.measurements;
    body = (
      <>
        <H1>{m.title}</H1>
        <P>{m.intro}</P>
        <Card tone="soft">
          <P small>{m.privacy}</P>
        </Card>
        <MeasurementsForm value={st.measurements} onChange={st.updateMeasurements} />
        <P small muted>{m.changeLater}</P>
      </>
    );
    footer = (
      <>
        <Btn testID="measure-next" label={m.save} onPress={() => setStep('build')} />
        <Btn
          testID="measure-skip"
          kind="secondary"
          label={m.skipAll}
          onPress={() => {
            st.updateMeasurements({ heightCm: undefined, chestCm: undefined, waistCm: undefined, hipCm: undefined, usualSize: undefined });
            setStep('build');
          }}
        />
        <Btn kind="ghost" label={proText.screen.back} onPress={() => setStep('photo')} />
      </>
    );
  } else if (step === 'build') {
    const b = proText.aiFigure.build;
    const label: Record<FigureBuild, string> = b.options;
    body = (
      <>
        <H1>{proText.aiFigure.intro.title}</H1>
        <P>{proText.aiFigure.intro.text}</P>
        <Card tone="soft">
          <P small>{proText.aiFigure.intro.aiNote}</P>
        </Card>
        <H2>{b.label}</H2>
        <P small muted>{b.hint}</P>
        <View style={s.chips}>
          {FIGURE_BUILDS.map((k) => (
            <Chip key={k} label={label[k]} selected={flow.build === k} onPress={() => flow.setBuild(flow.build === k ? null : k)} />
          ))}
        </View>
        <P small muted>{b.why}</P>
      </>
    );
    footer = (
      <>
        <Btn testID="make-figure" label={proText.aiFigure.intro.start} onPress={() => void startMake()} />
        <Btn
          kind="secondary"
          label={b.skip}
          onPress={() => {
            flow.setBuild(null);
            void startMake();
          }}
        />
        <Btn kind="ghost" label={proText.screen.back} onPress={() => setStep('measure')} />
      </>
    );
  } else {
    const a = proText.aiFigure;
    if (make.phase === 'loading') {
      body = <BreathingLoader title={a.loading.title} text={a.loading.text} extra={proText.make.slowNote} />;
      footer = <Btn kind="ghost" label={a.loading.cancel} onPress={cancelMake} />;
    } else if (make.phase === 'error') {
      const hardStop = make.error === 'limit' || make.error === 'notSignedIn';
      body = (
        <>
          <H1>{a.error.title}</H1>
          <P>{errorText(make.error)}</P>
        </>
      );
      footer = (
        <>
          {!hardStop && make.error !== 'pose' && make.error !== 'badImage' && make.error !== 'tooLarge' ? (
            <Btn testID="make-retry" label={a.error.retry} onPress={() => void startMake()} />
          ) : null}
          {make.error === 'pose' || make.error === 'badImage' || make.error === 'tooLarge' ? (
            <Btn label={a.result.changePhoto} onPress={() => setStep('photo')} />
          ) : null}
          <Btn kind="ghost" label={a.error.back} onPress={() => setStep('build')} />
        </>
      );
    } else {
      body = (
        <>
          <H1>{a.result.title}</H1>
          {st.figure ? <FigureImage uri={st.figure} aiLabel={a.result.aiLabel} mock={make.mock} a11y={a.result.a11y} /> : null}
          <P small>{a.result.disclaimer}</P>
          <P small muted>{a.result.notLikeMe}</P>
          <Card>
            <Check testID="save-device" label={a.save.toggle} value={st.saveOnDevice} onChange={st.setSaveOnDevice} />
            <P small muted>{st.saveOnDevice ? a.save.hintOn : a.save.hintOff}</P>
            <P small muted>{a.save.serverNote}</P>
          </Card>
        </>
      );
      footer = (
        <>
          <Btn testID="use-figure" label={a.result.use} onPress={() => router.replace('/pro')} />
          <Btn testID="retry-figure" kind="secondary" label={a.result.retry} onPress={() => void startMake()} />
          <Btn kind="ghost" label={a.result.changePhoto} onPress={() => setStep('photo')} />
        </>
      );
    }
  }

  return (
    <LessonScreen progress={progress} onClose={exit} footer={footer}>
      {body}
    </LessonScreen>
  );
}

const s = StyleSheet.create({
  stepRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNo: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { fontFamily: fonts.black, color: colors.primaryDark, fontSize: font.md },
  stepText: { flex: 1, fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 22, paddingTop: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  req: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.primaryDark, backgroundColor: colors.primarySoft, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  opt: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});

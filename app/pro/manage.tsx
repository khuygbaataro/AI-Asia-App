// Pro горим: хэмжээ засах, дүр дахин бүтээх, өгөгдөл устгах.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { FigureImage, MeasurementsForm } from '../../src/components/pro';
import { Btn, Card, H1, H2, LessonScreen, P } from '../../src/components/ui';
import { proText } from '../../src/content';
import { useProState } from '../../src/state/pro';
import { useProFlow } from '../../src/state/proFlow';

type Confirm = null | 'figure' | 'photo' | 'measurements' | 'all' | 'withdraw';

export default function ProManage() {
  const router = useRouter();
  const st = useProState();
  const flow = useProFlow();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const d = proText.deleteData;

  useEffect(() => {
    st.hydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const back = () => router.replace('/pro');
  const exit = () => router.replace('/(tabs)/avatar');

  const doConfirm = () => {
    if (confirm === 'figure') st.setPhoto('figure', null);
    if (confirm === 'photo') {
      st.setPhoto('body', null);
      st.setPhoto('face', null);
    }
    if (confirm === 'measurements') {
      st.updateMeasurements({ heightCm: undefined, chestCm: undefined, waistCm: undefined, hipCm: undefined, usualSize: undefined, fit: 'regular' });
    }
    if (confirm === 'all' || confirm === 'withdraw') {
      st.clear();
      flow.reset();
      if (confirm === 'withdraw') {
        exit();
        return;
      }
    }
    setConfirm(null);
    setFormKey((k) => k + 1);
    setDone(d.done);
  };

  const confirmText: Record<Exclude<Confirm, null>, string> = {
    figure: proText.aiFigure.delete.confirm,
    photo: d.deletePhotoConfirm,
    measurements: d.deleteMeasurementsConfirm,
    all: d.deleteAllConfirm,
    withdraw: d.withdrawText,
  };

  return (
    <LessonScreen progress={1} onClose={back} footer={<Btn kind="secondary" label={proText.screen.back} onPress={back} />}>
      <H1>{proText.manage.title}</H1>
      <P small muted>{d.storageNote}</P>

      <Card>
        <H2>{proText.manage.figureTitle}</H2>
        {st.figure ? <FigureImage uri={st.figure} aiLabel={proText.aiFigure.result.aiLabel} a11y={proText.aiFigure.result.a11y} maxHeight={320} /> : <P muted>{proText.manage.noFigureYet}</P>}
        <Btn
          testID="rebuild"
          label={st.figure ? proText.manage.rebuild : proText.home.createFigure}
          onPress={() => {
            flow.reset();
            router.push('/pro/flow');
          }}
        />
      </Card>

      <Card>
        <H2>{proText.manage.measurementsTitle}</H2>
        <P small muted>{proText.measurements.privacy}</P>
        <MeasurementsForm key={formKey} value={st.measurements} onChange={(p) => { st.updateMeasurements(p); setSaved(true); }} />
        {saved ? <P small muted>{proText.manage.measurementsSaved}</P> : null}
      </Card>

      <Card tone="soft">
        <H2>{d.title}</H2>
        {confirm ? (
          <>
            <P>{confirmText[confirm]}</P>
            <Btn testID="confirm-yes" kind="emergency" label={d.confirmYes} onPress={doConfirm} />
            <Btn kind="ghost" label={d.confirmNo} onPress={() => setConfirm(null)} />
          </>
        ) : (
          <>
            {st.figure ? <Btn testID="del-figure" kind="secondary" label={d.deleteFigure} onPress={() => setConfirm('figure')} /> : null}
            {st.body || st.face ? <Btn kind="secondary" label={d.deletePhoto} onPress={() => setConfirm('photo')} /> : null}
            <Btn kind="secondary" label={d.deleteMeasurements} onPress={() => setConfirm('measurements')} />
            <Btn testID="del-all" kind="secondary" label={d.deleteAll} onPress={() => setConfirm('all')} />
            <Btn kind="ghost" label={d.withdraw} onPress={() => setConfirm('withdraw')} />
            <P small muted>{d.savedImagesNote}</P>
            <P small muted>{d.vendorNote}</P>
          </>
        )}
        {done ? <P>{done}</P> : null}
      </Card>

      <Card>
        <P small>{proText.settings.supportLink}</P>
        <Btn kind="secondary" label={proText.settings.supportButton} onPress={() => router.push('/emergency')} />
      </Card>
    </LessonScreen>
  );
}

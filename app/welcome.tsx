// 01 Тавтай морил + насны шалгалт (16+, 16–17 нь асран хамгаалагчийн зөвшөөрөлтэй: нөхцөл 2.1–2.3). Интрогийн цаастай ижил харагдана (тасралтгүй шилжилт). 16 хүрээгүй бол 1800-2000-г харуулаад цааш оруулахгүй.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, HotlineCard, P } from '../src/components/ui';
import { WelcomeBody } from '../src/components/WelcomeBody';
import { ui } from '../src/content';
import { useApp } from '../src/state/store';

export default function Welcome() {
  const router = useRouter();
  const profile = useApp((s) => s.data.profile);
  const setProfile = useApp((s) => s.setProfile);
  const [underageLocal, setUnderage] = useState(false);
  const underage = underageLocal || Boolean(profile.underageAt);
  const t = ui.welcome;

  const enter = async (guardian: boolean) => {
    const now = new Date().toISOString();
    await setProfile({ ...profile, underageAt: null, ageConfirmedAt: now, guardianConsentAt: guardian ? now : null });
    router.replace('/consent');
  };

  if (underage) {
    return (
      <PaperSheet title={t.underageTitle}>
        <P>{t.underageText}</P>
        <HotlineCard />
        <Btn
          kind="ghost"
          label={t.underageBack}
          onPress={async () => {
            await setProfile({ ...profile, underageAt: null });
            setUnderage(false);
          }}
        />
      </PaperSheet>
    );
  }

  return (
    // Гарчгийн оронд WelcomeBody-ийн brand lockup (лого, нэр, уриа).
    <PaperSheet draft>
      <WelcomeBody>
      <Btn
        testID="age-yes"
        kind="secondary"
        label={t.ageYes}
        onPress={() => void enter(false)}
      />
      <Btn testID="age-teen" kind="secondary" label={t.ageTeen} onPress={() => void enter(true)} />
      <Btn testID="age-no" kind="secondary" label={t.ageNo} onPress={async () => {
          await setProfile({ ...profile, ageConfirmedAt: null, underageAt: new Date().toISOString() });
          setUnderage(true);
        }} />
      </WelcomeBody>
    </PaperSheet>
  );
}

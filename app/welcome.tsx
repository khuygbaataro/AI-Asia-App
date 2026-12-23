// 01–02 Нас ба зөвшөөрөл нэг цонхонд (12/24). 16+, 16–17 нь асран хамгаалагчийн зөвшөөрөлтэй (нөхцөл 2.1–2.3).
// Урьдчилж тэмдэглэсэн зүйлгүй: «Бүгдийг зөвшөөрч байна» товчийг дарах нь өөрөө зөвшөөрөл.
// Интрогийн цаастай ижил харагдана (тасралтгүй шилжилт). 16 хүрээгүй бол 1800-2000-г харуулаад цааш оруулахгүй.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, HotlineCard, P } from '../src/components/ui';
import type { AgeChoice } from '../src/components/WelcomeBody';
import { WelcomeBody } from '../src/components/WelcomeBody';
import { ui } from '../src/content';
import { useAccount } from '../src/state/account';
import { useApp } from '../src/state/store';

export default function Welcome() {
  const router = useRouter();
  const profile = useApp((s) => s.data.profile);
  const setProfile = useApp((s) => s.setProfile);
  const [underageLocal, setUnderage] = useState(false);
  // Өмнө насаа баталсан хүнээс дахин асуухгүй.
  const [age, setAge] = useState<AgeChoice | null>(() =>
    profile.ageConfirmedAt ? (profile.guardianConsentAt ? 'teen' : 'adult') : null,
  );
  const [missingAge, setMissingAge] = useState(false);
  const underage = underageLocal || Boolean(profile.underageAt);
  const t = ui.welcome;

  const accept = async () => {
    if (!age) {
      setMissingAge(true);
      return;
    }
    const now = new Date().toISOString();
    await setProfile({
      ...profile,
      underageAt: null,
      ageConfirmedAt: now,
      guardianConsentAt: age === 'teen' ? now : null,
      consent: { terms: true, privacy: true, sensitive: true, analytics: false, at: now },
    });
    // Нэвтрэлтийг энд асуухгүй: нэвтрээгүй бол шууд энэ төхөөрөмж дээр эхэлнэ.
    const account = useAccount.getState();
    if (account.ready && account.mode === 'none') await account.startGuest();
    router.replace('/today');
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
    <PaperSheet>
      <WelcomeBody
        age={age}
        missingAge={missingAge}
        onAge={setAge}
        onUnderage={async () => {
          setAge(null);
          await setProfile({ ...profile, ageConfirmedAt: null, underageAt: new Date().toISOString() });
          setUnderage(true);
        }}
        onRead={(id) => router.push(`/legal/${id}`)}
        onAccept={() => void accept()}
      />
    </PaperSheet>
  );
}

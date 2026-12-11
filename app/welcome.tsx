// 01 Тавтай морил + 18+ шалгалт. 18 хүрээгүй бол 1800-2000-г харуулаад цааш оруулахгүй.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, Card, H2, HotlineCard, P } from '../src/components/ui';
import { ui } from '../src/content';
import { useApp } from '../src/state/store';

export default function Welcome() {
  const router = useRouter();
  const profile = useApp((s) => s.data.profile);
  const setProfile = useApp((s) => s.setProfile);
  const [underageLocal, setUnderage] = useState(false);
  const underage = underageLocal || Boolean(profile.underageAt);
  const t = ui.welcome;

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
    <PaperSheet title={ui.appName} draft>
      <P>{t.tagline}</P>
      <Card>
        <H2>{t.whatTitle}</H2>
        {t.what.map((line) => (
          <P key={line}>• {line}</P>
        ))}
      </Card>
      <P muted>{t.notice}</P>
      <P>{t.ageQuestion}</P>
      <Btn
        testID="age-yes"
        kind="secondary"
        label={t.ageYes}
        onPress={async () => {
          await setProfile({ ...profile, underageAt: null, ageConfirmedAt: new Date().toISOString() });
          router.replace('/consent');
        }}
      />
      <Btn testID="age-no" kind="secondary" label={t.ageNo} onPress={async () => {
          await setProfile({ ...profile, ageConfirmedAt: null, underageAt: new Date().toISOString() });
          setUnderage(true);
        }} />
    </PaperSheet>
  );
}

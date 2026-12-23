// Pro хэсгээс нэвтрэх үеийн дэлгэрэнгүй зөвшөөрөл (энгийн нэвтрэлт /signin дээр нэг товчоор).
// Үүлэнд хадгалах хоёр тусдаа зөвшөөрөл (өмнө нь тэмдэглэснээс бусад нь хоосон). Хоёуланг нь өгвөл л Google руу шилжинэ.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { readCloudConsent, saveCloudConsent } from '../src/account/consentStore';
import { Check } from '../src/components/Check';
import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, Card, H2, P } from '../src/components/ui';
import { avatarText } from '../src/content';
import { useAccount } from '../src/state/account';
import { space } from '../src/theme';

function List({ items }: { items: string[] }) {
  return (
    <View style={{ gap: space.xs }}>
      {items.map((i) => (
        <P key={i} small>
          • {i}
        </P>
      ))}
    </View>
  );
}

export default function CloudConsent() {
  const router = useRouter();
  const signIn = useAccount((st) => st.signInWithGoogle);
  const startGuest = useAccount((st) => st.startGuest);
  const [cloud, setCloud] = useState(() => Boolean(readCloudConsent()?.cloudAt));
  const [abroad, setAbroad] = useState(() => Boolean(readCloudConsent()?.abroadAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'cancelled' | 'error' | null>(null);
  const t = avatarText.consent;
  const sg = avatarText.signin;

  const accept = async () => {
    setBusy(true);
    setError(null);
    saveCloudConsent(cloud, abroad, new Date());
    const res = await signIn({ cloud, abroad });
    setBusy(false);
    if (!res.ok) setError(res.error === 'cancelled' ? 'cancelled' : 'error');
  };

  return (
    <PaperSheet title={t.title}>
      <P>{t.intro}</P>
      <Card>
        <H2>{t.cloudTitle}</H2>
        <List items={t.cloudItems} />
      </Card>
      <Card tone="soft">
        <H2>{t.phoneTitle}</H2>
        <List items={t.phoneItems} />
      </Card>
      <Card>
        <H2>{t.whereTitle}</H2>
        <P small>{t.whereText}</P>
        <H2>{t.useTitle}</H2>
        <P small>{t.useText}</P>
        <H2>{t.deleteTitle}</H2>
        <P small>{t.deleteText}</P>
      </Card>
      <Check testID="consent-cloud" label={t.checkCloud} value={cloud} onChange={setCloud} />
      <Check testID="consent-abroad" label={t.checkAbroad} value={abroad} onChange={setAbroad} />
      {!(cloud && abroad) ? (
        <P muted small>
          {t.needBoth}
        </P>
      ) : null}
      {error ? (
        <Card tone="support">
          <P>{error === 'cancelled' ? sg.cancelled : sg.errorText}</P>
        </Card>
      ) : null}
      <Btn testID="consent-accept" label={busy ? sg.redirecting : error ? sg.retry : t.accept} disabled={!(cloud && abroad) || busy} onPress={() => void accept()} />
      <Btn
        kind="secondary"
        label={t.decline}
        onPress={async () => {
          await startGuest();
          router.replace('/today');
        }}
      />
      <P muted small>
        {t.declineNote}
      </P>
    </PaperSheet>
  );
}

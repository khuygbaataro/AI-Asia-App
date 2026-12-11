// Үүлэнд хадгалах хоёр тусдаа зөвшөөрөл (өгөгдмөлөөр хоосон). Хоёуланг нь өгвөл л Google руу шилжинэ.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { saveCloudConsent } from '../src/account/consentStore';
import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, Card, H2, P } from '../src/components/ui';
import { avatarText } from '../src/content';
import { useAccount } from '../src/state/account';
import { colors, font, radius, space } from '../src/theme';

function Check({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={s.check}
    >
      <View style={[s.box, value && s.boxOn]}>{value ? <Text style={s.tick}>✓</Text> : null}</View>
      <Text style={s.checkLabel}>{label}</Text>
    </Pressable>
  );
}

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
  const [cloud, setCloud] = useState(false);
  const [abroad, setAbroad] = useState(false);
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
    <PaperSheet title={t.title} draft>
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
      <P muted small>
        {t.testNote}
      </P>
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
          router.replace('/create');
        }}
      />
      <P muted small>
        {t.declineNote}
      </P>
      <P muted small>
        {t.draftDocs}
      </P>
    </PaperSheet>
  );
}

const s = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.sm, minHeight: 44 },
  box: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  boxOn: { backgroundColor: colors.primary },
  tick: { color: colors.onPrimary, fontWeight: '800' },
  checkLabel: { flex: 1, fontSize: font.md, color: colors.text, lineHeight: 22 },
});

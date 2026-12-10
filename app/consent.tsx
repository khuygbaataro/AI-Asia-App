// 02 Нөхцөл ба нууцлал: зөвшөөрөл тус тусдаа. Нэргүй статистик өгөгдмөлөөр унтраалттай.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Btn, Card, P, Screen } from '../src/components/ui';
import { ui } from '../src/content';
import { useApp } from '../src/state/store';
import { colors, font, radius, space } from '../src/theme';

function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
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

export default function Consent() {
  const router = useRouter();
  const profile = useApp((st) => st.data.profile);
  const setProfile = useApp((st) => st.setProfile);
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [sensitive, setSensitive] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const t = ui.consent;
  const ok = terms && privacy && sensitive;

  return (
    <Screen title={t.title} draft>
      <Card>
        {t.facts.map((f) => (
          <P key={f}>{f}</P>
        ))}
        <P>{t.emergencyLine}</P>
      </Card>
      <P muted>{t.intro}</P>
      <Check label={t.terms} value={terms} onChange={setTerms} />
      <Check label={t.privacy} value={privacy} onChange={setPrivacy} />
      <Check label={t.sensitive} value={sensitive} onChange={setSensitive} />
      <Check label={t.analytics} value={analytics} onChange={setAnalytics} />
      <P muted small>
        {t.draftDocs}
      </P>
      <Btn
        testID="consent-accept"
        label={t.accept}
        disabled={!ok}
        onPress={async () => {
          await setProfile({
            ...profile,
            consent: { terms, privacy, sensitive, analytics, at: new Date().toISOString() },
          });
          router.replace('/today');
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.xs },
  box: {
    width: 24,
    height: 24,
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

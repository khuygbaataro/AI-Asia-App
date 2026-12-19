// 02 Нөхцөл ба нууцлал: бүх зөвшөөрлийг энд нэг удаа асууна (Google-ээр нэвтрэх үеийн үүлний 2 зөвшөөрөл орно).
// Зөвшөөрөл бүр тусдаа нүдтэй, өгөгдмөлөөр хоосон. Үүлнийх заавал биш. Нэргүй статистик унтраалттай.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { saveCloudConsent } from '../src/account/consentStore';
import { Check } from '../src/components/Check';
import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, Card, H2, P } from '../src/components/ui';
import { legal, ui } from '../src/content';
import type { LegalId } from '../src/content';
import { useAccount } from '../src/state/account';
import { useApp } from '../src/state/store';
import { colors, font, fonts, space } from '../src/theme';

function ReadLink({ id }: { id: LegalId }) {
  const router = useRouter();
  return (
    <Pressable
      testID={`read-${id}`}
      accessibilityRole="link"
      accessibilityLabel={`${legal.docs[id].heading}: ${ui.consent.read}`}
      onPress={() => router.push(`/legal/${id}`)}
      style={s.read}
    >
      <Text style={s.readText}>
        {legal.docs[id].heading}: {ui.consent.read} ›
      </Text>
    </Pressable>
  );
}

const NONE = { terms: false, privacy: false, sensitive: false, cloud: false, abroad: false };

export default function Consent() {
  const router = useRouter();
  const profile = useApp((st) => st.data.profile);
  const setProfile = useApp((st) => st.setProfile);
  const cloudConfigured = useAccount((st) => st.cloudConfigured);
  const [c, setC] = useState(NONE);
  const t = ui.consent;
  const ok = c.terms && c.privacy && c.sensitive;
  const all = ok && (!cloudConfigured || (c.cloud && c.abroad));
  const set = (key: keyof typeof NONE) => (v: boolean) => setC((prev) => ({ ...prev, [key]: v }));
  const setAll = (v: boolean) =>
    setC({ terms: v, privacy: v, sensitive: v, cloud: v && cloudConfigured, abroad: v && cloudConfigured });

  return (
    <PaperSheet title={t.title}>
      <Card>
        {t.facts.map((f) => (
          <P key={f}>{f}</P>
        ))}
        <P>{t.emergencyLine}</P>
      </Card>
      <P muted>{t.intro}</P>
      <Check testID="consent-terms" label={t.terms} value={c.terms} onChange={set('terms')} />
      <ReadLink id="terms" />
      <Check testID="consent-privacy" label={t.privacy} value={c.privacy} onChange={set('privacy')} />
      <ReadLink id="privacy" />
      <Check testID="consent-sensitive" label={t.sensitive} value={c.sensitive} onChange={set('sensitive')} />
      {cloudConfigured ? (
        <Card tone="soft">
          <H2>{t.cloudTitle}</H2>
          <P small>{t.cloudText}</P>
          <Check testID="consent-cloud" label={t.cloud} value={c.cloud} onChange={set('cloud')} />
          <Check testID="consent-abroad" label={t.abroad} value={c.abroad} onChange={set('abroad')} />
          <P small muted>
            {t.cloudSkip}
          </P>
        </Card>
      ) : null}
      <Check testID="consent-all" strong label={cloudConfigured ? t.allWithCloud : t.all} value={all} onChange={setAll} />
      <Btn
        testID="consent-accept"
        label={t.accept}
        disabled={!ok}
        onPress={async () => {
          const now = new Date();
          if (cloudConfigured) saveCloudConsent(c.cloud, c.abroad, now);
          await setProfile({
            ...profile,
            consent: { terms: c.terms, privacy: c.privacy, sensitive: c.sensitive, analytics: false, at: now.toISOString() },
          });
          router.replace('/signin');
        }}
      />
    </PaperSheet>
  );
}

const s = StyleSheet.create({
  read: { minHeight: 44, justifyContent: 'center', marginLeft: 26 + space.md, marginTop: -space.sm },
  readText: { fontFamily: fonts.bold, fontSize: font.md, color: colors.primary, textDecorationLine: 'underline' },
});

// Нэвтрэх сонголт: Google (үүлэнд хадгалах) эсвэл нэвтрэхгүйгээр турших (зөвхөн энэ утсан дээр).
// Supabase холбогдоогүй үед Google товч зочин замаар зөөлөн чиглүүлнэ.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PaperSheet } from '../src/components/PaperSheet';
import { Btn, Card, H2, P } from '../src/components/ui';
import { avatarText } from '../src/content';
import { currentUserAgent, detectInAppBrowser, IN_APP_BROWSER_NAMES } from '../src/cloud/inAppBrowser';
import { useAccount } from '../src/state/account';
import { colors, font, fonts, radius, space } from '../src/theme';

import { fmt } from '../src/components/avatarUi';

export default function SignIn() {
  const router = useRouter();
  const configured = useAccount((s) => s.cloudConfigured);
  const testMode = useAccount((s) => s.testMode);
  const startGuest = useAccount((s) => s.startGuest);
  const [note, setNote] = useState(false);
  const [copied, setCopied] = useState(false);
  const t = avatarText.signin;
  const ib = avatarText.inAppBrowser;
  const inApp = detectInAppBrowser(currentUserAgent());

  const guest = async () => {
    await startGuest();
    router.replace('/create');
  };

  const copyLink = async () => {
    const g = globalThis as { location?: { href?: string }; navigator?: { clipboard?: { writeText(v: string): Promise<void> } } };
    try {
      await g.navigator?.clipboard?.writeText(g.location?.href ?? '');
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const blocked = configured && inApp !== null;

  return (
    <PaperSheet title={t.title} draft>
      {testMode ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>{t.testModeBadge}</Text>
        </View>
      ) : null}
      <P>{t.text}</P>
      <P muted small>
        {t.privacyLine}
      </P>

      {blocked ? (
        <Card tone="support">
          <H2>{ib.title}</H2>
          <P>{inApp && inApp !== 'webview' ? fmt(ib.textNamed, { app: IN_APP_BROWSER_NAMES[inApp] }) : ib.textGeneric}</P>
          <P muted small>
            {ib.stepsTitle}
          </P>
          {ib.steps.map((st, i) => (
            <P key={st} small>
              {i + 1}. {st}
            </P>
          ))}
          <Btn kind="secondary" label={ib.copyLink} onPress={() => void copyLink()} />
          {copied ? <P small>{ib.copied}</P> : null}
          <P muted small>
            {ib.guestNote}
          </P>
          <Btn kind="ghost" label={ib.guest} onPress={() => void guest()} />
        </Card>
      ) : (
        <>
          <Btn
            testID="signin-google"
            label={t.google}
            onPress={() => {
              if (!configured) setNote(true);
              else router.push('/cloud-consent');
            }}
          />
          {note ? (
            <Card tone="soft">
              <P>{t.notConfigured}</P>
            </Card>
          ) : null}
          <Btn testID="signin-guest" kind={note ? 'primary' : 'secondary'} label={t.guest} onPress={() => void guest()} />
          <P muted small>
            {t.guestHint}
          </P>
        </>
      )}
    </PaperSheet>
  );
}

const s = StyleSheet.create({
  badge: { alignSelf: 'flex-start', backgroundColor: colors.plumSoft, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  badgeText: { color: colors.plumDark, fontFamily: fonts.bold, fontSize: font.sm },
});

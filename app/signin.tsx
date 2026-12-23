// Нэвтрэх дэлгэц (Тохиргооноос нээнэ): Google эсвэл нэвтрэхгүйгээр үргэлжлүүлэх. Эхний урсгалд гарахгүй (12/24).
// Supabase холбогдоогүй үед Google товч зочин замаар зөөлөн чиглүүлнэ.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useGoogleSignIn } from '../src/account/useGoogleSignIn';
import { PaperSheet } from '../src/components/PaperSheet';
import { SignInConsent } from '../src/components/SignInConsent';
import { Btn, Card, H2, P } from '../src/components/ui';
import { avatarText } from '../src/content';
import { currentUserAgent, detectInAppBrowser, IN_APP_BROWSER_NAMES } from '../src/cloud/inAppBrowser';
import { useAccount } from '../src/state/account';

import { fmt } from '../src/components/avatarUi';

export default function SignIn() {
  const router = useRouter();
  const configured = useAccount((s) => s.cloudConfigured);
  const startGuest = useAccount((s) => s.startGuest);
  const { start, busy, error } = useGoogleSignIn();
  const [note, setNote] = useState(false);
  const [copied, setCopied] = useState(false);
  const t = avatarText.signin;
  const ib = avatarText.inAppBrowser;
  const inApp = detectInAppBrowser(currentUserAgent());

  const guest = async () => {
    await startGuest();
    router.replace('/today');
  };

  const google = () => {
    if (configured) void start();
    else setNote(true);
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
    <PaperSheet title={t.title}>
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
          <Btn testID="signin-google" label={busy ? t.redirecting : error ? t.retry : t.google} disabled={busy} onPress={google} />
          <SignInConsent />
          {error ? (
            <Card tone="support">
              <P>{error === 'cancelled' ? t.cancelled : t.errorText}</P>
            </Card>
          ) : null}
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

// Нэвтрэх санал: дэлгэцийн доороос гарах жижиг цонх. Толгойн яаралтай товч, ард буй яриаг халхлахгүй.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PromptPlace } from '../account/signinPrompt';
import { canAskSignIn, markAsked, wasAsked } from '../account/signinPrompt';
import { useGoogleSignIn } from '../account/useGoogleSignIn';
import { localKv } from '../ai/prefs';
import { currentUserAgent, detectInAppBrowser } from '../cloud/inAppBrowser';
import { avatarText } from '../content';
import { useAccount } from '../state/account';
import { colors, layout, radius, space } from '../theme';
import { FadeIn } from './motion';
import { SignInConsent } from './SignInConsent';
import { Btn, H2, P } from './ui';

export function SignInSheet({ at, ready }: { at: PromptPlace; ready: boolean }) {
  const insets = useSafeAreaInsets();
  const accountReady = useAccount((s) => s.ready);
  const mode = useAccount((s) => s.mode);
  const cloudConfigured = useAccount((s) => s.cloudConfigured);
  const [closed, setClosed] = useState(() => wasAsked(at, localKv));
  const { start, busy, error } = useGoogleSignIn();
  const t = avatarText.signin;
  const inAppBrowser = detectInAppBrowser(currentUserAgent()) !== null;

  if (!ready || closed || !canAskSignIn({ ready: accountReady, mode, cloudConfigured, inAppBrowser })) return null;

  return (
    <View style={s.wrap} pointerEvents="box-none">
      <FadeIn>
        <View testID="signin-sheet" style={[s.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <H2>{t.title}</H2>
          <P small>{t.text}</P>
          {error ? <P small>{error === 'cancelled' ? t.cancelled : t.errorText}</P> : null}
          <Btn
            testID="signin-sheet-google"
            label={busy ? t.redirecting : error ? t.retry : t.google}
            disabled={busy}
            onPress={() => {
              markAsked(at, localKv);
              void start();
            }}
          />
          <SignInConsent />
          <Btn
            testID="signin-sheet-later"
            kind="ghost"
            label={t.later}
            onPress={() => {
              markAsked(at, localKv);
              setClosed(true);
            }}
          />
        </View>
      </FadeIn>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: layout.maxWidth + space.lg * 2,
    gap: space.sm,
    padding: space.lg,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: colors.borderDark,
  },
});

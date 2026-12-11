// Google-ээс буцах хуудас (вэб). Кодыг session болгож солиод цааш явна. UI-г frontend сайжруулна.
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Btn, P } from '../../src/components/ui';
import { avatarText } from '../../src/content';
import { ROUTES } from '../../src/screens/flows';
import { useAccount } from '../../src/state/account';
import { colors } from '../../src/theme';

export default function AuthCallback() {
  const router = useRouter();
  const finishSignIn = useAccount((s) => s.finishSignIn);
  const [failed, setFailed] = useState<'cancelled' | 'error' | null>(null);
  const started = useRef(false);
  const t = avatarText.signin;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const href = (globalThis as { location?: { href?: string } }).location?.href ?? '';
    void finishSignIn(href).then((res) => {
      if (res.ok) router.replace(ROUTES.today);
      else setFailed(res.error === 'cancelled' ? 'cancelled' : 'error');
    });
  }, [finishSignIn, router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg }}>
      {failed === null ? (
        <>
          <ActivityIndicator color={colors.primary} />
          <P>{t.returning}</P>
        </>
      ) : (
        <>
          <P>{failed === 'cancelled' ? t.cancelled : t.errorText}</P>
          <Btn label={t.retry} onPress={() => router.replace(ROUTES.today)} />
        </>
      )}
    </View>
  );
}

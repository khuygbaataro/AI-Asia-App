// 11 Яаралтай тусламж: зөвхөн 1800-2000. AI-гүй, интернэтгүй нээгдэнэ.
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { Btn, HotlineCard, P, Screen } from '../src/components/ui';
import { ui } from '../src/content';
import { useAccount } from '../src/state/account';

export default function Emergency() {
  const router = useRouter();
  const t = ui.emergency;
  const markCrisis = useAccount((s) => s.markCrisis);
  // Энэ дэлгэцийн дараа хэсэг хугацаанд эрдэнэ, гялбаа харуулахгүй (QUIET_AFTER_CRISIS_MS).
  useEffect(() => {
    markCrisis();
  }, [markCrisis]);
  return (
    <Screen instant title={t.title}>
      <P>{t.text}</P>
      <HotlineCard />
      <P muted small>
        {t.note}
      </P>
      <Btn kind="ghost" label={ui.organizations.emergencyLink} onPress={() => router.push('/organizations')} />
      <Btn
        kind="secondary"
        label={t.back}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    </Screen>
  );
}

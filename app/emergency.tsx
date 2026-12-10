// 11 Яаралтай тусламж: зөвхөн 1800-2000. AI-гүй, интернэтгүй нээгдэнэ.
import { useRouter } from 'expo-router';

import { Btn, HotlineCard, P, Screen } from '../src/components/ui';
import { ui } from '../src/content';

export default function Emergency() {
  const router = useRouter();
  const t = ui.emergency;
  return (
    <Screen title={t.title}>
      <P>{t.text}</P>
      <HotlineCard />
      <P muted small>
        {t.note}
      </P>
      <Btn
        kind="secondary"
        label={t.back}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    </Screen>
  );
}

// Танигдаагүй зам: үргэлж гарах товчтой (мухардал байхгүй).
import { useRouter } from 'expo-router';

import { Btn, P, Screen } from '../src/components/ui';
import { ui } from '../src/content';

export default function NotFound() {
  const router = useRouter();
  return (
    <Screen title={ui.notFound.title}>
      <P>{ui.notFound.text}</P>
      <Btn testID="notfound-home" label={ui.notFound.button} onPress={() => router.replace('/today')} />
    </Screen>
  );
}

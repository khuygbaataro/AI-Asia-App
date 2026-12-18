import { Redirect } from 'expo-router';

import { requiredRoute, ROUTES } from '../src/screens/flows';
import { useAccount } from '../src/state/account';
import { useApp } from '../src/state/store';

export default function Index() {
  const profile = useApp((s) => s.data.profile);
  const ready = useAccount((s) => s.ready);
  const mode = useAccount((s) => s.mode);
  return <Redirect href={requiredRoute(profile, ROUTES.today, { ready, mode }) ?? ROUTES.today} />;
}

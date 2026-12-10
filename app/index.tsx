import { Redirect } from 'expo-router';

import { requiredRoute, ROUTES } from '../src/screens/flows';
import { useApp } from '../src/state/store';

export default function Index() {
  const profile = useApp((s) => s.data.profile);
  return <Redirect href={requiredRoute(profile, ROUTES.today) ?? ROUTES.today} />;
}

// /admin: контентын админ панел (вэб). Эрхийг Supabase шалгана (supabase/migrations/0003_admin.sql).
import { useState } from 'react';
import { Platform } from 'react-native';

import { AdminApp } from '../src/admin/AdminApp';
import { createDemoAdminRepo, createSupabaseAdminRepo } from '../src/admin/repo';
import type { AdminRepo } from '../src/admin/repo';
import { createAdminStore } from '../src/admin/store';
import { chatbotUrl, cloudConfig } from '../src/cloud/config';
import { defaultStore } from '../src/db/localStorage';

function setup() {
  const kv = defaultStore();
  const web = Platform.OS === 'web' && typeof window !== 'undefined';
  // Туршилтын горим зөвхөн хөгжүүлэлтийн серверт: production build-д __DEV__ = false.
  const demo = __DEV__ && web && new URLSearchParams(window.location.search).has('demo');
  const config = web ? cloudConfig() : null;
  let repo: AdminRepo | null = null;
  if (demo) repo = createDemoAdminRepo(kv);
  else if (config) {
    repo = createSupabaseAdminRepo(config, kv, {
      href: window.location.href,
      origin: window.location.origin,
      clean: () => window.history.replaceState(null, '', '/admin'),
    }, chatbotUrl());
  }
  return { repo, demo, store: createAdminStore(repo, kv) };
}

export default function Admin() {
  const [{ repo, demo, store }] = useState(setup);
  return <AdminApp store={store} repo={repo} demo={demo} />;
}

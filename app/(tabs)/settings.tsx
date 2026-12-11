// Тохиргоо: бүх өгөгдөл устгах, dev-д жишээ өгөгдөл.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Btn, Card, H2, P, Screen } from '../../src/components/ui';
import { avatarText, ui } from '../../src/content';
import { deleteAllMyData } from '../../src/state/deleteAll';
import { useApp } from '../../src/state/store';

export default function Settings() {
  const router = useRouter();
  const loadSample = useApp((s) => s.loadSample);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const t = ui.settings;

  return (
    <Screen title={t.title} draft>
      <P muted>{t.storageNote}</P>

      <Card>
        {confirm ? (
          <>
            <H2>{t.deleteConfirmTitle}</H2>
            <P>{t.deleteConfirmText}</P>
            <Btn
              testID="delete-yes"
              kind="emergency"
              label={t.deleteYes}
              onPress={async () => {
                const res = await deleteAllMyData();
                if (res === 'deleted') router.replace('/welcome');
                else setMsg(avatarText.deleteAccount.error);
              }}
            />
            {msg ? <P>{msg}</P> : null}
            <Btn kind="secondary" label={t.deleteNo} onPress={() => setConfirm(false)} />
          </>
        ) : (
          <Btn testID="delete-all" kind="secondary" label={t.deleteAll} onPress={() => setConfirm(true)} />
        )}
      </Card>

      {__DEV__ ? (
        <Card>
          <H2>{t.devTitle}</H2>
          <Btn
            testID="load-sample"
            kind="secondary"
            label={t.loadSample}
            onPress={async () => {
              await loadSample(new Date());
              setMsg(t.sampleLoaded);
            }}
          />
          {msg ? <P>{msg}</P> : null}
        </Card>
      ) : null}
    </Screen>
  );
}

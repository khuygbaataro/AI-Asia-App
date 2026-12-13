// Тохиргоо: бүх өгөгдөл устгах, dev-д жишээ өгөгдөл.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useChatPref } from '../../src/ai/chatPrefs';
import { useAiPref } from '../../src/ai/prefs';
import { AiBadge } from '../../src/components/AiBadge';
import { Logo, Tagline } from '../../src/components/brand';
import { Breathe } from '../../src/components/motion';
import { Platform, View } from 'react-native';
import { Btn, Card, H2, P, Screen } from '../../src/components/ui';
import { avatarText, proText, ui } from '../../src/content';
import { PRO_ENABLED } from '../../src/pro/flag';
import { deleteAllMyData } from '../../src/state/deleteAll';
import { useApp } from '../../src/state/store';

export default function Settings() {
  const router = useRouter();
  const loadSample = useApp((s) => s.loadSample);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const t = ui.settings;
  const aiPref = useAiPref((s) => s.pref);
  const setAiPref = useAiPref((s) => s.setPref);
  const aiEnabled = aiPref === 'on';
  const chatPref = useChatPref((s) => s.pref);
  const setChatPref = useChatPref((s) => s.setPref);
  const chatOn = chatPref === 'on';

  return (
    <Screen title={t.title} draft>
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 8 }}>
        <Breathe>
          <Logo size={120} />
        </Breathe>
        <Tagline size={24} />
      </View>
      <P muted>{t.storageNote}</P>

      {PRO_ENABLED ? (
        <Card>
          <H2>{proText.entryCard.title}</H2>
          <P small muted>{proText.screen.settingsLink}</P>
          <Btn testID="settings-pro" kind="secondary" label={proText.screen.openPro} onPress={() => router.push('/pro')} />
          <Btn testID="settings-pro-manage" kind="ghost" label={proText.manage.title} onPress={() => router.push('/pro/manage')} />
        </Card>
      ) : null}

      <Btn testID="settings-orgs" kind="secondary" label={ui.organizations.settingsLink} onPress={() => router.push('/organizations')} />

      <Card>
        <H2>{ui.ai.settingsTitle}</H2>
        <AiBadge label={false} />
        <P>{ui.ai.settingsText}</P>
        <P small muted>
          {ui.ai.settingsPrivacy}
        </P>
        <P small>{aiEnabled ? ui.ai.settingsOn : aiPref === 'off' ? ui.ai.settingsOff : ui.ai.settingsUnset}</P>
        <Btn
          testID="settings-ai-toggle"
          kind="secondary"
          label={aiEnabled ? ui.ai.turnOff : ui.ai.turnOn}
          onPress={() => setAiPref(aiEnabled ? 'off' : 'on')}
        />
      </Card>

      {Platform.OS === 'web' ? (
        <Card>
          <H2>{ui.chat.settingsTitle}</H2>
          <AiBadge label={false} />
          <P>{ui.chat.settingsText}</P>
          <P small>{chatOn ? ui.chat.settingsOn : ui.chat.settingsOff}</P>
          <Btn
            testID="settings-chat-toggle"
            kind="secondary"
            label={chatOn ? ui.chat.turnOff : ui.chat.turnOn}
            onPress={() => {
              if (chatOn) {
                setChatPref('off');
              } else {
                // Асаахдаа зөвшөөрлийн картыг дахин харуулна (чат дэлгэц дээр).
                setChatPref('unset');
                router.push('/chat');
              }
            }}
          />
        </Card>
      ) : null}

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

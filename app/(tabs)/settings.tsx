// Тохиргоо: AI, нөхцөл ба нууцлал, мэдээллээ устгуулах хүсэлт, dev-д жишээ өгөгдөл.
// «Бүх өгөгдлөө устгах» товчийг туршилтын үед хассан (MOM #11, D11-09). Логик нь src/state/deleteAll.ts-д хэвээр.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useChatPref } from '../../src/ai/chatPrefs';
import { useAiPref } from '../../src/ai/prefs';
import { AiBadge } from '../../src/components/AiBadge';
import { MyAmar } from '../../src/components/Amar';
import { fmt } from '../../src/components/avatarUi';
import { Tagline } from '../../src/components/brand';
import { Linking, Platform, View } from 'react-native';
import { Btn, Card, H2, P, Screen } from '../../src/components/ui';
import { legal, proText, ui } from '../../src/content';
import { PRO_ENABLED } from '../../src/pro/flag';
import { useApp } from '../../src/state/store';

export default function Settings() {
  const router = useRouter();
  const loadSample = useApp((s) => s.loadSample);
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
        <MyAmar size={130} />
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
        <H2>{t.legalTitle}</H2>
        <Btn testID="settings-terms" kind="secondary" label={legal.docs.terms.heading} onPress={() => router.push('/legal/terms')} />
        <Btn testID="settings-privacy" kind="secondary" label={legal.docs.privacy.heading} onPress={() => router.push('/legal/privacy')} />
      </Card>

      <Card>
        <H2>{t.dataTitle}</H2>
        <P small>{fmt(t.dataText, { email: legal.contactEmail })}</P>
        <Btn testID="settings-data-mail" kind="ghost" label={t.dataButton} onPress={() => void Linking.openURL(`mailto:${legal.contactEmail}`)} />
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

// Тохиргоо: бүртгэл (гарах / нэвтрэх), чат, дуугаар бичих, нөхцөл ба нууцлал, мэдээллээ устгуулах хүсэлт, dev-д жишээ өгөгдөл.
// «Бүх өгөгдлөө устгах» товчийг туршилтын үед хассан (MOM #11, D11-09). Логик нь src/state/deleteAll.ts-д хэвээр.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useChatPref } from '../../src/ai/chatPrefs';
import { useVoicePref, voiceSupported } from '../../src/ai/voice';
import { AiBadge } from '../../src/components/AiBadge';
import { MyAmar } from '../../src/components/Amar';
import { fmt } from '../../src/components/avatarUi';
import { Tagline } from '../../src/components/brand';
import { Linking, Platform, View } from 'react-native';
import { Btn, Card, H2, P, Screen } from '../../src/components/ui';
import { legal, proText, ui } from '../../src/content';
import { useContentVersion } from '../../src/content/live';
import { PRO_ENABLED } from '../../src/pro/flag';
import { useAccount } from '../../src/state/account';
import { useApp } from '../../src/state/store';
import { usage } from '../../src/usage';

/** Нэвтэрсэн бол «Гарах» (баталгаажуулж асууна), зочин бол «Нэвтрэх». Гарсны дараа app/_layout.tsx /signin руу шилжүүлнэ. */
function AccountCard() {
  const router = useRouter();
  const mode = useAccount((s) => s.mode);
  const configured = useAccount((s) => s.cloudConfigured);
  const signOut = useAccount((s) => s.signOut);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = ui.settings.account;

  if (!configured || mode === 'none') return null;

  if (mode === 'local') {
    return (
      <Card>
        <H2>{t.title}</H2>
        <P small>{t.guest}</P>
        <Btn testID="settings-signin" kind="secondary" label={t.signIn} onPress={() => router.push('/signin')} />
      </Card>
    );
  }

  const leave = async () => {
    setBusy(true);
    try {
      await signOut();
    } finally {
      // Таб санах ойд үлддэг: дараагийн нэвтрэлтэд асуулт нээлттэй үлдэхгүй.
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <Card>
      <H2>{asking ? t.confirmTitle : t.title}</H2>
      {asking ? (
        <>
          <P small>{t.confirmText}</P>
          <P small>{t.confirmShared}</P>
          <Btn testID="settings-signout-yes" label={busy ? t.signingOut : t.confirmYes} disabled={busy} onPress={() => void leave()} />
          <Btn testID="settings-signout-no" kind="ghost" label={t.confirmNo} disabled={busy} onPress={() => setAsking(false)} />
        </>
      ) : (
        <>
          <P small>{t.signedIn}</P>
          <Btn testID="settings-signout" kind="secondary" label={t.signOut} onPress={() => setAsking(true)} />
        </>
      )}
    </Card>
  );
}

/** Нэргүй тооллого: юу тоолдгийг хэлж, унтраах боломж өгнө. */
function UsageCard() {
  const [off, setOff] = useState(usage.isOff);
  const t = ui.settings.usage;
  return (
    <Card>
      <H2>{t.title}</H2>
      <P small>{t.text}</P>
      <P small>{off ? t.off : t.on}</P>
      <Btn
        testID="settings-usage-toggle"
        kind="secondary"
        label={off ? t.turnOn : t.turnOff}
        onPress={() => {
          usage.setOff(!off);
          setOff(!off);
        }}
      />
    </Card>
  );
}

export default function Settings() {
  useContentVersion();
  const router = useRouter();
  const loadSample = useApp((s) => s.loadSample);
  const [msg, setMsg] = useState<string | null>(null);
  const t = ui.settings;
  const voiceOn = useVoicePref((s) => s.pref) === 'on';
  const setVoicePref = useVoicePref((s) => s.setPref);
  const chatPref = useChatPref((s) => s.pref);
  const setChatPref = useChatPref((s) => s.setPref);
  const chatOn = chatPref === 'on';

  return (
    <Screen title={t.title}>
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 8 }}>
        <MyAmar size={130} />
        <Tagline size={24} />
      </View>
      <P muted>{t.storageNote}</P>
      {Platform.OS === 'web' ? <P muted>{t.offlineNote}</P> : null}

      <AccountCard />

      {PRO_ENABLED ? (
        <Card>
          <H2>{proText.entryCard.title}</H2>
          <P small muted>{proText.screen.settingsLink}</P>
          <Btn testID="settings-pro" kind="secondary" label={proText.screen.openPro} onPress={() => router.push('/pro')} />
          <Btn testID="settings-pro-manage" kind="ghost" label={proText.manage.title} onPress={() => router.push('/pro/manage')} />
        </Card>
      ) : null}

      <Btn testID="settings-orgs" kind="secondary" label={ui.organizations.settingsLink} onPress={() => router.push('/organizations')} />

      {Platform.OS === 'web' ? (
        <Card>
          <H2>{ui.chat.settingsTitle}</H2>
          <AiBadge />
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

      {voiceSupported() ? (
        <Card>
          <H2>{ui.journal.voice.settingsTitle}</H2>
          <AiBadge />
          <P>{ui.journal.voice.settingsText}</P>
          <P small>{voiceOn ? ui.journal.voice.settingsOn : ui.journal.voice.settingsOff}</P>
          <Btn
            testID="settings-voice-toggle"
            kind="secondary"
            label={voiceOn ? ui.journal.voice.turnOff : ui.journal.voice.turnOn}
            // Асаахдаа зөвшөөрлийн тайлбарыг тэмдэглэлийн дэлгэц дээр харуулна.
            onPress={() => (voiceOn ? setVoicePref('off') : router.push('/journal'))}
          />
        </Card>
      ) : null}

      {Platform.OS === 'web' ? <UsageCard /> : null}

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

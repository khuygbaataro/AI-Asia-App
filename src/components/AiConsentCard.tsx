// Нэг удаагийн AI зөвшөөрөл. Зөвшөөрөх хүртэл AI руу юу ч илгээхгүй.
import { useAiPref } from '../ai/prefs';
import { ui } from '../content';
import { AiBadge } from './AiBadge';
import { Btn, Card, H2, P } from './ui';

export function AiConsentCard({ onAccept }: { onAccept?: () => void }) {
  const setPref = useAiPref((s) => s.setPref);
  return (
    <Card tone="soft">
      <AiBadge />
      <H2>{ui.ai.consentTitle}</H2>
      <P small>{ui.ai.consentText}</P>
      <Btn
        testID="ai-consent-accept"
        kind="secondary"
        label={ui.ai.consentAccept}
        onPress={() => {
          setPref('on');
          onAccept?.();
        }}
      />
      <Btn testID="ai-consent-decline" kind="ghost" label={ui.ai.consentDecline} onPress={() => setPref('off')} />
    </Card>
  );
}

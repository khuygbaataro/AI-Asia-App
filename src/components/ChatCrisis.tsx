// Чатын crisis / нам гүм үеийн харагдац: 1800-2000 карт + яаралтай дэлгэцийн товч.
// Hook-гүй цэвэр компонент (тестэд шууд задалж шалгана). Интернэтгүй ажиллана.
import { View } from 'react-native';

import { ui } from '../content';
import { Btn, Card, H2, HotlineCard, P } from './ui';

export function ChatCrisisView({ crisis, onEmergency }: { crisis: boolean; onEmergency: () => void }) {
  const t = ui.chat;
  return (
    <View style={{ gap: 12 }} testID="chat-crisis">
      <Card tone="support">
        <H2>{crisis ? t.crisisTitle : t.title}</H2>
        <P>{crisis ? t.crisisText : t.quiet}</P>
      </Card>
      <HotlineCard />
      <Btn testID="chat-to-emergency" kind="secondary" label={t.toEmergency} onPress={onEmergency} />
    </View>
  );
}

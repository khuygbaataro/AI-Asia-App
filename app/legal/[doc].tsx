// Үйлчилгээний нөхцөл, нууцлалын бодлого. Зөвшөөрөхөөс өмнө ч нээгдэнэ. Текст content/draft/legal.json-оос үг үсгээр.
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { fmt } from '../../src/components/avatarUi';
import { Btn, Card, P, Screen } from '../../src/components/ui';
import { legal, ui } from '../../src/content';
import type { LegalBlock, LegalId } from '../../src/content';
import { colors, font, fonts, space } from '../../src/theme';

function Block({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case 'h1':
      return (
        <Text accessibilityRole="header" style={s.h1}>
          {block.text}
        </Text>
      );
    case 'h2':
      return (
        <Text accessibilityRole="header" style={s.h2}>
          {block.text}
        </Text>
      );
    case 'li':
      return (
        <View style={s.li}>
          <View style={s.dot} />
          <Text style={s.liText}>{block.text}</Text>
        </View>
      );
    case 'warn': {
      const [head, ...rest] = block.text.split('\n');
      return (
        <Card tone="support">
          <Text style={s.h2}>{head}</Text>
          {rest.map((line) => (
            <P key={line}>{line}</P>
          ))}
        </Card>
      );
    }
    case 'meta':
      return (
        <P muted small>
          {block.text}
        </P>
      );
    default:
      return <P>{block.text}</P>;
  }
}

export default function Legal() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  if (doc !== 'terms' && doc !== 'privacy') return <Redirect href="/" />;
  const id: LegalId = doc;
  const other: LegalId = id === 'terms' ? 'privacy' : 'terms';
  const d = legal.docs[id];
  return (
    <Screen title={d.heading}>
      <P muted small>
        {fmt(ui.legal.version, { date: d.version ?? legal.version })}
      </P>
      <Text style={s.title}>{d.title}</Text>
      {d.blocks.map((b, i) => (
        <Block key={`${id}-${i}`} block={b} />
      ))}
      <Btn kind="secondary" label={other === 'terms' ? ui.legal.toTerms : ui.legal.toPrivacy} onPress={() => router.replace(`/legal/${other}`)} />
      <Btn testID="legal-back" label={ui.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: font.md, lineHeight: 25, color: colors.heading },
  h1: { fontFamily: fonts.black, fontSize: font.lg, lineHeight: 27, color: colors.heading, marginTop: space.lg },
  h2: { fontFamily: fonts.bold, fontSize: font.md, lineHeight: 25, color: colors.heading, marginTop: space.sm },
  li: { flexDirection: 'row', gap: space.md, paddingLeft: space.xs },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.active, marginTop: 10 },
  liText: { flex: 1, fontFamily: fonts.body, fontSize: font.md, lineHeight: 27, color: colors.text },
});

// Тест засварлагч. Стандарт тест: зөвхөн нэр, заавар, асуултын бичвэр, асаах/унтраах.
// Админ нэмсэн тест: бүгдийг засна, харин сэтгэл зүйч шалгасныг баталгаажуулж байж асаана.
import { useState } from 'react';
import { Text, View } from 'react-native';

import type { AppTest, Level } from '../content';
import { BLOCKED_TESTS, isBuiltInTest, isSafetyItem, scoreRange } from '../content/overrides';
import * as edit from './edit';
import { EditorHead, ListHead, Num, s, Split } from './editors';
import { Box, Button, Card, Choice, Confirm, Field, fill, Hint, IconButton, Line, ListItem, Movers, Pill, t, Toggle, useWide } from './parts';

const LEVELS: Level[] = ['low', 'mid', 'high'];
const questionCount = (x: AppTest) => (x.items?.length ?? 0) + Object.values(x.sections ?? {}).reduce((n, sec) => n + sec.items.length, 0);
type Put = (x: AppTest) => void;

export function TestsEditor({ tests, onChange }: { tests: AppTest[]; onChange: (x: AppTest[]) => void }) {
  const [id, setId] = useState<string | null>(null);
  const [sorting, setSorting] = useState(false);
  const wide = useWide();
  const test = tests.find((x) => x.id === id) ?? (wide ? tests[0] : undefined);
  const put: Put = (next) => onChange(tests.map((x) => (x.id === next.id ? next : x)));
  const head = (
    <ListHead
      title={t.nav.tests}
      count={tests.length}
      reorder={{ on: sorting, set: setSorting }}
      add={{
        label: t.tests.add,
        testID: 'add-test',
        onPress: () => {
          const x = edit.newTest(edit.newId('test'));
          onChange([...tests, x]);
          setId(x.id);
        },
      }}
    />
  );
  const list = tests.map((x, i) => (
    <ListItem
      key={x.id}
      testID={`item-${x.id}`}
      title={x.name}
      meta={`${x.enabled ? t.common.on : t.common.off} · ${fill(t.tests.count, { n: questionCount(x) })}`}
      dim={!x.enabled}
      active={x.id === test?.id}
      onPress={() => setId(x.id)}
      right={sorting ? <Movers index={i} count={tests.length} name={x.name} onMove={(by) => onChange(edit.move(tests, i, by))} /> : null}
    />
  ));
  const blocked = test ? BLOCKED_TESTS.includes(test.id) : false;
  const unreviewed = test?.custom !== undefined && !test.custom.reviewed;
  const editor = test ? (
    <View key={test.id} style={{ gap: 16 }}>
      <EditorHead title={test.name || t.common.new}>
        <Pill tone={test.enabled ? 'on' : 'warn'} label={test.enabled ? t.common.on : t.common.off} />
        <Pill label={fill(t.tests.count, { n: questionCount(test) })} />
      </EditorHead>
      {isBuiltInTest(test.id) ? (
        <Box tone="warn">
          <Hint>{`${t.tests.builtIn} ${t.tests.resultTexts}`}</Hint>
        </Box>
      ) : null}
      <Card title={t.tests.about}>
        <Toggle
          testID="test-enabled"
          label={t.tests.enabled}
          value={test.enabled}
          disabled={blocked || unreviewed}
          hint={blocked ? t.tests.blocked : unreviewed ? t.tests.reviewedHint : undefined}
          onChange={(enabled) => put({ ...test, enabled })}
        />
        <Field testID="test-name" label={t.tests.name} value={test.name} onChange={(name) => put({ ...test, name })} />
        <Field testID="test-instruction" label={t.tests.instruction} multiline value={test.instruction} onChange={(instruction) => put({ ...test, instruction })} />
        <Field label={`${t.tests.period} (${t.common.optional})`} value={test.period ?? ''} onChange={(period) => put({ ...test, period })} />
      </Card>
      {edit.isCustom(test) ? <CustomTest test={test} put={put} /> : <BuiltInTest test={test} put={put} />}
      {test.custom ? (
        <View style={s.end}>
          <Confirm
            label={t.tests.remove}
            ask={t.tests.removeAsk}
            onYes={() => {
              onChange(tests.filter((x) => x.id !== test.id));
              setId(null);
            }}
          />
        </View>
      ) : null}
    </View>
  ) : null;
  return <Split head={head} list={list} editor={editor} id={test?.id ?? null} onBack={() => setId(null)} />;
}

function BuiltInTest({ test, put }: { test: AppTest; put: Put }) {
  const group = (items: string[], section: string | null, set: (items: string[]) => void) =>
    items.map((q, i) => {
      const locked = isSafetyItem(test.id, section, i + 1);
      return (
        <Field
          key={`${section}-${i}`}
          testID={`q-${section ?? ''}${i + 1}`}
          label={`${fill(t.tests.question, { n: i + 1 })}${locked ? ` · ${t.common.locked}` : ''}`}
          multiline
          readOnly={locked}
          hint={locked ? t.tests.safetyItem : undefined}
          value={q}
          onChange={(v) => set(edit.replaceAt(items, i, v))}
        />
      );
    });
  return (
    <>
      {test.items ? <Card title={t.tests.questions}>{group(test.items, null, (items) => put({ ...test, items }))}</Card> : null}
      {Object.entries(test.sections ?? {}).map(([k, sec]) => {
        const set = (p: Partial<typeof sec>) => put({ ...test, sections: { ...test.sections, [k]: { ...sec, ...p } } });
        return (
          <Card key={k} title={sec.title || t.tests.questions}>
            <Field label={t.tests.name} value={sec.title} onChange={(title) => set({ title })} />
            {group(sec.items, k, (items) => set({ items }))}
          </Card>
        );
      })}
      <Card title={t.tests.options} right={<Pill label={t.common.locked} />}>
        <View style={{ gap: 8 }}>
          {test.options.map((o) => (
            <View key={o.v} style={s.row}>
              <Num n={o.v} />
              <View style={{ flex: 1 }}>
                <Hint>{o.t}</Hint>
              </View>
            </View>
          ))}
        </View>
      </Card>
    </>
  );
}

function CustomTest({ test, put }: { test: Parameters<typeof edit.setQuestion>[0]; put: Put }) {
  const range = scoreRange(test);
  const { levels, risky, reviewed } = test.custom;
  return (
    <>
      <Card title={t.tests.options} hint={t.tests.optionsHint}>
        <View style={{ gap: 8 }}>
          {test.options.map((o, i) => (
            <View key={o.v} style={s.row}>
              <Num n={o.v} />
              <View style={{ flex: 1 }}>
                <Field testID={`opt-${i}`} placeholder={`${t.tests.options} ${i + 1}`} value={o.t} onChange={(v) => put(edit.setOption(test, i, v))} />
              </View>
              <IconButton icon="close" label={`${t.common.remove}: ${o.t}`} disabled={test.options.length <= 2} onPress={() => put(edit.removeOption(test, i))} />
            </View>
          ))}
        </View>
        <Line>
          <Button icon="plus" label={t.tests.addOption} disabled={test.options.length >= 7} onPress={() => put(edit.addOption(test))} />
        </Line>
      </Card>

      <Card title={t.tests.questions} hint={t.tests.riskyHint}>
        {test.items.map((q, i) => {
          const n = i + 1;
          const marked = risky.find((r) => r.n === n)?.values ?? [];
          return (
            <Box key={n}>
              <View style={s.row}>
                <Text style={[s.label, { flex: 1 }]}>{fill(t.tests.question, { n })}</Text>
                <Movers index={i} count={test.items.length} name={String(n)} onMove={(by) => put(edit.moveQuestion(test, i, by))} />
                <IconButton icon="close" label={`${t.common.remove}: ${n}`} disabled={test.items.length <= 1} onPress={() => put(edit.removeQuestion(test, i))} />
              </View>
              <Field testID={`q-${n}`} placeholder={fill(t.tests.question, { n })} multiline value={q} onChange={(v) => put(edit.setQuestion(test, i, v))} />
              <Line>
                <Hint>{t.tests.risky}</Hint>
                {test.options.map((o) => (
                  <Choice
                    key={o.v}
                    testID={`risky-${n}-${o.v}`}
                    label={o.t || String(o.v)}
                    selected={marked.includes(o.v)}
                    onPress={() => put(edit.toggleRisky(test, n, o.v))}
                  />
                ))}
              </Line>
              <Toggle label={t.tests.reverse} value={(test.scoring.reverse ?? []).includes(n)} onChange={() => put(edit.toggleReverse(test, n))} />
            </Box>
          );
        })}
        <Line>
          <Button icon="plus" testID="add-question" label={t.tests.addQuestion} onPress={() => put(edit.addQuestion(test))} />
        </Line>
      </Card>

      <Card title={t.tests.levels} hint={fill(t.tests.levelsHint, range)}>
        {levels.map((l, i) => (
          <Box key={i}>
            <View style={s.row}>
              <Text style={s.label}>{fill(t.tests.level, { n: i + 1 })}</Text>
              <View style={{ flex: 1 }}>
                <Pill tone="on" label={`${l.min}–${l.max}`} />
              </View>
              <IconButton icon="close" label={`${t.common.remove}: ${l.label}`} disabled={levels.length <= 1} onPress={() => put(edit.removeLevel(test, i))} />
            </View>
            <View style={[s.row, { alignItems: 'flex-start' }]}>
              <View style={{ flex: 1 }}>
                <Field testID={`level-${i}`} label={t.tests.levelName} value={l.label} onChange={(label) => put(edit.setLevel(test, i, { label }))} />
              </View>
              {i < levels.length - 1 ? <LevelTo key={l.max} value={l.max} onDone={(max) => put(edit.setLevel(test, i, { max }))} /> : null}
            </View>
            <Field testID={`level-text-${i}`} label={t.tests.levelText} multiline value={l.text} onChange={(v) => put(edit.setLevel(test, i, { text: v }))} />
            <Line>
              <Hint>{t.tests.levelKind}</Hint>
              {LEVELS.map((k) => (
                <Choice key={k} label={t.tests[k]} selected={l.level === k} onPress={() => put(edit.setLevel(test, i, { level: k }))} />
              ))}
            </Line>
          </Box>
        ))}
        <Line>
          <Button icon="plus" label={t.tests.addLevel} disabled={levels.length > range.max - range.min} onPress={() => put(edit.addLevel(test))} />
        </Line>
      </Card>
      <Card title={t.tests.review}>
        <Toggle
          testID="test-reviewed"
          label={t.tests.reviewed}
          hint={t.tests.reviewedHint}
          value={reviewed}
          onChange={(v) => put({ ...test, enabled: v && test.enabled, custom: { ...test.custom, reviewed: v } })}
        />
      </Card>
    </>
  );
}

/** Бичиж дуустал (фокус гарах хүртэл) хилийг засахгүй: «12» гэж бичих зуур «1» дээр үсрэхгүй. */
function LevelTo({ value, onDone }: { value: number; onDone: (n: number) => void }) {
  const [v, setV] = useState(String(value));
  const finish = () => {
    if (v === '') setV(String(value));
    else if (Number(v) !== value) onDone(Number(v));
  };
  return (
    <View onBlur={finish}>
      <Field label={t.tests.levelTo} width={96} value={v} onChange={(x) => setV(x.replace(/\D/g, ''))} />
    </View>
  );
}

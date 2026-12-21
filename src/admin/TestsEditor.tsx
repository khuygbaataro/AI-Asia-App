// Тест засварлагч. Стандарт тест: зөвхөн нэр, заавар, асуултын бичвэр, асаах/унтраах.
// Админ нэмсэн тест: бүгдийг засна, харин сэтгэл зүйч шалгасныг баталгаажуулж байж асаана.
import { useState } from 'react';
import { View } from 'react-native';

import type { AppTest, Level } from '../content';
import { BLOCKED_TESTS, isBuiltInTest, isSafetyItem, scoreRange } from '../content/overrides';
import * as edit from './edit';
import { s, Split } from './editors';
import { Box, Button, Choice, Confirm, Field, fill, Hint, IconButton, Line, ListItem, Movers, Sub, t, Title, Toggle } from './parts';

const LEVELS: Level[] = ['low', 'mid', 'high'];
const questionCount = (x: AppTest) => (x.items?.length ?? 0) + Object.values(x.sections ?? {}).reduce((n, sec) => n + sec.items.length, 0);
type Put = (x: AppTest) => void;

export function TestsEditor({ tests, onChange }: { tests: AppTest[]; onChange: (x: AppTest[]) => void }) {
  const [id, setId] = useState<string | null>(null);
  const test = tests.find((x) => x.id === id);
  const put: Put = (next) => onChange(tests.map((x) => (x.id === next.id ? next : x)));
  const list = (
    <>
      <Button
        kind="primary"
        testID="add-test"
        label={t.tests.add}
        onPress={() => {
          const x = edit.newTest(edit.newId('test'));
          onChange([...tests, x]);
          setId(x.id);
        }}
      />
      {tests.map((x, i) => (
        <ListItem
          key={x.id}
          testID={`item-${x.id}`}
          title={x.name}
          meta={`${x.enabled ? t.common.on : t.common.off} · ${fill(t.tests.count, { n: questionCount(x) })}`}
          dim={!x.enabled}
          active={x.id === id}
          onPress={() => setId(x.id)}
          right={<Movers index={i} count={tests.length} name={x.name} onMove={(by) => onChange(edit.move(tests, i, by))} />}
        />
      ))}
    </>
  );
  const blocked = test ? BLOCKED_TESTS.includes(test.id) : false;
  const editor = test ? (
    <View key={test.id} style={{ gap: 12 }}>
      <Title>{test.name || t.common.new}</Title>
      {isBuiltInTest(test.id) ? (
        <Box tone="warn">
          <Hint>{t.tests.builtIn}</Hint>
          <Hint>{t.tests.resultTexts}</Hint>
        </Box>
      ) : null}
      <Toggle
        testID="test-enabled"
        label={t.tests.enabled}
        value={test.enabled}
        disabled={blocked || (test.custom !== undefined && !test.custom.reviewed)}
        hint={blocked ? t.tests.blocked : test.custom && !test.custom.reviewed ? t.tests.reviewedHint : undefined}
        onChange={(enabled) => put({ ...test, enabled })}
      />
      <Field testID="test-name" label={t.tests.name} value={test.name} onChange={(name) => put({ ...test, name })} />
      <Field testID="test-instruction" label={t.tests.instruction} multiline value={test.instruction} onChange={(instruction) => put({ ...test, instruction })} />
      <Field label={`${t.tests.period} (${t.common.optional})`} value={test.period ?? ''} onChange={(period) => put({ ...test, period })} />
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
  return <Split list={list} editor={editor} open={Boolean(test)} onBack={() => setId(null)} />;
}

function BuiltInTest({ test, put }: { test: AppTest; put: Put }) {
  const group = (items: string[], section: string | null, set: (items: string[]) => void) =>
    items.map((q, i) => {
      const locked = isSafetyItem(test.id, section, i + 1);
      return (
        <Field
          key={`${section}-${i}`}
          testID={`q-${section ?? ''}${i + 1}`}
          label={`${i + 1}${locked ? ` · ${t.common.locked}` : ''}`}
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
      <Sub>{t.tests.questions}</Sub>
      {test.items ? group(test.items, null, (items) => put({ ...test, items })) : null}
      {Object.entries(test.sections ?? {}).map(([k, sec]) => {
        const set = (p: Partial<typeof sec>) => put({ ...test, sections: { ...test.sections, [k]: { ...sec, ...p } } });
        return (
          <Box key={k}>
            <Field label={t.tests.name} value={sec.title} onChange={(title) => set({ title })} />
            {group(sec.items, k, (items) => set({ items }))}
          </Box>
        );
      })}
      <Sub>{`${t.tests.options} · ${t.common.locked}`}</Sub>
      {test.options.map((o) => (
        <Hint key={o.v}>{`${o.v}: ${o.t}`}</Hint>
      ))}
    </>
  );
}

function CustomTest({ test, put }: { test: Parameters<typeof edit.setQuestion>[0]; put: Put }) {
  const range = scoreRange(test);
  const { levels, risky, reviewed } = test.custom;
  return (
    <>
      <Sub>{t.tests.options}</Sub>
      <Hint>{t.tests.optionsHint}</Hint>
      {test.options.map((o, i) => (
        <View key={o.v} style={s.row}>
          <Hint>{String(o.v)}</Hint>
          <View style={{ flex: 1 }}>
            <Field testID={`opt-${i}`} placeholder={`${t.tests.options} ${i + 1}`} value={o.t} onChange={(v) => put(edit.setOption(test, i, v))} />
          </View>
          <IconButton icon="✕" label={`${t.common.remove}: ${o.t}`} disabled={test.options.length <= 2} onPress={() => put(edit.removeOption(test, i))} />
        </View>
      ))}
      <Line>
        <Button label={t.tests.addOption} disabled={test.options.length >= 7} onPress={() => put(edit.addOption(test))} />
      </Line>

      <Sub>{t.tests.questions}</Sub>
      <Hint>{t.tests.riskyHint}</Hint>
      {test.items.map((q, i) => {
        const n = i + 1;
        const marked = risky.find((r) => r.n === n)?.values ?? [];
        return (
          <Box key={n}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Field testID={`q-${n}`} label={String(n)} multiline value={q} onChange={(v) => put(edit.setQuestion(test, i, v))} />
              </View>
              <Movers index={i} count={test.items.length} name={String(n)} onMove={(by) => put(edit.moveQuestion(test, i, by))} />
              <IconButton icon="✕" label={`${t.common.remove}: ${n}`} disabled={test.items.length <= 1} onPress={() => put(edit.removeQuestion(test, i))} />
            </View>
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
        <Button testID="add-question" label={t.tests.addQuestion} onPress={() => put(edit.addQuestion(test))} />
      </Line>

      <Sub>{t.tests.levels}</Sub>
      <Hint>{fill(t.tests.levelsHint, range)}</Hint>
      {levels.map((l, i) => (
        <Box key={i}>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Field testID={`level-${i}`} label={`${t.tests.levelName} (${l.min}–${l.max})`} value={l.label} onChange={(label) => put(edit.setLevel(test, i, { label }))} />
            </View>
            {i < levels.length - 1 ? <LevelTo key={l.max} value={l.max} onDone={(max) => put(edit.setLevel(test, i, { max }))} /> : null}
            <IconButton icon="✕" label={`${t.common.remove}: ${l.label}`} disabled={levels.length <= 1} onPress={() => put(edit.removeLevel(test, i))} />
          </View>
          <Line>
            <Hint>{t.tests.levelKind}</Hint>
            {LEVELS.map((k) => (
              <Choice key={k} label={t.tests[k]} selected={l.level === k} onPress={() => put(edit.setLevel(test, i, { level: k }))} />
            ))}
          </Line>
          <Field testID={`level-text-${i}`} label={t.tests.levelText} multiline value={l.text} onChange={(v) => put(edit.setLevel(test, i, { text: v }))} />
        </Box>
      ))}
      <Line>
        <Button label={t.tests.addLevel} disabled={levels.length > range.max - range.min} onPress={() => put(edit.addLevel(test))} />
      </Line>
      <Box tone="warn">
        <Toggle
          testID="test-reviewed"
          label={t.tests.reviewed}
          hint={t.tests.reviewedHint}
          value={reviewed}
          onChange={(v) => put({ ...test, enabled: v && test.enabled, custom: { ...test.custom, reviewed: v } })}
        />
      </Box>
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

// Контент засварлагчид: мэдрэмж, дасгал, байгууллага, бичвэр. Ноорог нь store-д; энд зөвхөн харуулах, засварын үйлдэл дуудах.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { FACE_IDS } from '../amar/faces';
import { MoodFace } from '../components/MoodFace';
import type { Exercise, Mood, Organization } from '../content';
import { editableTexts, isBuiltInMood, isHotlineOrg } from '../content/overrides';
import type { Library, Texts } from '../content/overrides';
import { colors, space } from '../theme';
import * as edit from './edit';
import { Box, Button, Choice, Field, fill, Hint, IconButton, Line, ListItem, Movers, Sub, t, Title, Toggle } from './parts';

export const WIDE = 1000;

/** Жагсаалт + засварлагч. Нарийн дэлгэцэд нэг нь л харагдана. */
export function Split({ list, editor, onBack, open }: { list: ReactNode; editor: ReactNode; open: boolean; onBack: () => void }) {
  const wide = useWindowDimensions().width >= WIDE;
  if (wide) {
    return (
      <View style={s.split}>
        <ScrollView style={s.list} contentContainerStyle={s.listIn}>{list}</ScrollView>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.editor}>{open ? editor : <Hint>{t.common.pick}</Hint>}</ScrollView>
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={open ? s.editor : s.listIn}>
      {open ? (
        <>
          <Line>
            <Button label={t.common.back} onPress={onBack} />
          </Line>
          {editor}
        </>
      ) : (
        list
      )}
    </ScrollView>
  );
}

const matches = (q: string, ...xs: (string | null | undefined)[]) => {
  const k = q.trim().toLowerCase();
  return !k || xs.some((x) => x?.toLowerCase().includes(k));
};

// ---------- Мэдрэмж ----------

/** Дөнгөж нэмсэн, хоосон мэдрэмжийг нуулгүй шууд авна. */
const isEmptyNew = (m: Mood) => !isBuiltInMood(m.id) && m.label.trim() === '' && m.exercises.length === 0;

export function MoodsEditor({ lib, onChange, openExercise }: { lib: Library; onChange: (l: Library) => void; openExercise: (id: string) => void }) {
  const [id, setId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [picking, setPicking] = useState(false);
  const mood = lib.moods.find((m) => m.id === id);
  const byId = new Map(lib.exercises.map((e) => [e.id, e]));
  const setMoods = (moods: Mood[]) => onChange({ ...lib, moods });
  const patch = (p: Partial<Mood>) => mood && setMoods(edit.patchById(lib.moods, mood.id, p));

  const list = (
    <>
      <Button
        kind="primary"
        testID="add-mood"
        label={t.moods.add}
        onPress={() => {
          const m = edit.newMood(edit.newId('mood'));
          setMoods([...lib.moods, m]);
          setId(m.id);
        }}
      />
      {lib.moods.map((m, i) => (
        <ListItem
          key={m.id}
          testID={`item-${m.id}`}
          title={m.label}
          meta={m.hidden ? t.common.hidden : fill(t.moods.count, { n: m.exercises.length })}
          dim={m.hidden}
          active={m.id === id}
          left={<MoodFace id={m.face ?? m.id} size={36} />}
          right={<Movers index={i} count={lib.moods.length} name={m.label} onMove={(by) => setMoods(edit.move(lib.moods, i, by))} />}
          onPress={() => {
            setId(m.id);
            setPicking(false);
          }}
        />
      ))}
    </>
  );

  const editor = mood ? (
    <>
      <Title>{mood.label || t.common.new}</Title>
      <Field testID="mood-label" label={t.moods.label} value={mood.label} onChange={(label) => patch({ label })} />
      <Sub>{t.moods.face}</Sub>
      <Line>
        {FACE_IDS.map((f) => (
          <Choice key={f} testID={`face-${f}`} label={f} selected={(mood.face ?? mood.id) === f} onPress={() => patch({ face: f === mood.id ? undefined : f })}>
            <MoodFace id={f} size={52} />
          </Choice>
        ))}
      </Line>
      <Sub>{t.moods.exercises}</Sub>
      <Hint>{t.moods.exercisesHint}</Hint>
      {mood.exercises.map((e, i) => {
        const name = byId.get(e)?.title ?? e;
        return (
          <ListItem
            key={e}
            title={`${i + 1}. ${name.trim() || t.common.untitled}`}
            meta={byId.get(e)?.method}
            onPress={() => openExercise(e)}
            right={
              <>
                <Movers index={i} count={mood.exercises.length} name={name} onMove={(by) => patch({ exercises: edit.move(mood.exercises, i, by) })} />
                <IconButton icon="✕" label={`${t.common.remove}: ${name}`} onPress={() => patch({ exercises: edit.removeAt(mood.exercises, i) })} />
              </>
            }
          />
        );
      })}
      <Line>
        <Button testID="pick-exercise" label={t.moods.addExercise} onPress={() => setPicking((v) => !v)} />
        <Button
          testID="write-exercise"
          label={t.moods.newExercise}
          onPress={() => {
            const e = edit.newExercise(edit.newId('ex'));
            onChange({ exercises: [...lib.exercises, e], moods: edit.patchById(lib.moods, mood.id, { exercises: [...mood.exercises, e.id] }) });
            openExercise(e.id);
          }}
        />
      </Line>
      {picking ? (
        <Box>
          <Field placeholder={t.common.search} value={q} onChange={setQ} />
          {lib.exercises
            .filter((e) => !mood.exercises.includes(e.id) && matches(q, e.title, e.steps))
            .slice(0, 12)
            .map((e) => (
              <ListItem
                key={e.id}
                testID={`pick-${e.id}`}
                title={`＋ ${e.title.trim() || t.common.untitled}`}
                meta={e.steps.slice(0, 110)}
                onPress={() => patch({ exercises: [...mood.exercises, e.id] })}
              />
            ))}
        </Box>
      ) : null}
      <View style={s.end}>
        {mood.hidden ? (
          <Button label={t.common.restore} testID="mood-restore" onPress={() => patch({ hidden: undefined })} />
        ) : (
          <>
            <Hint>{t.moods.removeHint}</Hint>
            <Button
              kind="danger"
              label={t.moods.remove}
              testID="mood-hide"
              onPress={() => (isEmptyNew(mood) ? setMoods(lib.moods.filter((m) => m.id !== mood.id)) : patch({ hidden: true }))}
            />
          </>
        )}
      </View>
    </>
  ) : null;
  return <Split list={list} editor={editor} open={Boolean(mood)} onBack={() => setId(null)} />;
}

// ---------- Дасгал ----------

export function ExercisesEditor({ lib, onChange, id, setId }: { lib: Library; onChange: (l: Library) => void; id: string | null; setId: (id: string | null) => void }) {
  const [q, setQ] = useState('');
  const usedBy = (e: string) => lib.moods.filter((m) => m.exercises.includes(e));
  const ex = lib.exercises.find((e) => e.id === id);
  const patch = (p: Partial<Exercise>) => ex && onChange({ ...lib, exercises: edit.patchById(lib.exercises, ex.id, p) });
  const list = (
    <>
      <Button
        kind="primary"
        testID="add-exercise"
        label={t.exercises.add}
        onPress={() => {
          const e = edit.newExercise(edit.newId('ex'));
          onChange({ ...lib, exercises: [e, ...lib.exercises] });
          setId(e.id);
        }}
      />
      <Field placeholder={t.common.search} value={q} onChange={setQ} />
      {lib.exercises
        .filter((e) => matches(q, e.title, e.steps, e.method))
        .map((e) => (
          <ListItem
            key={e.id}
            title={e.title}
            meta={usedBy(e.id).map((m) => m.label).join(', ') || t.common.unused}
            active={e.id === id}
            onPress={() => setId(e.id)}
          />
        ))}
    </>
  );
  const used = ex ? usedBy(ex.id) : [];
  const editor = ex ? (
    <>
      <Title>{ex.title || t.common.new}</Title>
      <Field testID="ex-title" label={t.exercises.name} value={ex.title} onChange={(title) => patch({ title })} />
      <Field
        testID="ex-minutes"
        label={t.exercises.minutes}
        width={90}
        value={ex.minutes ? String(ex.minutes) : ''}
        onChange={(v) => patch({ minutes: Number(v.replace(/\D/g, '').slice(0, 2)) })}
      />
      <Field testID="ex-method" label={t.exercises.method} multiline value={ex.method} onChange={(method) => patch({ method })} />
      <Field testID="ex-steps" label={t.exercises.steps} hint={t.exercises.stepsHint} multiline value={ex.steps} onChange={(steps) => patch({ steps })} />
      <Field label={t.exercises.outcome} multiline value={ex.outcome ?? ''} onChange={(v) => patch({ outcome: v || null })} />
      <Sub>{t.exercises.usedIn}</Sub>
      <Hint>{used.map((m) => m.label).join(', ') || t.exercises.notUsed}</Hint>
      <View style={s.end}>
        {used.length > 0 ? (
          <Hint>{t.exercises.removeBlocked}</Hint>
        ) : (
          <Button
            kind="danger"
            label={t.exercises.remove}
            onPress={() => {
              onChange({ ...lib, exercises: lib.exercises.filter((e) => e.id !== ex.id) });
              setId(null);
            }}
          />
        )}
      </View>
    </>
  ) : null;
  return <Split list={list} editor={editor} open={Boolean(ex)} onBack={() => setId(null)} />;
}

// ---------- Байгууллага ----------

export function OrganizationsEditor({ list: orgs, onChange }: { list: Organization[]; onChange: (x: Organization[]) => void }) {
  const [id, setId] = useState<string | null>(null);
  const org = orgs.find((o) => o.id === id);
  const hotline = org ? isHotlineOrg(org.id) : false;
  const patch = (p: Partial<Organization>) => org && onChange(edit.patchById(orgs, org.id, p));
  const types = [...new Set([...orgs.map((o) => o.type), 'хувийн', 'их сургууль'])].filter(Boolean);
  /** Хоосон бол талбарыг бүрмөсөн авна. */
  const opt = (k: 'address' | 'hours' | 'website' | 'facebook') => (v: string) => patch({ [k]: v.trim() === '' ? undefined : v } as Partial<Organization>);
  const list = (
    <>
      <Button
        kind="primary"
        testID="add-org"
        label={t.organizations.add}
        onPress={() => {
          const o = edit.newOrganization(edit.newId('org'));
          onChange([...orgs, o]);
          setId(o.id);
        }}
      />
      {orgs.map((o, i) => (
        <ListItem
          key={o.id}
          testID={`item-${o.id}`}
          title={o.name}
          meta={[o.type, ...(o.phones ?? [])].join(' · ')}
          active={o.id === id}
          onPress={() => setId(o.id)}
          right={<Movers index={i} count={orgs.length} name={o.name} onMove={(by) => onChange(edit.move(orgs, i, by))} />}
        />
      ))}
    </>
  );
  const editor = org ? (
    <View key={org.id} style={{ gap: space.md }}>
      <Title>{org.name || t.common.new}</Title>
      {hotline ? (
        <Box tone="warn">
          <Hint>{t.organizations.hotline}</Hint>
        </Box>
      ) : null}
      <Field testID="org-name" label={t.organizations.name} value={org.name} onChange={(name) => patch({ name })} />
      <Sub>{t.organizations.type}</Sub>
      <Line>
        {types.map((x) => (
          <Choice key={x} label={x} selected={org.type === x} onPress={() => patch({ type: x })} />
        ))}
      </Line>
      <Field testID="org-description" label={t.organizations.description} multiline value={org.description} onChange={(description) => patch({ description })} />
      <Phones value={org.phones ?? []} readOnly={hotline} onChange={(phones) => patch({ phones })} />
      <Field label={t.organizations.address} multiline value={org.address ?? ''} onChange={opt('address')} />
      <Field label={t.organizations.city} value={org.city} onChange={(city) => patch({ city })} />
      <Field label={t.organizations.hours} value={org.hours ?? ''} onChange={opt('hours')} />
      <Field testID="org-website" label={t.organizations.website} placeholder="https://" value={org.website ?? ''} onChange={opt('website')} />
      <Field label={t.organizations.facebook} placeholder="https://" value={org.facebook ?? ''} onChange={opt('facebook')} />
      <Sub>{t.organizations.free}</Sub>
      <Line>
        <Choice label={t.organizations.freeYes} selected={org.free === true} onPress={() => patch({ free: true })} />
        <Choice label={t.organizations.freeNo} selected={org.free === false} onPress={() => patch({ free: false })} />
        <Choice label={t.organizations.freeUnknown} selected={org.free === null} onPress={() => patch({ free: null })} />
      </Line>
      {hotline ? null : (
        <Toggle label={t.organizations.showPhone} value={Boolean(org.teamList || org.verified)} onChange={(v) => patch({ teamList: v, verified: false })} />
      )}
      {org.teamList ? null : <Field label={t.organizations.source} placeholder="https://" value={org.sourceUrl} onChange={(sourceUrl) => patch({ sourceUrl })} />}
      {hotline ? null : (
        <View style={s.end}>
          <Button
            kind="danger"
            testID="org-remove"
            label={t.organizations.remove}
            onPress={() => {
              onChange(orgs.filter((o) => o.id !== org.id));
              setId(null);
            }}
          />
        </View>
      )}
    </View>
  ) : null;
  return <Split list={list} editor={editor} open={Boolean(org)} onBack={() => setId(null)} />;
}

/** Таслал бичих зуур бичвэр үсрэхгүйн тулд түүхий бичвэрийг өөртөө хадгална. */
function Phones({ value, onChange, readOnly }: { value: string[]; onChange: (v: string[]) => void; readOnly: boolean }) {
  const [raw, setRaw] = useState(value.join(', '));
  return (
    <Field
      testID="org-phones"
      label={t.organizations.phones}
      hint={readOnly ? undefined : t.organizations.phonesHint}
      readOnly={readOnly}
      value={raw}
      onChange={(v) => {
        setRaw(v);
        onChange(v.split(',').map((x) => x.trim()).filter(Boolean));
      }}
    />
  );
}

// ---------- Бичвэр ----------

const groupOf = (path: string) => path.split('.').slice(0, 2).join('.');
const GROUPS = [...new Set(editableTexts.map((x) => groupOf(x.path)))];
const groupName = (g: string) => (t.texts.groups as Record<string, string>)[g] ?? g;

export function TextsEditor({ texts, onChange }: { texts: Texts; onChange: (x: Texts) => void }) {
  const [group, setGroup] = useState<string>('ui.today');
  const [q, setQ] = useState('');
  const searching = q.trim() !== '';
  const shown = searching
    ? editableTexts.filter((x) => matches(q, x.value, texts[x.path])).slice(0, 60)
    : editableTexts.filter((x) => (group === 'changed' ? x.path in texts : groupOf(x.path) === group));
  const set = (path: string, original: string, v: string) => {
    const next = { ...texts };
    if (v === original) delete next[path];
    else next[path] = v;
    onChange(next);
  };
  const pick = (g: string) => {
    setQ('');
    setGroup(g);
  };
  const changed = Object.keys(texts).length;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.editor}>
      <Title>{t.nav.texts}</Title>
      <Hint>{t.texts.intro}</Hint>
      <Field testID="text-search" placeholder={t.common.search} value={q} onChange={setQ} />
      <Line>
        {changed > 0 ? <Choice label={`${t.texts.all} (${changed})`} selected={!searching && group === 'changed'} onPress={() => pick('changed')} /> : null}
        {GROUPS.map((g) => (
          <Choice key={g} label={groupName(g)} selected={!searching && group === g} onPress={() => pick(g)} />
        ))}
      </Line>
      {shown.length === 0 ? <Hint>{t.common.empty}</Hint> : null}
      {shown.map((x) => {
        const v = texts[x.path] ?? x.value;
        return (
          <View key={x.path} style={{ gap: space.xs }}>
            <Field
              testID={`text-${x.path}`}
              label={searching ? groupName(groupOf(x.path)) : undefined}
              placeholder={x.value}
              multiline={x.value.length > 60 || v.length > 60}
              value={v}
              onChange={(n) => set(x.path, x.value, n)}
            />
            {x.path in texts ? (
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Hint>{`${t.texts.original}: ${x.value}`}</Hint>
                </View>
                <Button label={t.texts.reset} onPress={() => set(x.path, x.value, x.value)} />
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

export const s = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  list: { width: 360, flexGrow: 0, borderRightWidth: 1, borderRightColor: colors.border },
  listIn: { padding: space.lg, gap: space.sm },
  editor: { padding: space.xl, gap: space.md, maxWidth: 760, width: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  end: { marginTop: space.lg, paddingTop: space.lg, gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'flex-start' },
});

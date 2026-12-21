// Контент засварлагчид: мэдрэмж, дасгал, байгууллага, бичвэр. Ноорог нь store-д; энд зөвхөн харуулах, засварын үйлдэл дуудах.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FACE_IDS } from '../amar/faces';
import { MoodFace } from '../components/MoodFace';
import type { Exercise, Mood, Organization } from '../content';
import { editableTexts, isBuiltInMood, isHotlineOrg } from '../content/overrides';
import type { Library, Texts } from '../content/overrides';
import { colors, fonts, moodTint, radius, space } from '../theme';
import * as edit from './edit';
import { Icon } from './icons';
import { Box, Button, Card, Choice, EDITOR_WIDTH, Field, fill, Hint, IconButton, Line, LIST_WIDTH, ListItem, Movers, Pair, Pill, t, Tile, Title, Toggle, useWide } from './parts';

/** Жагсаалтын толгой: нэр, тоо, нэмэх товч, доор нь хайлт, дараалал. */
export function ListHead({ title, count, add, reorder, children }: {
  title: string;
  count: number;
  add?: { label: string; testID: string; onPress: () => void };
  reorder?: { on: boolean; set: (v: boolean) => void };
  children?: ReactNode;
}) {
  return (
    <View style={s.listTop}>
      <View style={s.listHead}>
        <View style={s.listTitle}>
          <Text accessibilityRole="header" style={s.listName}>
            {title}
          </Text>
          <Pill label={String(count)} />
        </View>
        {add ? <Button kind="primary" icon="plus" label={t.common.add} a11y={add.label} testID={add.testID} onPress={add.onPress} /> : null}
      </View>
      {children}
      {reorder ? (
        <Line>
          <Button kind="quiet" testID="reorder" icon={reorder.on ? 'check' : 'sort'} label={reorder.on ? t.common.reorderDone : t.common.reorder} onPress={() => reorder.set(!reorder.on)} />
        </Line>
      ) : null}
    </View>
  );
}

/** Засварлагчийн толгой: зураг, нэр, төлөв. */
export function EditorHead({ title, left, children }: { title: string; left?: ReactNode; children?: ReactNode }) {
  return (
    <View style={s.head}>
      {left}
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <Title>{title}</Title>
        {children ? <Line>{children}</Line> : null}
      </View>
    </View>
  );
}

/** Жагсаалт + засварлагч. Нарийн дэлгэцэд нэг нь л харагдана. `id` солигдоход засварлагч дээрээсээ эхэлнэ. */
export function Split({ head, list, editor, onBack, id }: { head: ReactNode; list: ReactNode; editor: ReactNode; id: string | null; onBack: () => void }) {
  const wide = useWide();
  if (wide) {
    return (
      <View style={s.split}>
        <View style={s.list}>
          {head}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={s.listIn}>{list}</ScrollView>
        </View>
        <ScrollView key={id} style={{ flex: 1 }} contentContainerStyle={s.editor}>{id === null ? <Hint>{t.common.pick}</Hint> : editor}</ScrollView>
      </View>
    );
  }
  if (id === null) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.card }}>
        {head}
        <View style={s.listIn}>{list}</View>
      </ScrollView>
    );
  }
  return (
    <ScrollView key={id} style={{ flex: 1 }} contentContainerStyle={s.editorNarrow}>
      <Line>
        <Button kind="quiet" icon="back" label={t.common.back} onPress={onBack} />
      </Line>
      {editor}
    </ScrollView>
  );
}

const FaceBadge = ({ id, size }: { id: string; size: number }) => (
  <View style={[s.face, { width: size, height: size, borderRadius: size / 3.4, backgroundColor: moodTint[id] ?? colors.primarySoft }]}>
    <MoodFace id={id} size={size * 0.78} />
  </View>
);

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
  const [sorting, setSorting] = useState(false);
  const wide = useWide();
  const mood = lib.moods.find((m) => m.id === id) ?? (wide ? lib.moods[0] : undefined);
  const byId = new Map(lib.exercises.map((e) => [e.id, e]));
  const setMoods = (moods: Mood[]) => onChange({ ...lib, moods });
  const patch = (p: Partial<Mood>) => mood && setMoods(edit.patchById(lib.moods, mood.id, p));
  const pick = (next: string) => {
    setId(next);
    setPicking(false);
  };

  const head = (
    <ListHead
      title={t.nav.moods}
      count={lib.moods.filter((m) => !m.hidden).length}
      reorder={{ on: sorting, set: setSorting }}
      add={{
        label: t.moods.add,
        testID: 'add-mood',
        onPress: () => {
          const m = edit.newMood(edit.newId('mood'));
          setMoods([...lib.moods, m]);
          pick(m.id);
        },
      }}
    />
  );
  const list = lib.moods.map((m, i) => (
    <ListItem
      key={m.id}
      testID={`item-${m.id}`}
      title={m.label}
      meta={m.hidden ? t.common.hidden : fill(t.moods.count, { n: m.exercises.length })}
      dim={m.hidden}
      active={m.id === mood?.id}
      left={<FaceBadge id={m.face ?? m.id} size={44} />}
      right={sorting ? <Movers index={i} count={lib.moods.length} name={m.label} onMove={(by) => setMoods(edit.move(lib.moods, i, by))} /> : null}
      onPress={() => pick(m.id)}
    />
  ));

  const editor = mood ? (
    <>
      <EditorHead title={mood.label || t.common.new} left={<FaceBadge id={mood.face ?? mood.id} size={92} />}>
        <Pill tone={mood.hidden ? 'warn' : 'on'} label={mood.hidden ? t.common.hidden : t.common.on} />
        <Pill label={fill(t.moods.count, { n: mood.exercises.length })} />
      </EditorHead>
      <Card title={t.moods.look}>
        <Field testID="mood-label" label={t.moods.label} value={mood.label} onChange={(label) => patch({ label })} />
        <View style={{ gap: space.sm }}>
          <Text style={s.label}>{t.moods.face}</Text>
          <Line>
            {FACE_IDS.map((f) => (
              <Tile key={f} testID={`face-${f}`} label={f} tint={moodTint[f]} selected={(mood.face ?? mood.id) === f} onPress={() => patch({ face: f === mood.id ? undefined : f })}>
                <MoodFace id={f} size={58} />
              </Tile>
            ))}
          </Line>
        </View>
      </Card>
      <Card title={t.moods.exercises} hint={t.moods.exercisesHint}>
        {mood.exercises.length > 0 ? (
          <View style={s.rows}>
            {mood.exercises.map((e, i) => {
              const name = byId.get(e)?.title ?? e;
              return (
                <View key={e} style={i > 0 && s.rowLine}>
                  <ListItem
                    title={name}
                    meta={wide ? byId.get(e)?.method : undefined}
                    onPress={() => openExercise(e)}
                    left={<Num n={i + 1} />}
                    right={
                      <>
                        <Movers index={i} count={mood.exercises.length} name={name} onMove={(by) => patch({ exercises: edit.move(mood.exercises, i, by) })} />
                        <IconButton icon="close" label={`${t.common.remove}: ${name}`} onPress={() => patch({ exercises: edit.removeAt(mood.exercises, i) })} />
                      </>
                    }
                  />
                </View>
              );
            })}
          </View>
        ) : null}
        <Line>
          <Button testID="pick-exercise" icon={picking ? 'close' : 'plus'} label={t.moods.addExercise} onPress={() => setPicking((v) => !v)} />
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
            <Field icon="search" placeholder={t.common.search} value={q} onChange={setQ} />
            {lib.exercises
              .filter((e) => !mood.exercises.includes(e.id) && matches(q, e.title, e.steps))
              .slice(0, 12)
              .map((e) => (
                <ListItem
                  key={e.id}
                  testID={`pick-${e.id}`}
                  title={e.title}
                  meta={e.steps.slice(0, 110)}
                  left={<Icon name="plus" color={colors.primary} />}
                  onPress={() => patch({ exercises: [...mood.exercises, e.id] })}
                />
              ))}
          </Box>
        ) : null}
      </Card>
      <View style={s.end}>
        {mood.hidden ? (
          <Button label={t.common.restore} testID="mood-restore" onPress={() => patch({ hidden: undefined })} />
        ) : (
          <>
            <Button
              kind="danger"
              label={t.moods.remove}
              testID="mood-hide"
              onPress={() => (isEmptyNew(mood) ? setMoods(lib.moods.filter((m) => m.id !== mood.id)) : patch({ hidden: true }))}
            />
            <View style={s.endHint}>
              <Hint>{t.moods.removeHint}</Hint>
            </View>
          </>
        )}
      </View>
    </>
  ) : null;
  return <Split head={head} list={list} editor={editor} id={mood?.id ?? null} onBack={() => setId(null)} />;
}

// ---------- Дасгал ----------

export function ExercisesEditor({ lib, onChange, id, setId }: { lib: Library; onChange: (l: Library) => void; id: string | null; setId: (id: string | null) => void }) {
  const [q, setQ] = useState('');
  const wide = useWide();
  const usedBy = (e: string) => lib.moods.filter((m) => m.exercises.includes(e));
  const ex = lib.exercises.find((e) => e.id === id) ?? (wide ? lib.exercises[0] : undefined);
  const patch = (p: Partial<Exercise>) => ex && onChange({ ...lib, exercises: edit.patchById(lib.exercises, ex.id, p) });
  const head = (
    <ListHead
      title={t.nav.exercises}
      count={lib.exercises.length}
      add={{
        label: t.exercises.add,
        testID: 'add-exercise',
        onPress: () => {
          const e = edit.newExercise(edit.newId('ex'));
          setQ('');
          onChange({ ...lib, exercises: [e, ...lib.exercises] });
          setId(e.id);
        },
      }}
    >
      <Field icon="search" placeholder={t.common.search} value={q} onChange={setQ} />
    </ListHead>
  );
  const found = lib.exercises.filter((e) => matches(q, e.title, e.steps, e.method));
  const list = (
    <>
      {found.length === 0 ? (
        <View style={s.empty}>
          <Hint>{t.common.empty}</Hint>
        </View>
      ) : null}
      {found.map((e) => {
        const names = usedBy(e.id).map((m) => m.label).join(', ');
        return <ListItem key={e.id} title={e.title} meta={names || t.common.unused} dim={!names} active={e.id === ex?.id} onPress={() => setId(e.id)} />;
      })}
    </>
  );
  const used = ex ? usedBy(ex.id) : [];
  const editor = ex ? (
    <>
      <EditorHead title={ex.title || t.common.new}>
        {used.length > 0 ? used.map((m) => <Pill key={m.id} tone="on" label={m.label || t.common.untitled} />) : <Pill tone="warn" label={t.common.unused} />}
      </EditorHead>
      {used.length === 0 ? (
        <Box tone="warn">
          <Hint>{t.exercises.notUsed}</Hint>
        </Box>
      ) : null}
      <Card title={t.exercises.content}>
        <Field testID="ex-method" label={t.exercises.method} multiline value={ex.method} onChange={(method) => patch({ method })} />
        <Field testID="ex-steps" label={t.exercises.steps} hint={t.exercises.stepsHint} multiline value={ex.steps} onChange={(steps) => patch({ steps })} />
        <Field
          testID="ex-minutes"
          label={t.exercises.minutes}
          width={90}
          value={ex.minutes ? String(ex.minutes) : ''}
          onChange={(v) => patch({ minutes: Number(v.replace(/\D/g, '').slice(0, 2)) })}
        />
      </Card>
      <Card title={t.exercises.internal}>
        <Field testID="ex-title" label={t.exercises.name} value={ex.title} onChange={(title) => patch({ title })} />
        <Field label={t.exercises.outcome} multiline value={ex.outcome ?? ''} onChange={(v) => patch({ outcome: v || null })} />
      </Card>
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
  return <Split head={head} list={list} editor={editor} id={ex?.id ?? null} onBack={() => setId(null)} />;
}

// ---------- Байгууллага ----------

export function OrganizationsEditor({ list: orgs, onChange }: { list: Organization[]; onChange: (x: Organization[]) => void }) {
  const [id, setId] = useState<string | null>(null);
  const [sorting, setSorting] = useState(false);
  const wide = useWide();
  const org = orgs.find((o) => o.id === id) ?? (wide ? orgs[0] : undefined);
  const hotline = org ? isHotlineOrg(org.id) : false;
  const patch = (p: Partial<Organization>) => org && onChange(edit.patchById(orgs, org.id, p));
  const types = [...new Set([...orgs.map((o) => o.type), 'хувийн', 'их сургууль'])].filter(Boolean);
  /** Хоосон бол талбарыг бүрмөсөн авна. */
  const opt = (k: 'address' | 'hours' | 'website' | 'facebook') => (v: string) => patch({ [k]: v.trim() === '' ? undefined : v } as Partial<Organization>);
  const head = (
    <ListHead
      title={t.nav.organizations}
      count={orgs.length}
      reorder={{ on: sorting, set: setSorting }}
      add={{
        label: t.organizations.add,
        testID: 'add-org',
        onPress: () => {
          const o = edit.newOrganization(edit.newId('org'));
          onChange([...orgs, o]);
          setId(o.id);
        },
      }}
    />
  );
  const list = orgs.map((o, i) => (
    <ListItem
      key={o.id}
      testID={`item-${o.id}`}
      title={o.name}
      meta={[o.type, ...(o.phones ?? [])].filter(Boolean).join(' · ')}
      active={o.id === org?.id}
      onPress={() => setId(o.id)}
      right={
        sorting ? (
          <Movers index={i} count={orgs.length} name={o.name} onMove={(by) => onChange(edit.move(orgs, i, by))} />
        ) : isHotlineOrg(o.id) ? (
          <View style={{ paddingRight: space.md }}>
            <Icon name="lock" size={16} color={colors.muted} />
          </View>
        ) : null
      }
    />
  ));
  const editor = org ? (
    <View key={org.id} style={{ gap: space.lg }}>
      <EditorHead title={org.name || t.common.new}>
        {org.type ? <Pill tone="on" label={org.type} /> : null}
        {org.city ? <Pill label={org.city} /> : null}
      </EditorHead>
      {hotline ? (
        <Box tone="warn">
          <Hint>{t.organizations.hotline}</Hint>
        </Box>
      ) : null}
      <Card title={t.organizations.about}>
        <Field testID="org-name" label={t.organizations.name} value={org.name} onChange={(name) => patch({ name })} />
        <View style={{ gap: space.sm }}>
          <Text style={s.label}>{t.organizations.type}</Text>
          <Line>
            {types.map((x) => (
              <Choice key={x} label={x} selected={org.type === x} onPress={() => patch({ type: x })} />
            ))}
          </Line>
        </View>
        <Field testID="org-description" label={t.organizations.description} multiline value={org.description} onChange={(description) => patch({ description })} />
      </Card>
      <Card title={t.organizations.contact}>
        <Pair
          a={<Phones value={org.phones ?? []} readOnly={hotline} onChange={(phones) => patch({ phones })} />}
          b={<Field label={t.organizations.hours} value={org.hours ?? ''} onChange={opt('hours')} />}
        />
        <Pair
          a={<Field testID="org-website" label={t.organizations.website} placeholder="https://" value={org.website ?? ''} onChange={opt('website')} />}
          b={<Field label={t.organizations.facebook} placeholder="https://" value={org.facebook ?? ''} onChange={opt('facebook')} />}
        />
        <Field label={t.organizations.city} value={org.city} onChange={(city) => patch({ city })} />
        <Field label={t.organizations.address} multiline value={org.address ?? ''} onChange={opt('address')} />
      </Card>
      <Card title={t.organizations.display}>
        <View style={{ gap: space.sm }}>
          <Text style={s.label}>{t.organizations.free}</Text>
          <Line>
            <Choice label={t.organizations.freeYes} selected={org.free === true} onPress={() => patch({ free: true })} />
            <Choice label={t.organizations.freeNo} selected={org.free === false} onPress={() => patch({ free: false })} />
            <Choice label={t.organizations.freeUnknown} selected={org.free === null} onPress={() => patch({ free: null })} />
          </Line>
        </View>
        {hotline ? null : (
          <Toggle label={t.organizations.showPhone} value={Boolean(org.teamList || org.verified)} onChange={(v) => patch({ teamList: v, verified: false })} />
        )}
        {org.teamList ? null : <Field label={t.organizations.source} placeholder="https://" value={org.sourceUrl} onChange={(sourceUrl) => patch({ sourceUrl })} />}
      </Card>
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
  return <Split head={head} list={list} editor={editor} id={org?.id ?? null} onBack={() => setId(null)} />;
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
const COUNTS = new Map(GROUPS.map((g) => [g, editableTexts.filter((x) => groupOf(x.path) === g).length]));
const groupName = (g: string) => (g === 'changed' ? t.texts.all : ((t.texts.groups as Record<string, string>)[g] ?? g));

export function TextsEditor({ texts, onChange }: { texts: Texts; onChange: (x: Texts) => void }) {
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const group = picked ?? (wide ? 'ui.today' : null);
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
  const changed = Object.keys(texts).length;
  const head = (
    <ListHead title={t.nav.texts} count={editableTexts.length}>
      <Field icon="search" testID="text-search" placeholder={t.common.search} value={q} onChange={setQ} />
    </ListHead>
  );
  const groupRow = (g: string, n: number) => (
    <ListItem
      key={g}
      testID={`group-${g}`}
      title={groupName(g)}
      active={!searching && group === g}
      onPress={() => {
        setQ('');
        setPicked(g);
      }}
      right={
        <View style={{ paddingRight: space.md }}>
          <Pill tone={g === 'changed' ? 'warn' : undefined} label={String(n)} />
        </View>
      }
    />
  );
  const list = (
    <>
      {changed > 0 ? groupRow('changed', changed) : null}
      {GROUPS.map((g) => groupRow(g, COUNTS.get(g) ?? 0))}
    </>
  );
  const editor = (
    <>
      <EditorHead title={searching ? `${t.common.search}: ${q.trim()}` : groupName(group ?? '')} />
      {searching ? null : <Hint>{t.texts.intro}</Hint>}
      {shown.length === 0 ? <Hint>{t.common.empty}</Hint> : null}
      {shown.length > 0 ? (
        <Card>
          {shown.map((x) => {
            const v = texts[x.path] ?? x.value;
            return (
              <View key={x.path} style={{ gap: space.xs }}>
                <Field
                  testID={`text-${x.path}`}
                  label={searching || group === 'changed' ? groupName(groupOf(x.path)) : undefined}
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
                    <Button kind="quiet" label={t.texts.reset} onPress={() => set(x.path, x.value, x.value)} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      ) : null}
    </>
  );
  // Нарийн дэлгэц: хайлтын талбар алга болохгүйн тулд үр дүнг жагсаалтын оронд нь харуулна.
  if (searching && !wide) {
    return <Split head={head} list={<View style={{ gap: space.lg }}>{editor}</View>} editor={null} id={null} onBack={() => setQ('')} />;
  }
  return <Split head={head} list={list} editor={editor} id={searching ? 'search' : group} onBack={() => setPicked(null)} />;
}

/** Дугуй дотор дугаар. */
export const Num = ({ n }: { n: number }) => (
  <View style={s.num}>
    <Text style={s.numText}>{n}</Text>
  </View>
);

export const s = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  list: { width: LIST_WIDTH, backgroundColor: colors.card, borderRightWidth: 1, borderRightColor: colors.border },
  listTop: { gap: space.md, paddingTop: space.xl, paddingHorizontal: space.lg, paddingBottom: space.sm },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 42 },
  listTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  listName: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28, color: colors.heading },
  listIn: { paddingHorizontal: space.sm, paddingBottom: space.xxl, gap: 2 },
  empty: { paddingHorizontal: space.sm },
  editor: { padding: space.xl, paddingBottom: 48, gap: space.lg, maxWidth: EDITOR_WIDTH + 2 * space.xl, width: '100%', alignSelf: 'center' },
  editorNarrow: { padding: space.lg, paddingTop: space.sm, paddingBottom: 48, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 42 },
  face: { alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.heading },
  rows: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden' },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border },
  num: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  numText: { fontFamily: fonts.black, fontSize: 14, color: colors.heading },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  end: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  endHint: { flexGrow: 1, flexBasis: 260, flexShrink: 1 },
});

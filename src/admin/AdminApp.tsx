// Админ панел: нэвтрэлт → цэс → засварлагч → доод «Нийтлэх» мөр.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { validateSection } from '../content/overrides';
import type { SectionId } from '../content/overrides';
import { colors, font, fonts, radius, space } from '../theme';
import { changesOf } from './edit';
import { ExercisesEditor, MoodsEditor, OrganizationsEditor, TextsEditor, WIDE } from './editors';
import { Box, Button, Choice, Confirm, Field, fill, Hint, Line, ListItem, t, Title } from './parts';
import { AdminError } from './repo';
import type { AdminErrorCode, AdminRepo, AdminRow, HistoryRow, Role } from './repo';
import type { AdminStore } from './store';
import { TestsEditor } from './TestsEditor';

type Tab = 'moods' | 'exercises' | 'tests' | 'organizations' | 'texts' | 'history' | 'admins';
const TABS: Tab[] = ['moods', 'exercises', 'tests', 'organizations', 'texts', 'history', 'admins'];
const SECTION: Partial<Record<Tab, SectionId>> = {
  moods: 'library',
  exercises: 'library',
  tests: 'tests',
  organizations: 'organizations',
  texts: 'texts',
};

const errorText = (c: string) => (t.errors as Record<string, string>)[c] ?? c;
const codeOf = (e: unknown): AdminErrorCode => (e instanceof AdminError ? e.code : 'network');
const openApp = () => void Linking.openURL('/');

export function AdminApp({ store, repo, demo }: { store: AdminStore; repo: AdminRepo | null; demo: boolean }) {
  const phase = store((x) => x.phase);
  const start = store((x) => x.start);
  useEffect(() => {
    void start();
  }, [start]);
  if (phase !== 'ready' || !repo) return <Gate store={store} />;
  return <Panel store={store} repo={repo} demo={demo} />;
}

function Gate({ store }: { store: AdminStore }) {
  const { phase, email, start, signIn, signOut } = store();
  const [error, setError] = useState<AdminErrorCode | null>(null);
  const g = t.gate;
  if (phase === 'loading' || phase === 'ready') {
    return (
      <View style={s.gate}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={g.loading} />
      </View>
    );
  }
  const [title, body] = {
    signedOut: [g.signInTitle, g.signInText],
    denied: [g.deniedTitle, fill(g.deniedText, { email })],
    notConfigured: [g.notConfiguredTitle, g.notConfiguredText],
    notInstalled: [g.notInstalledTitle, g.notInstalledText],
    offline: [g.offlineTitle, g.offlineText],
  }[phase];
  return (
    <View style={s.gate}>
      <View style={s.gateCard}>
        <Title>{title}</Title>
        <Hint>{body}</Hint>
        {error ? <Hint>{errorText(error)}</Hint> : null}
        <Line>
          {phase === 'signedOut' ? <Button kind="primary" testID="admin-signin" label={g.signIn} onPress={() => void signIn().then(setError)} /> : null}
          {phase === 'denied' ? <Button kind="primary" label={g.otherAccount} onPress={() => void signOut()} /> : null}
          {phase === 'offline' || phase === 'notInstalled' ? <Button kind="primary" label={g.retry} onPress={() => void start()} /> : null}
          <Button label={g.toApp} onPress={openApp} />
        </Line>
      </View>
    </View>
  );
}

function Panel({ store, repo, demo }: { store: AdminStore; repo: AdminRepo; demo: boolean }) {
  const wide = useWindowDimensions().width >= WIDE;
  const { draft, saved, edit, role, email, signOut } = store();
  const [tab, setTab] = useState<Tab>('moods');
  const [exercise, setExercise] = useState<string | null>(null);
  // Хувилбар солигдсоны дараа засварлагчийн сонголт, бичиж буй талбарыг шинээр эхлүүлнэ.
  const [epoch, setEpoch] = useState(0);
  const reset = () => setEpoch((n) => n + 1);
  const isDirty = (x: Tab) => {
    const sec = SECTION[x];
    return sec !== undefined && changesOf(sec, saved, draft).length > 0;
  };
  const tabs = TABS.filter((x) => x !== 'admins' || role === 'owner');
  const section = SECTION[tab];

  return (
    <View style={[s.root, { flexDirection: wide ? 'row' : 'column' }]}>
      <View style={[s.nav, wide ? s.navWide : s.navTop]}>
        <Text style={s.brand}>{t.title}</Text>
        <View style={wide ? { gap: 2 } : s.navRow}>
          {tabs.map((x) => (
            <Pressable
              key={x}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === x }}
              testID={`nav-${x}`}
              onPress={() => setTab(x)}
              style={[s.navItem, tab === x && s.navOn]}
            >
              <Text style={[s.navText, tab === x && { color: colors.heading }]}>{t.nav[x]}</Text>
              {isDirty(x) ? <View style={s.dot} /> : null}
            </Pressable>
          ))}
        </View>
        <View style={wide ? { marginTop: 'auto', gap: space.sm } : s.navRow}>
          <Hint>{demo ? t.nav.demo : email}</Hint>
          <Button label={t.nav.openApp} onPress={openApp} />
          {demo ? null : <Button label={t.nav.signOut} onPress={() => void signOut()} />}
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
        <View key={epoch} style={{ flex: 1, minHeight: 0 }}>
          {tab === 'moods' ? (
            <MoodsEditor
              lib={draft.library}
              onChange={(d) => edit('library', d)}
              openExercise={(id) => {
                setExercise(id);
                setTab('exercises');
              }}
            />
          ) : null}
          {tab === 'exercises' ? <ExercisesEditor lib={draft.library} onChange={(d) => edit('library', d)} id={exercise} setId={setExercise} /> : null}
          {tab === 'tests' ? <TestsEditor tests={draft.tests} onChange={(d) => edit('tests', d)} /> : null}
          {tab === 'organizations' ? <OrganizationsEditor list={draft.organizations} onChange={(d) => edit('organizations', d)} /> : null}
          {tab === 'texts' ? <TextsEditor texts={draft.texts} onChange={(d) => edit('texts', d)} /> : null}
          {tab === 'history' ? (
            <History
              store={store}
              repo={repo}
              onLoaded={(sec) => {
                reset();
                setTab(sec === 'library' ? 'moods' : sec);
              }}
            />
          ) : null}
          {tab === 'admins' ? <Admins repo={repo} me={email} /> : null}
        </View>
        {section ? <PublishBar key={section} store={store} section={section} onReset={reset} /> : null}
      </View>
    </View>
  );
}

function PublishBar({ store, section, onReset }: { store: AdminStore; section: SectionId; onReset: () => void }) {
  const { draft, saved, publish, discard } = store();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  // Нийтлэх гээд алдаа гарсан бол засах бүрт дахин шалгаж, үлдсэнийг нь л харуулна.
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<AdminErrorCode | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const p = t.publish;
  const changes = changesOf(section, saved, draft);
  const issues = failed ? validateSection(section, draft[section]) : [];
  const close = () => {
    setOpen(false);
    setFailed(false);
    setError(null);
  };
  const throwAway = async () => {
    const e = await discard(section);
    setError(e);
    if (e) return;
    close();
    onReset();
  };
  const go = async () => {
    setBusy(true);
    setFailed(false);
    setError(null);
    const r = await publish(section, note);
    setBusy(false);
    if (r.ok) {
      setDone(r.version);
      setNote('');
      close();
    } else if ('issues' in r) setFailed(true);
    else setError(r.error);
  };

  if (changes.length === 0) {
    return (
      <View style={s.bar}>
        <Text style={s.barText} accessibilityLiveRegion="polite" testID="publish-status">
          {done ? fill(p.done, { v: done }) : p.none}
        </Text>
      </View>
    );
  }
  return (
    <View style={s.bar}>
      {open ? (
        <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: space.sm }}>
          <Text style={s.barTitle}>{p.confirmTitle}</Text>
          <Hint>{p.confirmText}</Hint>
          {changes.slice(0, 12).map((c, i) => (
            <Text key={i} style={s.change}>
              {c.kind === 'order' ? p.order : `${p[c.kind]}: ${c.name.trim() || t.common.untitled}`}
            </Text>
          ))}
          {changes.length > 12 ? <Hint>{fill(p.more, { n: changes.length - 12 })}</Hint> : null}
          <Field testID="publish-note" placeholder={p.note} value={note} onChange={setNote} />
          {issues.length > 0 ? (
            <Box tone="error">
              <Text style={s.barTitle}>{p.issues}</Text>
              {issues.slice(0, 10).map((x, i) => (
                <Text key={i} testID="publish-issue" style={s.change}>
                  {x.at ? `${x.at}: ${errorText(x.code)}` : errorText(x.code)}
                </Text>
              ))}
              {issues.length > 10 ? <Hint>{fill(p.more, { n: issues.length - 10 })}</Hint> : null}
            </Box>
          ) : null}
        </ScrollView>
      ) : (
        <Text style={s.barText}>{fill(p.dirty, { section: t.section[section], n: changes.length })}</Text>
      )}
      {error ? (
        <Box tone="error">
          <Text style={s.change}>{errorText(error)}</Text>
          {error === 'conflict' ? <Button kind="danger" label={p.loadTheirs} onPress={() => void throwAway()} /> : null}
        </Box>
      ) : null}
      <Line>
        {open ? (
          <>
            <Button kind="primary" testID="publish-go" disabled={busy} label={busy ? p.working : p.publish} onPress={() => void go()} />
            <Button label={t.common.cancel} onPress={close} />
          </>
        ) : (
          <>
            <Button
              kind="primary"
              testID="publish-open"
              label={p.review}
              onPress={() => {
                setDone(null);
                setOpen(true);
              }}
            />
            <Confirm testID="discard" label={p.discard} ask={p.discardAsk} onYes={() => void throwAway()} />
          </>
        )}
      </Line>
    </View>
  );
}

function when(iso: string): string {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

function History({ store, repo, onLoaded }: { store: AdminStore; repo: AdminRepo; onLoaded: (x: SectionId) => void }) {
  const { live, draft, saved, loadVersion } = store();
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [error, setError] = useState<AdminErrorCode | null>(null);
  const [asking, setAsking] = useState<{ section: SectionId; version: number | null } | null>(null);
  useEffect(() => {
    repo.history().then(setRows, (e: unknown) => setError(codeOf(e)));
  }, [repo]);
  const load = async (section: SectionId, version: number | null) => {
    const e = await loadVersion(section, version);
    setError(e);
    if (!e) onLoaded(section);
  };
  // Нийтлээгүй засвартай бол дарж бичихээс өмнө асууна.
  const ask = (section: SectionId, version: number | null) => {
    if (changesOf(section, saved, draft).length > 0) setAsking({ section, version });
    else void load(section, version);
  };
  const sections = [...new Set((rows ?? []).map((r) => r.section))];
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.page}>
      <Title>{t.nav.history}</Title>
      <Hint>{t.history.intro}</Hint>
      {error ? (
        <Box tone="error">
          <Hint>{errorText(error)}</Hint>
        </Box>
      ) : null}
      {asking ? (
        <Box tone="warn">
          <Hint>{t.history.ask}</Hint>
          <Line>
            <Button kind="danger" label={t.common.yes} onPress={() => void load(asking.section, asking.version)} />
            <Button label={t.common.cancel} onPress={() => setAsking(null)} />
          </Line>
        </Box>
      ) : null}
      {rows?.length === 0 ? <Hint>{t.history.empty}</Hint> : null}
      {(rows ?? []).map((r) => {
        const current = live.some((l) => l.section === r.section && l.version === r.version);
        const extra = [current ? t.history.current : '', r.is_default ? t.history.default : ''].filter(Boolean).join(', ');
        return (
          <View key={`${r.section}-${r.version}`} style={s.histRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.barText}>{`${t.section[r.section]} · ${r.version}${extra ? ` (${extra})` : ''}`}</Text>
              <Hint>{`${when(r.created_at)} · ${r.author}${r.note ? ` · ${r.note}` : ''}`}</Hint>
            </View>
            {current ? null : <Button testID={`load-${r.section}-${r.version}`} label={t.history.load} onPress={() => ask(r.section, r.version)} />}
          </View>
        );
      })}
      {sections.length > 0 ? (
        <>
          <Text style={s.barTitle}>{t.history.toDefault}</Text>
          <Line>
            {sections.map((x) => (
              <Button key={x} testID={`default-${x}`} label={t.section[x]} onPress={() => ask(x, null)} />
            ))}
          </Line>
        </>
      ) : null}
    </ScrollView>
  );
}

function Admins({ repo, me }: { repo: AdminRepo; me: string }) {
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [error, setError] = useState<AdminErrorCode | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('editor');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    repo.admins().then(setRows, (e: unknown) => setError(codeOf(e)));
  }, [repo, turn]);
  const run = (job: Promise<void>) =>
    void job.then(
      () => {
        setError(null);
        setEmail('');
        setTurn((n) => n + 1);
      },
      (e: unknown) => setError(codeOf(e)),
    );
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.page}>
      <Title>{t.nav.admins}</Title>
      <Hint>{t.admins.intro}</Hint>
      {error ? (
        <Box tone="error">
          <Hint>{errorText(error)}</Hint>
        </Box>
      ) : null}
      {rows.map((a) => (
        <View key={a.email} style={{ gap: space.sm }}>
          <ListItem
            title={a.email}
            meta={`${t.admins[a.role]}${a.email === me ? ` · ${t.admins.you}` : ''}`}
            onPress={() => {
              setEmail(a.email);
              setRole(a.role);
            }}
          />
          <Line>
            <Confirm label={t.admins.remove} ask={fill(t.admins.removeAsk, { email: a.email })} onYes={() => run(repo.removeAdmin(a.email))} />
          </Line>
        </View>
      ))}
      <Box>
        <Field testID="admin-email" label={t.admins.email} placeholder="name@gmail.com" value={email} onChange={setEmail} />
        <Line>
          <Choice label={t.admins.editor} selected={role === 'editor'} onPress={() => setRole('editor')} />
          <Choice label={t.admins.owner} selected={role === 'owner'} onPress={() => setRole('owner')} />
        </Line>
        <Line>
          <Button
            kind="primary"
            testID="admin-add"
            label={t.admins.add}
            disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())}
            onPress={() => run(repo.setAdmin(email, role))}
          />
        </Line>
      </Box>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: colors.bg },
  gateCard: { maxWidth: 460, gap: space.lg, padding: space.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  nav: { backgroundColor: colors.bg, padding: space.lg, gap: space.md },
  navWide: { width: 216, borderRightWidth: 1, borderRightColor: colors.border },
  navTop: { borderBottomWidth: 1, borderBottomColor: colors.border },
  navRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40, paddingHorizontal: space.md, borderRadius: radius.sm },
  navOn: { backgroundColor: colors.primarySoft },
  navText: { fontFamily: fonts.bold, fontSize: 16, color: colors.muted },
  brand: { fontFamily: fonts.black, fontSize: font.lg, color: colors.brand, paddingHorizontal: space.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sun },
  bar: { gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.xl, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  barText: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  barTitle: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  change: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  page: { padding: space.xl, gap: space.md, maxWidth: 760, width: '100%' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
});

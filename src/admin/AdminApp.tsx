// Админ панел: нэвтрэлт → цэс → засварлагч → доод «Нийтлэх» мөр.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Amar } from '../components/Amar';
import { validateSection } from '../content/overrides';
import type { SectionId } from '../content/overrides';
import { colors, font, fonts, radius, shadow, space } from '../theme';
import { ChatbotEditor, issueText } from './ChatbotEditor';
import { changesOf } from './edit';
import { ExercisesEditor, MoodsEditor, OrganizationsEditor, TextsEditor } from './editors';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Box, Button, Card, Choice, Confirm, EDITOR_WIDTH, Field, fill, Hint, IconButton, Line, NAV_WIDTH, Pill, t, Title, useWide } from './parts';
import { AdminError } from './repo';
import type { AdminErrorCode, AdminRepo, AdminRow, HistoryRow, Role } from './repo';
import { ReportView } from './ReportView';
import type { AdminStore } from './store';
import { TestsEditor } from './TestsEditor';

type Tab = 'report' | 'moods' | 'exercises' | 'tests' | 'organizations' | 'texts' | 'chatbot' | 'history' | 'admins';
const CONTENT: Tab[] = ['moods', 'exercises', 'tests', 'organizations', 'texts', 'chatbot'];
const MANAGE: Tab[] = ['history', 'admins'];
const SECTION: Partial<Record<Tab, SectionId>> = {
  moods: 'library',
  exercises: 'library',
  tests: 'tests',
  organizations: 'organizations',
  texts: 'texts',
  chatbot: 'chatbot',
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
        <Amar level={8} happy size={132} still label={t.title} />
        <View style={{ gap: space.sm, alignItems: 'center' }}>
          <Title>{title}</Title>
          <Text style={s.gateText}>{body}</Text>
        </View>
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
  const wide = useWide();
  const { draft, saved, edit, role, email, signOut } = store();
  const [tab, setTab] = useState<Tab>('report');
  const [exercise, setExercise] = useState<string | null>(null);
  // Хувилбар солигдсоны дараа засварлагчийн сонголт, бичиж буй талбарыг шинээр эхлүүлнэ.
  const [epoch, setEpoch] = useState(0);
  const reset = () => setEpoch((n) => n + 1);
  const isDirty = (x: Tab) => {
    const sec = SECTION[x];
    return sec !== undefined && changesOf(sec, saved, draft).length > 0;
  };
  const manage = MANAGE.filter((x) => x !== 'admins' || role === 'owner');
  const item = (x: Tab) => <NavItem key={x} tab={x} on={tab === x} dirty={isDirty(x)} wide={wide} onPress={() => setTab(x)} />;
  const section = SECTION[tab];

  return (
    <View style={[s.root, { flexDirection: wide ? 'row' : 'column' }]}>
      {wide ? (
        <View style={s.navWide}>
          <Brand />
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 2 }}>
            {item('report')}
            <Text style={[s.navGroup, { marginTop: space.lg }]}>{t.nav.content}</Text>
            {CONTENT.map(item)}
            <Text style={[s.navGroup, { marginTop: space.lg }]}>{t.nav.manage}</Text>
            {manage.map(item)}
          </ScrollView>
          <View style={s.account}>
            <View style={s.accountRow}>
              <View style={s.initial}>
                <Text style={s.initialText}>{email.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={s.accountName}>
                  {demo ? t.nav.demo : email}
                </Text>
                <Text style={s.accountRole}>{role ? t.admins[role] : ''}</Text>
              </View>
            </View>
            <NavLink icon="open" label={t.nav.openApp} onPress={openApp} />
            {demo ? null : <NavLink icon="exit" label={t.nav.signOut} onPress={() => void signOut()} />}
          </View>
        </View>
      ) : (
        <View style={s.navTop}>
          <View style={s.topRow}>
            <Brand />
            <View style={{ flexDirection: 'row' }}>
              <IconButton icon="open" color={colors.onDark} label={t.nav.openApp} onPress={openApp} />
              {demo ? null : <IconButton icon="exit" color={colors.onDark} label={t.nav.signOut} onPress={() => void signOut()} />}
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
            {(['report', ...CONTENT, ...manage] as const).map(item)}
          </ScrollView>
        </View>
      )}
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
          {tab === 'chatbot' ? <ChatbotEditor config={draft.chatbot} onChange={(d) => edit('chatbot', d)} repo={repo} /> : null}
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
          {tab === 'report' ? <ReportView repo={repo} owner={role === 'owner'} /> : null}
          {tab === 'admins' ? <Admins repo={repo} me={email} /> : null}
        </View>
        {section ? <PublishBar key={section} store={store} section={section} onReset={reset} /> : null}
      </View>
    </View>
  );
}

const Brand = () => (
  <View style={s.brandRow}>
    <Amar level={8} happy size={48} still label={t.title} />
    <Text style={s.brand}>{t.title}</Text>
  </View>
);

function NavItem({ tab, on, dirty, wide, onPress }: { tab: Tab; on: boolean; dirty: boolean; wide: boolean; onPress: () => void }) {
  const [hover, setHover] = useState(false);
  const ink = on ? colors.heading : colors.onDarkMuted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={dirty ? `${t.nav[tab]}. ${t.publish.unpublished}` : t.nav[tab]}
      accessibilityState={{ selected: on }}
      testID={`nav-${tab}`}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={[s.navItem, !wide && s.navItemTop, hover && s.navHover, on && s.navOn]}
    >
      <Icon name={tab} color={ink} />
      <Text style={[s.navText, { color: ink }, wide && { flex: 1 }]}>{t.nav[tab]}</Text>
      {dirty ? <View style={s.dot} /> : null}
    </Pressable>
  );
}

function NavLink({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} style={[s.navLink, hover && s.navHover]}>
      <Icon name={icon} size={18} color={colors.onDarkMuted} />
      <Text style={s.navLinkText}>{label}</Text>
    </Pressable>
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
      <View style={s.quietBar}>
        <Icon name="check" size={18} color={colors.active} />
        <Text style={s.quietText} accessibilityLiveRegion="polite" testID="publish-status">
          {done ? fill(p.done, { v: done }) : p.none}
        </Text>
      </View>
    );
  }
  return (
    <View style={s.bar}>
      {open ? (
        <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: space.md, padding: 3 }}>
          <View style={{ gap: 2 }}>
            <Text style={s.barTitle}>{p.confirmTitle}</Text>
            <Hint>{section === 'chatbot' ? t.chatbot.confirmText : p.confirmText}</Hint>
          </View>
          <View style={{ gap: 6 }}>
            {changes.slice(0, 12).map((c, i) => (
              <View key={i} style={s.changeRow}>
                <Pill tone={c.kind === 'added' ? 'on' : c.kind === 'removed' ? 'warn' : undefined} label={p[c.kind]} />
                {c.kind === 'order' ? null : <Text style={s.change}>{c.name.trim() || t.common.untitled}</Text>}
              </View>
            ))}
          </View>
          {changes.length > 12 ? <Hint>{fill(p.more, { n: changes.length - 12 })}</Hint> : null}
          <Field testID="publish-note" placeholder={p.note} value={note} onChange={setNote} />
          {issues.length > 0 ? (
            <Box tone="error">
              <Text style={s.barTitle}>{p.issues}</Text>
              {issues.slice(0, 10).map((x, i) => (
                <Text key={i} testID="publish-issue" style={s.change}>
                  {section === 'chatbot' ? issueText(x) : x.at ? `${x.at}: ${errorText(x.code)}` : errorText(x.code)}
                </Text>
              ))}
              {issues.length > 10 ? <Hint>{fill(p.more, { n: issues.length - 10 })}</Hint> : null}
            </Box>
          ) : null}
        </ScrollView>
      ) : null}
      {error ? (
        <Box tone="error">
          <Text style={s.change}>{errorText(error)}</Text>
          {error === 'conflict' ? <Button kind="danger" label={p.loadTheirs} onPress={() => void throwAway()} /> : null}
        </Box>
      ) : null}
      <View style={s.barRow}>
        <View style={s.barLabel}>
          {open ? null : (
            <>
              <View style={s.dot} />
              <Text style={[s.barText, { flexShrink: 1 }]}>{fill(p.dirty, { section: t.section[section], n: changes.length })}</Text>
            </>
          )}
        </View>
        <Line>
          {open ? (
            <>
              <Button label={t.common.cancel} onPress={close} />
              <Button kind="primary" testID="publish-go" disabled={busy} label={busy ? p.working : p.publish} onPress={() => void go()} />
            </>
          ) : (
            <>
              <Confirm testID="discard" label={p.discard} ask={p.discardAsk} onYes={() => void throwAway()} />
              <Button
                kind="primary"
                testID="publish-open"
                label={p.review}
                onPress={() => {
                  setDone(null);
                  setOpen(true);
                }}
              />
            </>
          )}
        </Line>
      </View>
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
      {rows?.length === 0 ? (
        <Card>
          <Hint>{t.history.empty}</Hint>
        </Card>
      ) : null}
      {rows && rows.length > 0 ? (
        <Card>
          {rows.map((r, i) => {
            const current = live.some((l) => l.section === r.section && l.version === r.version);
            return (
              <View key={`${r.section}-${r.version}`} style={[s.histRow, i > 0 && s.rowLine]}>
                <View style={s.histIcon}>
                  <Icon name={r.section === 'library' ? 'moods' : r.section} color={colors.primary} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Line>
                    <Text style={s.barText}>{`${t.section[r.section]} · ${r.version}`}</Text>
                    {current ? <Pill tone="on" label={t.history.current} /> : null}
                    {r.is_default ? <Pill label={t.history.default} /> : null}
                  </Line>
                  {r.note ? <Text style={s.change}>{r.note}</Text> : null}
                  <Hint>{`${when(r.created_at)} · ${r.author}`}</Hint>
                </View>
                {current ? null : <Button testID={`load-${r.section}-${r.version}`} label={t.history.load} onPress={() => ask(r.section, r.version)} />}
              </View>
            );
          })}
        </Card>
      ) : null}
      {sections.length > 0 ? (
        <Card title={t.history.toDefault}>
          <Line>
            {sections.map((x) => (
              <Button key={x} testID={`default-${x}`} label={t.section[x]} onPress={() => ask(x, null)} />
            ))}
          </Line>
        </Card>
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
      {rows.length > 0 ? (
        <Card>
          {rows.map((a, i) => (
            <View key={a.email} style={[s.adminRow, i > 0 && s.rowLine]}>
              <View style={s.histIcon}>
                <Text style={s.adminInitial}>{a.email.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={s.adminMain}>
                <Text style={s.barText}>{a.email}</Text>
                <Line>
                  <Pill tone={a.role === 'owner' ? 'on' : undefined} label={t.admins[a.role]} />
                  {a.email === me ? <Pill label={t.admins.you} /> : null}
                </Line>
              </View>
              <Line>
                <Button
                  kind="quiet"
                  a11y={`${t.admins.change}: ${a.email}`}
                  label={t.admins.change}
                  onPress={() => {
                    setEmail(a.email);
                    setRole(a.role);
                  }}
                />
                <Confirm label={t.admins.remove} ask={fill(t.admins.removeAsk, { email: a.email })} onYes={() => run(repo.removeAdmin(a.email))} />
              </Line>
            </View>
          ))}
        </Card>
      ) : null}
      <Card title={t.admins.new}>
        <Field testID="admin-email" label={t.admins.email} placeholder="name@gmail.com" value={email} onChange={setEmail} />
        <View style={{ gap: space.sm }}>
          <Text style={s.label}>{t.admins.role}</Text>
          <Line>
            <Choice label={t.admins.editor} selected={role === 'editor'} onPress={() => setRole('editor')} />
            <Choice label={t.admins.owner} selected={role === 'owner'} onPress={() => setRole('owner')} />
          </Line>
        </View>
        <Line>
          <Button
            kind="primary"
            testID="admin-add"
            label={rows.some((x) => x.email === email.trim().toLowerCase()) ? t.admins.save : t.admins.add}
            disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())}
            onPress={() => run(repo.setAdmin(email, role))}
          />
        </Line>
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: colors.heading },
  gateCard: { maxWidth: 440, width: '100%', alignItems: 'center', gap: space.xl, padding: space.xxl, borderRadius: radius.xl, backgroundColor: colors.card },
  gateText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.muted, textAlign: 'center' },
  navWide: { width: NAV_WIDTH, backgroundColor: colors.heading, paddingHorizontal: space.md, paddingVertical: space.lg, gap: space.lg },
  navTop: { backgroundColor: colors.heading, paddingTop: space.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md },
  strip: { gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.sm },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  brand: { fontFamily: fonts.black, fontSize: font.lg, color: colors.onDark },
  navGroup: { fontFamily: fonts.bold, fontSize: 13, color: colors.accent, paddingHorizontal: space.md, paddingBottom: space.xs },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.sm },
  navItemTop: { gap: space.sm, minHeight: 42 },
  navHover: { backgroundColor: colors.primary },
  navOn: { backgroundColor: colors.primarySoft },
  navText: { fontFamily: fonts.bold, fontSize: 16 },
  navLink: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40, paddingHorizontal: space.sm, borderRadius: radius.sm },
  navLinkText: { fontFamily: fonts.regular, fontSize: 15, color: colors.onDarkMuted },
  account: { gap: 2, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.primary },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.sm, paddingHorizontal: space.xs },
  accountName: { fontFamily: fonts.bold, fontSize: 14, color: colors.onDark },
  accountRole: { fontFamily: fonts.body, fontSize: 13, color: colors.onDarkMuted },
  initial: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  initialText: { fontFamily: fonts.black, fontSize: 16, color: colors.heading },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.sun },
  quietBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 40, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  quietText: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  bar: { gap: space.md, margin: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.card, boxShadow: shadow.bar },
  barRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  barLabel: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  barText: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.text },
  barTitle: { fontFamily: fonts.black, fontSize: font.md, color: colors.heading },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  change: { flexShrink: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  page: { padding: space.xl, paddingBottom: 48, gap: space.lg, maxWidth: EDITOR_WIDTH + 2 * space.xl, width: '100%', alignSelf: 'center' },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.lg },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  histIcon: { width: 42, height: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  adminRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  adminMain: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: space.xs },
  adminInitial: { fontFamily: fonts.black, fontSize: 18, color: colors.heading },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.heading },
});

// Messenger ботын тохиргоо: гараар засах, Sonnet туслахаар санал авах, туршиж ярих.
// Түгжээтэй зүйл (аюулын үеийн хариу, Розенберг, мэдэгдэл) ботын кодод байдаг, энд зөвхөн тайлбарлана.
import { useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';

import { APP_LINK_ID, LIMITS, LINK_PLACES, PHRASE_KEYS, PLACES } from '../content/chatbot';
import type { BotConfig, BotForm, FormAnswer, FormQuestion, FormTarget } from '../content/chatbot';
import { bundled, same, validateSection } from '../content/overrides';
import type { Issue } from '../content/overrides';
import { colors, fonts, radius, space } from '../theme';
import * as edit from './edit';
import { EditorHead, ListHead, Split } from './editors';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Box, Button, Card, Choice, Confirm, Field, fill, Hint, IconButton, Line, ListItem, Movers, Pair, Pill, t, Toggle, useWide } from './parts';
import { AdminError } from './repo';
import type { AdminRepo, BotInput, BotMessage, BotProposal } from './repo';

const w = t.chatbot;
const PAGES = ['helper', 'preview', 'voice', 'examples', 'links', 'locked'] as const;
type Page = (typeof PAGES)[number];
const PAGE_ICON: Record<Page, IconName> = { helper: 'refresh', preview: 'chatbot', voice: 'texts', examples: 'copy', links: 'link', locked: 'lock' };
const GO = ['question', 'text', 'link', 'end'] as const;

const errorText = (c: string) => (t.errors as Record<string, string>)[c] ?? c;
const failure = (e: unknown) => errorText(e instanceof AdminError ? e.code : 'network');
const WHERE: Record<string, string> = { ...w.phrase, personality: w.personality, avoid: w.avoid, examples: w.examples, links: w.menu.links, forms: w.forms, start: w.place.start, afterResult: w.place.afterResult };
export const issueText = (x: Issue) => `${WHERE[x.at] ?? (x.at.trim() || t.common.untitled)}: ${errorText(x.code)}`;

export function ChatbotEditor({ config, onChange, repo }: { config: BotConfig; onChange: (x: BotConfig) => void; repo: AdminRepo }) {
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  const form = config.forms.find((f) => f.id === picked);
  const page = PAGES.find((x) => x === picked) ?? (form || !wide ? undefined : 'helper');
  const patch = (p: Partial<BotConfig>) => onChange({ ...config, ...p });
  const count = { examples: config.examples.length, links: config.links.length };
  const item = (x: Page) => (
    <ListItem
      key={x}
      testID={`bot-${x}`}
      title={w.menu[x]}
      meta={x === 'examples' || x === 'links' ? fill(w.menuHint[x], { n: count[x] }) : w.menuHint[x]}
      active={page === x}
      left={<Icon name={PAGE_ICON[x]} color={colors.primary} />}
      onPress={() => setPicked(x)}
    />
  );
  return (
    <Split
      id={form?.id ?? page ?? null}
      onBack={() => setPicked(null)}
      head={
        <ListHead
          title={t.nav.chatbot}
          count={config.forms.length}
          add={
            config.forms.length < LIMITS.forms
              ? {
                  label: w.addForm,
                  testID: 'add-bot-form',
                  onPress: () => {
                    const f = edit.newForm(edit.newId('bot'));
                    patch({ forms: [...config.forms, f] });
                    setPicked(f.id);
                  },
                }
              : undefined
          }
        >
          <Hint>{w.intro}</Hint>
        </ListHead>
      }
      list={
        <>
          {PAGES.map(item)}
          <Text style={s.group}>{w.forms}</Text>
          {config.forms.map((f, i) => (
            <ListItem
              key={f.id}
              testID={`item-${f.id}`}
              title={f.title}
              meta={fill(w.formMeta, { n: f.questions.length })}
              dim={!f.enabled}
              active={f.id === form?.id}
              onPress={() => setPicked(f.id)}
              right={config.forms.length > 1 ? <Movers index={i} count={config.forms.length} name={f.title} onMove={(by) => patch({ forms: edit.move(config.forms, i, by) })} /> : null}
            />
          ))}
        </>
      }
      editor={
        form ? (
          <FormEditor
            key={form.id}
            form={form}
            config={config}
            onChange={(f) => patch({ forms: config.forms.map((x) => (x.id === f.id ? f : x)) })}
            onRemove={() => {
              patch({ forms: config.forms.filter((x) => x.id !== form.id) });
              setPicked(null);
            }}
          />
        ) : page ? (
          <View key={page} style={s.gap}>
            <EditorHead title={w.menu[page]} />
            {page === 'helper' ? <Helper config={config} onChange={onChange} repo={repo} /> : null}
            {page === 'preview' ? <Preview config={config} repo={repo} /> : null}
            {page === 'voice' ? <Voice config={config} patch={patch} /> : null}
            {page === 'examples' ? <Examples config={config} patch={patch} /> : null}
            {page === 'links' ? <Links config={config} onChange={onChange} /> : null}
            {page === 'locked' ? <Locked /> : null}
          </View>
        ) : null
      }
    />
  );
}

type PartProps = { config: BotConfig; patch: (p: Partial<BotConfig>) => void };

function Voice({ config, patch }: PartProps) {
  const { avoid } = config;
  return (
    <>
      <Box tone="warn">
        <Hint>{w.public}</Hint>
      </Box>
      <Card title={w.personality} hint={w.personalityHint}>
        <Field testID="bot-personality" placeholder={w.personality} multiline value={config.personality} onChange={(personality) => patch({ personality })} />
        <Toggle testID="bot-ai" label={w.ai} hint={w.aiHint} value={config.ai} onChange={(ai) => patch({ ai })} />
      </Card>
      <Card title={w.phrases}>
        {PHRASE_KEYS.map((k) => (
          <Field key={k} testID={`bot-${k}`} label={w.phrase[k]} multiline value={config.phrases[k]} onChange={(v) => patch({ phrases: { ...config.phrases, [k]: v } })} />
        ))}
      </Card>
      <Card title={w.avoid} hint={w.avoidHint}>
        {avoid.map((x) => (
          <View key={x.id} style={s.row}>
            <View style={s.grow}>
              <Pair
                a={<Field label={w.say} value={x.say} onChange={(say) => patch({ avoid: edit.patchById(avoid, x.id, { say }) })} />}
                b={<Field label={w.instead} value={x.instead} onChange={(instead) => patch({ avoid: edit.patchById(avoid, x.id, { instead }) })} />}
              />
            </View>
            <IconButton icon="close" label={`${t.common.remove}: ${x.say}`} onPress={() => patch({ avoid: avoid.filter((y) => y.id !== x.id) })} />
          </View>
        ))}
        <Line>
          <Button icon="plus" testID="add-avoid" label={t.common.add} disabled={avoid.length >= LIMITS.avoid} onPress={() => patch({ avoid: [...avoid, { id: edit.newId('bot'), say: '', instead: '' }] })} />
        </Line>
      </Card>
    </>
  );
}

function Examples({ config, patch }: PartProps) {
  const { examples } = config;
  return (
    <>
      <Hint>{w.examplesHint}</Hint>
      {examples.map((x, i) => (
        <Card
          key={x.id}
          title={String(i + 1)}
          right={
            <Line>
              <Movers index={i} count={examples.length} name={x.q} onMove={(by) => patch({ examples: edit.move(examples, i, by) })} />
              <IconButton icon="close" label={`${t.common.remove}: ${x.q}`} onPress={() => patch({ examples: edit.removeAt(examples, i) })} />
            </Line>
          }
        >
          <Field label={w.q} multiline value={x.q} onChange={(q) => patch({ examples: edit.patchById(examples, x.id, { q }) })} />
          <Field label={w.a} multiline value={x.a} onChange={(a) => patch({ examples: edit.patchById(examples, x.id, { a }) })} />
        </Card>
      ))}
      <Line>
        <Button icon="plus" testID="add-example" label={w.addExample} disabled={examples.length >= LIMITS.examples} onPress={() => patch({ examples: [...examples, { id: edit.newId('bot'), q: '', a: '' }] })} />
      </Line>
    </>
  );
}

function Links({ config, onChange }: { config: BotConfig; onChange: (x: BotConfig) => void }) {
  const { links } = config;
  const set = (id: string, p: Partial<BotConfig['links'][number]>) => onChange({ ...config, links: edit.patchById(links, id, p) });
  return (
    <>
      {links.map((l) => (
        <Card
          key={l.id}
          title={l.name.trim() || t.common.untitled}
          hint={l.id === APP_LINK_ID ? w.appLinkHint : undefined}
          right={l.id === APP_LINK_ID ? <Icon name="lock" size={18} color={colors.muted} /> : <IconButton icon="close" label={`${t.common.remove}: ${l.name}`} onPress={() => onChange(edit.removeBotLink(config, l.id))} />}
        >
          <Pair
            a={<Field label={w.linkName} value={l.name} onChange={(name) => set(l.id, { name })} />}
            b={<Field label={w.linkButton} value={l.button} onChange={(button) => set(l.id, { button })} />}
          />
          <Field testID={`link-url-${l.id}`} label={w.linkUrl} placeholder="https://" value={l.url} onChange={(url) => set(l.id, { url: url.trim() })} />
          {l.id === APP_LINK_ID ? null : (
            <View style={s.gapSm}>
              <Text style={s.label}>{w.linkWhere}</Text>
              <Line>
                {LINK_PLACES.map((x) => (
                  <Choice key={x} label={w.linkPlace[x]} selected={l.place === x} onPress={() => set(l.id, { place: x })} />
                ))}
              </Line>
            </View>
          )}
        </Card>
      ))}
      <Line>
        <Button
          icon="plus"
          testID="add-link"
          label={w.addLink}
          disabled={links.length >= LIMITS.links}
          onPress={() => onChange({ ...config, links: [...links, { id: edit.newId('bot'), name: '', button: '', url: 'https://', place: 'none' }] })}
        />
      </Line>
    </>
  );
}

function FormEditor({ form, config, onChange, onRemove }: { form: BotForm; config: BotConfig; onChange: (f: BotForm) => void; onRemove: () => void }) {
  const { questions } = form;
  const setQuestion = (q: FormQuestion) => onChange({ ...form, questions: questions.map((x) => (x.id === q.id ? q : x)) });
  return (
    <View style={s.gap}>
      <EditorHead title={form.title || t.common.new}>
        <Pill tone={form.enabled ? 'on' : 'warn'} label={form.enabled ? t.common.on : t.common.off} />
      </EditorHead>
      <Hint>{w.formNote}</Hint>
      <Card>
        <Field testID="form-title" label={w.formTitle} value={form.title} onChange={(title) => onChange({ ...form, title })} />
        <View style={s.gapSm}>
          <Text style={s.label}>{w.formPlace}</Text>
          <Line>
            {PLACES.map((x) => (
              <Choice key={x} label={w.place[x]} selected={form.place === x} onPress={() => onChange({ ...form, place: x })} />
            ))}
          </Line>
        </View>
        <Toggle label={w.enabled} value={form.enabled} onChange={(enabled) => onChange({ ...form, enabled })} />
      </Card>
      {questions.map((q, i) => (
        <Card
          key={q.id}
          title={fill(w.question, { n: i + 1 })}
          right={
            <Line>
              <Movers index={i} count={questions.length} name={q.text} onMove={(by) => onChange({ ...form, questions: edit.move(questions, i, by) })} />
              <IconButton icon="close" label={`${t.common.remove}: ${q.text}`} onPress={() => onChange(edit.removeFormQuestion(form, q.id))} />
            </Line>
          }
        >
          <Field testID={`question-${i}`} label={w.questionText} multiline value={q.text} onChange={(text) => setQuestion({ ...q, text })} />
          {q.answers.map((a) => (
            <AnswerEditor
              key={a.id}
              answer={a}
              // Зөвхөн урагшаа: төгсгөлгүй тойрог үүсэхгүй.
              later={questions.slice(i + 1).map((x, j) => ({ id: x.id, label: `${i + j + 2}. ${x.text.slice(0, 24)}` }))}
              links={config.links.map((l) => ({ id: l.id, label: l.name }))}
              onChange={(next) => setQuestion({ ...q, answers: q.answers.map((x) => (x.id === a.id ? next : x)) })}
              onRemove={() => setQuestion({ ...q, answers: q.answers.filter((x) => x.id !== a.id) })}
            />
          ))}
          <Line>
            <Button kind="quiet" icon="plus" testID={`add-answer-${i}`} label={w.addAnswer} disabled={q.answers.length >= LIMITS.answers} onPress={() => setQuestion({ ...q, answers: [...q.answers, edit.newAnswer(edit.newId('bot'))] })} />
          </Line>
        </Card>
      ))}
      <Line>
        <Button icon="plus" testID="add-question" label={w.addQuestion} disabled={questions.length >= LIMITS.questions} onPress={() => onChange({ ...form, questions: [...questions, edit.newQuestion(edit.newId('bot'))] })} />
        <Confirm testID="remove-form" label={w.removeForm} ask={fill(w.removeFormAsk, { name: form.title || t.common.untitled })} onYes={onRemove} />
      </Line>
    </View>
  );
}

type Option = { id: string; label: string };

function AnswerEditor({ answer, later, links, onChange, onRemove }: { answer: FormAnswer; later: Option[]; links: Option[]; onChange: (a: FormAnswer) => void; onRemove: () => void }) {
  const { to } = answer;
  const go = (kind: FormTarget['kind']) => {
    const first = (kind === 'question' ? later : links)[0];
    if (kind === 'end') onChange({ ...answer, to: { kind } });
    else if (kind === 'text') onChange({ ...answer, to: { kind, text: '' } });
    else if (first) onChange({ ...answer, to: { kind, id: first.id } });
  };
  const options = to.kind === 'question' ? later : to.kind === 'link' ? links : [];
  return (
    <View style={s.answer}>
      <View style={s.row}>
        <View style={s.grow}>
          <Field label={w.answer} value={answer.label} onChange={(label) => onChange({ ...answer, label })} />
        </View>
        <IconButton icon="close" label={`${t.common.remove}: ${answer.label}`} onPress={onRemove} />
      </View>
      <Line>
        <Text style={s.label}>{w.then}</Text>
        {GO.filter((x) => x !== 'question' || later.length > 0 || to.kind === 'question').map((x) => (
          <Choice key={x} label={w.go[x]} selected={to.kind === x} onPress={() => to.kind !== x && go(x)} />
        ))}
      </Line>
      {to.kind === 'text' ? <Field label={w.goText} multiline value={to.text} onChange={(text) => onChange({ ...answer, to: { kind: 'text', text } })} /> : null}
      {to.kind === 'question' || to.kind === 'link' ? (
        <Line>
          {options.map((o) => (
            <Choice key={o.id} label={o.label.trim() || t.common.untitled} selected={to.id === o.id} onPress={() => onChange({ ...answer, to: { kind: to.kind, id: o.id } })} />
          ))}
        </Line>
      ) : null}
    </View>
  );
}

function Helper({ config, onChange, repo }: { config: BotConfig; onChange: (x: BotConfig) => void; repo: AdminRepo }) {
  const [request, setRequest] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [got, setGot] = useState<{ from: BotConfig; proposal: BotProposal } | null>(null);
  const ask = async () => {
    setBusy(true);
    setError(null);
    setGot(null);
    setAccepted(false);
    try {
      setGot({ from: config, proposal: await repo.botHelp(request.trim(), config) });
    } catch (e) {
      setError(failure(e));
    }
    setBusy(false);
  };
  return (
    <>
      <Card title={w.helperTitle} hint={w.helperHint} right={<Pill label="AI" />}>
        <Field testID="helper-request" placeholder={w.helperPlaceholder} multiline value={request} onChange={(v) => setRequest(v.slice(0, 1000))} hint={w.helperPrivacy} />
        <Line>
          {w.ideas.map((x) => (
            <Choice key={x} label={x} selected={request === x} onPress={() => setRequest(x)} />
          ))}
        </Line>
        <Line>
          <Button kind="primary" testID="helper-ask" label={busy ? w.asking : w.ask} disabled={busy || request.trim() === ''} onPress={() => void ask()} />
        </Line>
      </Card>
      {error ? (
        <Box tone="error">
          <Text style={s.text}>{error}</Text>
        </Box>
      ) : null}
      {accepted ? (
        <Box>
          <Text testID="helper-accepted" style={s.text}>
            {w.accepted}
          </Text>
        </Box>
      ) : null}
      {got ? (
        <Proposal
          from={got.from}
          proposal={got.proposal}
          stale={!same(got.from, config)}
          onReject={() => setGot(null)}
          onAccept={(next) => {
            onChange(next);
            setGot(null);
            setAccepted(true);
          }}
        />
      ) : null}
    </>
  );
}

function Proposal({ from, proposal, stale, onAccept, onReject }: { from: BotConfig; proposal: BotProposal; stale: boolean; onAccept: (c: BotConfig) => void; onReject: () => void }) {
  if ('declined' in proposal) {
    return (
      <Card title={w.declined}>
        <Text style={s.text}>{proposal.declined || w.declinedText}</Text>
      </Card>
    );
  }
  const { config, issues, summary } = proposal;
  const changes = edit.botDiff(from, config);
  return (
    <Card title={w.proposal} hint={changes.length > 0 ? summary : w.noChange} right={<Pill label="AI" />}>
      {changes.map((c, i) => (
        <View key={i} style={s.change} testID="helper-change">
          <Line>
            <Pill tone={c.kind === 'added' ? 'on' : c.kind === 'removed' ? 'warn' : undefined} label={t.publish[c.kind]} />
            <Text style={s.label}>{c.name.trim() || t.common.untitled}</Text>
          </Line>
          {c.kind === 'order' ? null : <Pair a={<Side title={w.before} text={c.before} />} b={<Side title={w.after} text={c.after} on />} />}
        </View>
      ))}
      {issues.length > 0 ? (
        <Box tone="error">
          <Text style={s.label}>{w.blocked}</Text>
          {issues.slice(0, 8).map((x, i) => (
            <Text key={i} style={s.text}>
              {issueText(x)}
            </Text>
          ))}
        </Box>
      ) : null}
      {stale ? (
        <Box tone="warn">
          <Hint>{w.stale}</Hint>
        </Box>
      ) : null}
      <Line>
        {changes.length > 0 ? <Button kind="primary" testID="helper-accept" label={w.accept} disabled={issues.length > 0 || stale} onPress={() => onAccept(config)} /> : null}
        <Button label={w.reject} onPress={onReject} />
      </Line>
    </Card>
  );
}

const Side = ({ title, text, on }: { title: string; text: string; on?: boolean }) => (
  <View style={[s.side, on && s.sideOn]}>
    <Text style={s.small}>{title}</Text>
    <Text style={s.text}>{text || '—'}</Text>
  </View>
);

type Turn = { me: string } | BotMessage;

function Preview({ config, repo }: { config: BotConfig; repo: AdminRepo }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiReady, setAiReady] = useState(true);
  const scroll = useRef<ScrollViewInstance>(null);
  const issues = validateSection('chatbot', config);
  const send = async (input: BotInput, label: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setTurns((x) => (input.type === 'start' ? [] : [...x, { me: label }]));
    try {
      const r = await repo.botPreview(config, input);
      setTurns((x) => [...x, ...r.messages]);
      setAiReady(r.aiReady);
    } catch (e) {
      setError(failure(e));
    }
    setBusy(false);
  };
  if (issues.length > 0) {
    return (
      <Box tone="error">
        <Text style={s.label}>{w.previewIssues}</Text>
        {issues.slice(0, 10).map((x, i) => (
          <Text key={i} style={s.text}>
            {issueText(x)}
          </Text>
        ))}
      </Box>
    );
  }
  const last = turns[turns.length - 1];
  const replies = last && !('me' in last) ? (last.replies ?? []) : [];
  const submit = () => {
    const v = text.trim();
    if (!v) return;
    setText('');
    void send({ type: 'text', text: v }, v);
  };
  return (
    <Card title={w.bot} hint={w.previewHint} right={<Pill label="AI" />}>
      {turns.length > 0 ? (
        <ScrollView ref={scroll} style={s.chat} contentContainerStyle={s.chatIn} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {turns.map((m, i) =>
            'me' in m ? (
              <View key={i} style={[s.bubble, s.mine]} accessibilityLabel={`${w.you}: ${m.me}`}>
                <Text style={[s.text, { color: colors.onPrimary }]}>{m.me}</Text>
              </View>
            ) : (
              <View key={i} style={s.bubble} testID="preview-message">
                <Text style={s.text}>{m.text}</Text>
                {(m.buttons ?? []).map((b, j) => (
                  <Button key={j} label={b.title} onPress={() => (b.kind === 'url' ? void Linking.openURL(b.url) : void send({ type: 'payload', payload: b.payload }, b.title))} />
                ))}
              </View>
            ),
          )}
          {replies.length > 0 ? (
            <Line>
              {replies.map((r) => (
                <Choice key={r.payload} label={r.title} selected={false} onPress={() => void send({ type: 'payload', payload: r.payload }, r.title)} />
              ))}
            </Line>
          ) : null}
        </ScrollView>
      ) : null}
      {error ? (
        <Box tone="error">
          <Text style={s.text}>{error}</Text>
        </Box>
      ) : null}
      {turns.length > 0 && config.ai && !aiReady ? <Hint>{w.aiOff}</Hint> : null}
      {turns.length > 0 ? (
        <>
          <Field testID="preview-text" placeholder={w.tryPlaceholder} value={text} onChange={(v) => setText(v.slice(0, 2000))} />
          <Line>
            <Button kind="primary" testID="preview-send" label={busy ? w.asking : w.send} disabled={busy || text.trim() === ''} onPress={submit} />
            <Button label={w.tryStart} disabled={busy} onPress={() => void send({ type: 'start' }, '')} />
          </Line>
        </>
      ) : (
        <Line>
          <Button kind="primary" testID="preview-start" label={busy ? w.asking : w.tryStart} disabled={busy} onPress={() => void send({ type: 'start' }, '')} />
        </Line>
      )}
    </Card>
  );
}

function Locked() {
  const [questions] = useState(() => bundled('tests').find((x) => x.id === 'rosenberg')?.items ?? []);
  return (
    <>
      <Hint>{w.lockedIntro}</Hint>
      {w.locked.map((x, i) => (
        <Card key={x.title} title={x.title} right={<Icon name="lock" size={18} color={colors.muted} />}>
          <Text style={s.text}>{x.text}</Text>
          {i === 1 ? questions.map((q, n) => <Hint key={n}>{`${n + 1}. ${q}`}</Hint>) : null}
        </Card>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  gap: { gap: space.lg },
  gapSm: { gap: space.sm },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  group: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, paddingHorizontal: space.md, paddingTop: space.lg, paddingBottom: space.xs },
  label: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.heading },
  small: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  answer: { gap: space.md, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: colors.border },
  change: { gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  side: { gap: 2, padding: space.md, borderRadius: radius.sm, backgroundColor: colors.bg },
  sideOn: { backgroundColor: colors.primarySoft },
  chat: { maxHeight: 460, borderRadius: radius.md, backgroundColor: colors.bg },
  chatIn: { gap: space.sm, padding: space.md },
  bubble: { gap: space.sm, maxWidth: 440, alignSelf: 'flex-start', padding: space.md, borderRadius: radius.md, backgroundColor: colors.card },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary },
});

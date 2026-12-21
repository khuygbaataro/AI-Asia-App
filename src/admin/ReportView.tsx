// «Тайлан»: аппын хэрэглээний нийт тоо, Google Form судалгааны нэгтгэл, хуулж авах дүгнэлт.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { chartCategory, chartScale, chartScaleInk, colors, font, fonts, radius, shadow, space } from '../theme';
import { ubDay } from '../usage';
import type { Metric } from '../usage';
import { Box, Button, Card, Choice, Confirm, EDITOR_WIDTH, Field, fill, Hint, Line, Pill, t, Title, useWide } from './parts';
import { AdminError } from './repo';
import type { AdminErrorCode, AdminRepo } from './repo';
import { byMean, cleanTitle, dayCount, duration, highlights, isoDay, mainScales, parseSurvey, percent, reportText, scaleStats, score, series, shortDay, stageOf, startOf, surveyLines, totals, usageLines } from './report';
import type { Bucket, Period, Stage, SurveyDoc, SurveyQuestion, SurveyRow, UsageRow } from './report';

const r = t.report;
const TILES: Metric[] = ['people', 'active', 'opens', 'seconds', 'moods', 'exercises', 'tests'];
const PERIODS: Period[] = [7, 30, 'all'];
/** Хөтөч хуулах эрхгүй (HTTP, хуучин хөтөч) бол false. */
const toClipboard = (text: string): Promise<boolean> => {
  try {
    return navigator.clipboard.writeText(text).then(() => true, () => false);
  } catch {
    return Promise.resolve(false);
  }
};

type Tab = { key: string; label: string; about: string; item: { row: SurveyRow; doc: SurveyDoc | null } | undefined };

type Data = { rows: UsageRow[]; surveys: SurveyRow[]; today: string; error: null } | { rows: null; surveys: SurveyRow[]; today: string; error: AdminErrorCode | null };

const fetchAll = (repo: AdminRepo): Promise<Data> =>
  Promise.all([repo.usage(), repo.surveys()]).then(
    ([rows, surveys]) => ({ rows, surveys, today: ubDay(Date.now()), error: null }),
    (e: unknown) => ({ rows: null, surveys: [], today: ubDay(Date.now()), error: e instanceof AdminError ? e.code : 'network' }),
  );

export function ReportView({ repo, owner }: { repo: AdminRepo; owner: boolean }) {
  const [data, setData] = useState<Data>({ rows: null, surveys: [], today: '', error: null });
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState<Period>('all');
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  useEffect(() => {
    void fetchAll(repo).then(setData);
  }, [repo]);
  const load = useCallback(async () => {
    setBusy(true);
    setCopied(null);
    setData(await fetchAll(repo));
    setBusy(false);
  }, [repo]);

  const { rows, surveys, today, error } = data;
  const from = startOf(rows ?? [], period, today);
  const sum = totals(rows ?? [], from);
  const docs = surveys.map((x) => ({ row: x, doc: parseSurvey(x.doc) }));
  // Хоёр үндсэн цонх: Гараа, Бариа (Form-ын нэрээр). Бусад судалгаа тэдний ард.
  const at = (stage: Stage) => docs.find((x) => x.doc && stageOf(x.doc.title) === stage);
  const [start, end] = [at('start'), at('end')];
  const tabs: Tab[] = [
    { key: 'start', label: r.stage.start, about: r.stageAbout.start, item: start },
    { key: 'end', label: r.stage.end, about: r.stageAbout.end, item: end },
    ...docs.filter((x) => x !== start && x !== end).map((x) => ({ key: x.row.id, label: x.doc?.title || r.waiting, about: '', item: x })),
  ];
  const [tab, setTab] = useState('start');
  const current = tabs.find((x) => x.key === tab) ?? tabs[0];
  const shown = current?.item;
  const text = reportText(
    usageLines(sum, from, today),
    docs.flatMap((x) => (x.doc ? [x.doc] : [])),
  );
  const copy = () => toClipboard(text).then((ok) => setCopied(ok ? 'yes' : 'no'));
  const [removeError, setRemoveError] = useState<AdminErrorCode | null>(null);
  const remove = (id: string) =>
    repo.removeSurvey(id).then(
      () => load(),
      (e: unknown) => setRemoveError(e instanceof AdminError ? e.code : 'network'),
    );

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.page}>
      <View style={s.head}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: 2 }}>
          <Title>{t.nav.report}</Title>
          <Hint>{r.intro}</Hint>
        </View>
        <Line>
          <Button icon="refresh" testID="report-refresh" label={r.refresh} disabled={busy} onPress={() => void load()} />
          {rows ? <Button kind="primary" icon={copied === 'yes' ? 'check' : 'copy'} testID="report-copy" label={copied === 'yes' ? r.copied : r.copy} onPress={() => void copy()} /> : null}
        </Line>
      </View>
      {copied === 'no' ? <Field testID="report-text" label={r.copyFailed} value={text} multiline onChange={() => undefined} /> : null}
      {error || removeError ? (
        <Box tone="error">
          <Hint>{error === 'notInstalled' ? r.notInstalled : t.errors[error ?? removeError ?? 'network']}</Hint>
        </Box>
      ) : null}
      {!rows && !error ? <ActivityIndicator color={colors.primary} /> : null}
      {rows ? (
        <>
          <Usage rows={rows} from={from} today={today} sum={sum} period={period} setPeriod={setPeriod} />
          <View style={s.stageTabs} accessibilityRole="tablist">
            {tabs.map((x) => {
              const on = x.key === current?.key;
              return (
                <Pressable key={x.key} testID={`stage-${x.key}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(x.key)} style={[s.tile, s.stageTab, on && s.tileOn]}>
                  <Text style={[s.stageLabel, on && { color: colors.primary }]}>{x.label}</Text>
                  {x.about ? <Text style={s.tileSub}>{x.about}</Text> : null}
                  <Text style={s.tileLabel}>{x.item?.doc ? fill(r.answered, { n: x.item.doc.responses }) : x.item ? r.waiting : r.notLinked}</Text>
                </Pressable>
              );
            })}
          </View>
          {shown ? (
            <Survey key={shown.row.id} row={shown.row} doc={shown.doc} onRemove={owner ? () => void remove(shown.row.id) : undefined} />
          ) : current ? (
            <Card title={fill(r.notConnected, { name: current.label })} hint={owner ? r.notConnectedText : r.notConnectedViewer} />
          ) : null}
          {owner ? <Connect repo={repo} onDone={load} /> : null}
        </>
      ) : null}
    </ScrollView>
  );
}

// ---------- Аппын хэрэглээ ----------

function Usage({ rows, from, today, sum, period, setPeriod }: { rows: UsageRow[]; from: string; today: string; sum: Record<Metric, number>; period: Period; setPeriod: (p: Period) => void }) {
  const [metric, setMetric] = useState<Metric>('active');
  const wide = useWide();
  const buckets = series(rows, metric, from, today);
  const show = (m: Metric, n: number) => (m === 'seconds' ? duration(n) : n.toLocaleString('en-US'));
  const value = (m: Metric) => {
    if (m === 'active') return String(Math.round((10 * sum.active) / Math.max(1, dayCount(from, today))) / 10);
    if (m === 'seconds' && sum.seconds >= 3600) return fill(r.hoursShort, { h: (sum.seconds / 3600).toFixed(1) });
    return show(m, sum[m]);
  };
  const weekly = buckets.some((b) => b.from !== b.to);
  return (
    <Card
      title={r.usageTitle}
      hint={`${shortDay(from)}–${shortDay(today)}`}
    >
      <Line>
        {PERIODS.map((p) => (
          <Choice key={p} testID={`period-${p}`} label={r.period[p]} selected={period === p} onPress={() => setPeriod(p)} />
        ))}
      </Line>
      {rows.length === 0 ? (
        <Hint>{r.noUsage}</Hint>
      ) : (
        <>
          <View style={s.tiles}>
            {TILES.map((m) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityLabel={`${r.metric[m]}: ${value(m)}`}
                accessibilityState={{ selected: metric === m }}
                aria-pressed={metric === m}
                testID={`tile-${m}`}
                onPress={() => setMetric(m)}
                style={[s.tile, { flexBasis: wide ? 160 : 130 }, metric === m && s.tileOn]}
              >
                <Text style={s.tileLabel}>{r.metric[m]}</Text>
                <Text testID={`value-${m}`} style={s.tileValue}>
                  {value(m)}
                </Text>
                <Text style={s.tileSub}>{fill(r.sub[m], { t: duration(sum.opens ? sum.seconds / sum.opens : 0) })}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={s.sub}>
              {fill(weekly ? r.byWeek : r.byDay, { m: r.metric[metric] })}
            </Text>
            <Hint>{r.about[metric]}</Hint>
          </View>
          <Columns key={`${metric}-${period}`} data={buckets} show={(n) => show(metric, n)} />
          <Hint>{r.deviceNote}</Hint>
        </>
      )}
    </Card>
  );
}

const PLOT = 150;

/** Багана диаграмм: хулгана, товшилт, Tab-аар өдөр бүрийн тоог уншина. */
function Columns({ data, show }: { data: Bucket[]; show: (n: number) => string }) {
  const [at, setAt] = useState(data.length - 1);
  const max = Math.max(1, ...data.map((b) => b.n));
  const name = (b: Bucket) => (b.from === b.to ? shortDay(b.from) : `${shortDay(b.from)}–${shortDay(b.to)}`);
  const picked = data[at];
  const first = data[0];
  const last = data[data.length - 1];
  if (!picked || !first || !last) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text testID="chart-readout" accessibilityLiveRegion="polite" style={s.readout}>
        {`${name(picked)}: ${show(picked.n)}`}
      </Text>
      <View style={s.plot}>
        {data.map((b, i) => (
          <Pressable
            key={b.from}
            accessibilityRole="button"
            accessibilityLabel={`${name(b)}: ${show(b.n)}`}
            onPress={() => setAt(i)}
            onHoverIn={() => setAt(i)}
            onFocus={() => setAt(i)}
            style={s.slot}
          >
            <View style={[s.column, { height: b.n === 0 ? 2 : Math.max(4, (b.n / max) * PLOT) }, b.n === 0 && { backgroundColor: colors.border }, i === at && b.n > 0 && { backgroundColor: colors.primaryDark }]} />
          </Pressable>
        ))}
      </View>
      <View style={s.axis}>
        <Text style={s.axisText}>{shortDay(first.from)}</Text>
        {data.length > 1 ? <Text style={s.axisText}>{shortDay(last.to)}</Text> : null}
      </View>
    </View>
  );
}

// ---------- Судалгаа ----------

function Survey({ row, doc, onRemove }: { row: SurveyRow; doc: SurveyDoc | null; onRemove?: () => void }) {
  const [text, setText] = useState(false);
  const remove = onRemove ? <Confirm testID="survey-remove" label={r.remove} ask={r.removeAsk} onYes={onRemove} /> : null;
  if (!doc) {
    return (
      <Card title={r.waiting} hint={r.waitingText}>
        <Line>{remove}</Line>
      </Card>
    );
  }
  const scales = mainScales(doc);
  // Хүснэгт асуултын мөрүүдийг нэг карт болгоно.
  const cards: ({ q: SurveyQuestion } | { title: string; rows: SurveyQuestion[] })[] = [];
  for (const q of doc.questions) {
    if (q.answered === 0) continue;
    const last = cards[cards.length - 1];
    if (q.kind !== 'grid') cards.push({ q });
    else if (last && 'rows' in last && last.title === q.group) last.rows.push(q);
    else cards.push({ title: q.group, rows: [q] });
  }
  const tiles = highlights(doc);
  const dates = doc.first && doc.last ? `${isoDay(doc.first)}–${isoDay(doc.last)}` : '';
  return (
    <>
      <Card>
        <View style={s.surveyHead}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 2 }}>
            <Text accessibilityRole="header" style={s.surveyTitle}>
              {doc.title}
            </Text>
            <Hint>{[dates, row.updated_at ? fill(r.updated, { at: isoDay(row.updated_at) }) : ''].filter(Boolean).join(' · ')}</Hint>
          </View>
          <View style={s.hero}>
            <Text testID="survey-responses" style={s.heroValue}>
              {doc.responses}
            </Text>
            <Text style={s.heroLabel}>{r.respondents}</Text>
          </View>
        </View>
        {tiles.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <Text style={s.sub}>{r.keyFindings}</Text>
            <View style={s.tiles}>
              {tiles.map((x, i) => (
                <View key={i} style={s.finding}>
                  <Text style={s.findingValue}>{x.value}</Text>
                  <Text style={s.findingLabel}>{x.label}</Text>
                  <Text numberOfLines={3} style={s.findingAbout}>
                    {x.about}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <Box tone="warn">
            <Hint>{surveyLines(doc).slice(1).join(' ') || r.noResponses}</Hint>
          </Box>
        )}
        {doc.responses < 100 && tiles.length > 0 ? <Hint>{r.lineSmall}</Hint> : null}
        <Line>
          <Button icon="texts" testID="survey-text" label={text ? r.hideText : r.showText} onPress={() => setText(!text)} />
          {remove}
        </Line>
        {text ? (
          <View style={s.summary}>
            {surveyLines(doc).map((l) => (
              <View key={l} style={s.bullet}>
                <View style={s.dot} />
                <Text selectable style={s.body}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
      {scales.length > 1 ? <ScaleOverview list={scales} /> : null}
      {cards.length > 0 ? <Text style={s.section}>{r.byQuestion}</Text> : null}
      {cards.map((c, i) => ('q' in c ? <QuestionCard key={i} q={c.q} n={i + 1} /> : <GridCard key={i} title={c.title} rows={c.rows} n={i + 1} />))}
    </>
  );
}

/** Нэг асуулт = нэг карт (Google Form-ын «Хураангуй» шиг). */
function QuestionCard({ q, n }: { q: SurveyQuestion; n: number }) {
  const { title, note } = cleanTitle(q.title);
  return (
    <Card>
      <View style={s.qHead}>
        <Text style={s.qNumber}>{n}</Text>
        <View style={{ flex: 1, gap: space.xs }}>
          <Text accessibilityRole="header" style={s.qTitle}>
            {title}
          </Text>
          <Line>
            <Pill label={fill(r.answered, { n: q.answered })} />
            {q.kind === 'multi' ? <Pill tone="warn" label={note || r.multiTag} /> : note ? <Pill label={note} /> : null}
          </Line>
        </View>
      </View>
      {q.kind === 'scale' ? <ScaleChart q={q} /> : q.kind === 'multi' ? <RankedBars q={q} /> : <PartsBar q={q} />}
    </Card>
  );
}

/** Нэг сонголттой: бүхэл нь хэрхэн хуваагдсан (хэсэгчилсэн зурвас) + нэр, хувь, тоотой жагсаалт. */
function PartsBar({ q }: { q: SurveyQuestion }) {
  const color = (i: number) => chartCategory[i % chartCategory.length] ?? colors.primary;
  return (
    <View style={{ gap: space.lg }}>
      <View style={s.parts} accessible accessibilityRole="image" accessibilityLabel={q.options.map((o) => fill(r.bar, { label: o.label, n: o.n, p: percent(o.n, q.answered) })).join('. ')}>
        {q.options.map((o, i) => (o.n > 0 ? <View key={i} style={[s.part, { flexGrow: o.n, backgroundColor: color(i) }]} /> : null))}
      </View>
      <View style={{ gap: space.sm }}>
        {q.options.map((o, i) => (
          <View key={i} style={s.legendRow}>
            <View style={[s.swatch, { backgroundColor: color(i) }]} />
            <Text style={[s.body, { flex: 1 }]}>{o.label}</Text>
            <Text style={s.number}>{`${percent(o.n, q.answered)}%`}</Text>
            <Text style={s.count}>{o.n}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Олон сонголттой: хамгийн олон нь дээрээ. Нэг хүн хэд хэдийг сонгох тул нийлбэр 100%-иас их. */
function RankedBars({ q }: { q: SurveyQuestion }) {
  const list = [...q.options].sort((a, b) => b.n - a.n);
  return (
    <View style={{ gap: space.md }}>
      {list.map((o, i) => {
        const p = percent(o.n, q.answered);
        return (
          <View key={i} accessible accessibilityLabel={fill(r.bar, { label: o.label, n: o.n, p })} style={{ gap: 5 }}>
            <View style={s.optionHead}>
              <Text style={[s.body, { flex: 1 }]}>{o.label}</Text>
              <Text style={s.number}>{`${p}%`}</Text>
              <Text style={s.count}>{o.n}</Text>
            </View>
            <View style={s.track}>
              <View style={[s.fill, { width: `${p}%` }, i === 0 && { backgroundColor: colors.primaryDark }]} />
            </View>
          </View>
        );
      })}
      <Hint>{r.multiHint}</Hint>
    </View>
  );
}

const SCALE_H = 130;

/** 1–5 үнэлгээ: оноо бүрийг хэдэн хүн өгсөн (Google Form-ын багана шиг) + дундаж. */
function ScaleChart({ q }: { q: SurveyQuestion }) {
  const x = scaleStats(q);
  const top = Math.max(1, ...q.options.map((o) => o.n));
  return (
    <View style={s.scaleRow}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, gap: space.sm }}>
        <View style={s.scalePlot} accessible accessibilityRole="image" accessibilityLabel={q.options.map((o) => fill(r.bar, { label: o.label, n: o.n, p: percent(o.n, q.answered) })).join('. ')}>
          {q.options.map((o, i) => (
            <View key={i} style={s.scaleSlot}>
              <Text style={s.colValue}>{o.n}</Text>
              <View style={[s.scaleCol, { height: o.n === 0 ? 2 : Math.max(4, (o.n / top) * SCALE_H), backgroundColor: o.n === 0 ? colors.border : scaleStep(Number(o.label), x.max).fill }]} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {q.options.map((o, i) => (
            <Text key={i} style={[s.axisText, { flex: 1, textAlign: 'center' }]}>
              {o.label}
            </Text>
          ))}
        </View>
        {q.low || q.high ? (
          <View style={s.axis}>
            <Text style={s.axisText}>{q.low}</Text>
            <Text style={[s.axisText, { textAlign: 'right' }]}>{q.high}</Text>
          </View>
        ) : null}
      </View>
      <View style={s.meanBox}>
        <Text style={s.meanValue}>{x.mean.toFixed(1)}</Text>
        <Text style={s.heroLabel}>{fill(r.meanOf, { max: x.max })}</Text>
        <Text style={s.meanShare}>{fill(r.scaleShare, { p: x.share, hi: x.max - 1, max: x.max })}</Text>
      </View>
    </View>
  );
}

/** Оноо → 5 өнгөний аль нь (1–10 гэх мэт өөр хэмжүүрийг ч 5 алхамд буулгана). */
function scaleStep(v: number, max: number) {
  const i = Math.round(((v - 1) / Math.max(1, max - 1)) * (chartScale.length - 1));
  const k = Math.min(chartScale.length - 1, Math.max(0, i));
  return { fill: chartScale[k] ?? colors.active, ink: chartScaleInk[k] ?? colors.text };
}

/** «1 = …, 5 = …» тайлбар мөр. */
function ScaleLegend({ q }: { q: SurveyQuestion }) {
  const scored = q.options.filter((o) => Number.isFinite(score(o.label)));
  const max = scaleStats(q).max;
  // «1 - Огт тусгүй» → «Огт тусгүй»
  const words = (label: string | undefined) => (label ?? '').replace(/^\s*\d+\s*[-–—.:)]?\s*/, '');
  const low = q.low || words(scored[0]?.label);
  const high = q.high || words(scored[scored.length - 1]?.label);
  return (
    <View style={s.scaleLegend} accessible accessibilityLabel={`${low} … ${high}`}>
      {low ? <Text style={s.axisText}>{low}</Text> : null}
      {scored.map((o) => {
        const c = scaleStep(score(o.label), max);
        return (
          <Text key={o.label} style={[s.legendChip, { backgroundColor: c.fill, color: c.ink }]}>
            {score(o.label)}
          </Text>
        );
      })}
      {high ? <Text style={s.axisText}>{high}</Text> : null}
    </View>
  );
}

/** Нэг өгүүлбэр (эсвэл хүснэгтийн мөр): оноогоор хуваасан 100% зурвас ба дундаж. */
function StackRow({ q, label }: { q: SurveyQuestion; label: string }) {
  const x = scaleStats(q);
  const scored = q.options.filter((o) => Number.isFinite(score(o.label)));
  const skipped = x.skipped.filter((o) => o.n > 0);
  return (
    <View accessible accessibilityLabel={`${label}. ${fill(r.meanOf, { max: x.max })} ${x.mean.toFixed(1)}. ${scored.map((o) => `${score(o.label)}: ${percent(o.n, x.scored)}%`).join(', ')}`} style={{ gap: 6 }}>
      <View style={s.optionHead}>
        <Text style={[s.body, { flex: 1 }]}>{label}</Text>
        <Text style={s.number}>{x.mean.toFixed(1)}</Text>
      </View>
      <View style={s.parts}>
        {scored.map((o) => {
          if (o.n === 0) return null;
          const p = percent(o.n, x.scored);
          const c = scaleStep(score(o.label), x.max);
          return (
            <View key={o.label} style={[s.part, s.partCenter, { flexGrow: o.n, backgroundColor: c.fill }]}>
              {p >= 9 ? <Text style={[s.partText, { color: c.ink }]}>{`${p}%`}</Text> : null}
            </View>
          );
        })}
      </View>
      {skipped.length > 0 ? <Text style={s.tileSub}>{skipped.map((o) => fill(r.skipped, { label: o.label, n: o.n })).join(' · ')}</Text> : null}
    </View>
  );
}

/** Бүх 1–5 үнэлгээ: өгүүлбэр бүрийг оноогоор нь хуваасан 100% зурвас, дунджаар эрэмбэлсэн. */
function ScaleOverview({ list }: { list: SurveyQuestion[] }) {
  const rows = byMean(list);
  const first = rows[0];
  if (!first) return null;
  return (
    <Card title={r.scaleTitle} hint={r.scaleHint}>
      <ScaleLegend q={first} />
      <View style={{ gap: space.lg }}>
        {rows.map((q, i) => (
          <StackRow key={i} q={q} label={cleanTitle(q.title).title} />
        ))}
      </View>
    </Card>
  );
}

/** Хүснэгт асуулт (жишээ нь «Аппын хэсэг тус бүр танд хэр тустай байсан бэ?»): мөр бүр нэг зурвас. */
function GridCard({ title, rows, n }: { title: string; rows: SurveyQuestion[]; n: number }) {
  const { title: name, note } = cleanTitle(title);
  const first = rows[0];
  if (!first) return null;
  return (
    <Card>
      <View style={s.qHead}>
        <Text style={s.qNumber}>{n}</Text>
        <View style={{ flex: 1, gap: space.xs }}>
          <Text accessibilityRole="header" style={s.qTitle}>
            {name}
          </Text>
          <Line>
            <Pill label={fill(r.answered, { n: Math.max(...rows.map((q) => q.answered)) })} />
            {note ? <Pill label={note} /> : null}
          </Line>
        </View>
      </View>
      <Hint>{r.gridHint}</Hint>
      <ScaleLegend q={first} />
      <View style={{ gap: space.lg }}>
        {byMean(rows).map((q, i) => (
          <StackRow key={i} q={q} label={q.title} />
        ))}
      </View>
    </Card>
  );
}

/** Эзэмшигч Google Form холбоно: код үүсгэж, 5 алхмын зааврыг харуулна. */
function Connect({ repo, onDone }: { repo: AdminRepo; onDone: () => Promise<void> }) {
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<AdminErrorCode | null>(null);
  const make = () =>
    repo.newSurvey().then(
      (x) => {
        setCode(x);
        setCopied(false);
        setError(null);
        return onDone();
      },
      (e: unknown) => setError(e instanceof AdminError ? e.code : 'network'),
    );
  return (
    <Card title={r.connect} hint={r.connectHint}>
      {error ? (
        <Box tone="error">
          <Hint>{t.errors[error]}</Hint>
        </Box>
      ) : null}
      {code ? (
        <>
          {r.steps.map((x, i) => (
            <View key={x} style={s.bullet}>
              <Text style={s.step}>{i + 1}</Text>
              <Text style={s.body}>{x}</Text>
            </View>
          ))}
          <Line>
            <Button
              kind="primary"
              icon={copied ? 'check' : 'copy'}
              testID="survey-copy"
              label={copied ? r.copied : r.copyCode}
              onPress={() => void toClipboard(code).then(setCopied)}
            />
          </Line>
          <Field testID="survey-code" hint={r.codeOnce} value={code} multiline onChange={() => undefined} />
        </>
      ) : (
        <Line>
          <Button icon="link" testID="survey-new" label={r.makeCode} onPress={() => void make()} />
        </Line>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  page: { padding: space.xl, paddingBottom: 48, gap: space.lg, maxWidth: EDITOR_WIDTH + 2 * space.xl, width: '100%', alignSelf: 'center' },
  stageTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stageTab: { flexBasis: 140, paddingVertical: space.lg, paddingHorizontal: space.lg },
  stageLabel: { fontFamily: fonts.black, fontSize: font.lg, lineHeight: 28, color: colors.heading },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, minWidth: 0, gap: 2, padding: space.md, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surface },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.card, boxShadow: shadow.card },
  tileLabel: { fontFamily: fonts.regular, fontSize: font.sm, lineHeight: 19, color: colors.muted },
  tileValue: { fontFamily: fonts.black, fontSize: font.xl, lineHeight: 34, color: colors.heading },
  tileSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  sub: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.heading },
  readout: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.text },
  plot: { height: PLOT, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.borderDark },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 1 },
  column: { width: '100%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: colors.active },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  summary: { gap: space.sm, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 9, backgroundColor: colors.active },
  step: { flexShrink: 0, width: 26, height: 26, borderRadius: 13, overflow: 'hidden', textAlign: 'center', lineHeight: 26, fontFamily: fonts.black, fontSize: 14, color: colors.heading, backgroundColor: colors.primarySoft },
  body: { flexShrink: 1, fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.text },
  optionHead: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  number: { fontFamily: fonts.black, fontSize: 16, lineHeight: 24, color: colors.heading, minWidth: 44, textAlign: 'right' },
  count: { fontFamily: fonts.body, fontSize: font.sm, lineHeight: 24, color: colors.muted, minWidth: 24, textAlign: 'right' },
  track: { height: 12, borderRadius: 4, backgroundColor: colors.bg },
  fill: { height: 12, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.active },
  swatch: { flexShrink: 0, width: 16, height: 16, borderRadius: 4 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.lg },
  surveyHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.lg },
  surveyTitle: { fontFamily: fonts.black, fontSize: font.lg, lineHeight: 28, color: colors.heading },
  hero: { alignItems: 'flex-end' },
  heroValue: { fontFamily: fonts.black, fontSize: 48, lineHeight: 54, color: colors.heading },
  heroLabel: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  finding: { flexGrow: 1, flexBasis: 200, minWidth: 0, gap: 4, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface, borderLeftWidth: 4, borderLeftColor: colors.active },
  findingValue: { fontFamily: fonts.black, fontSize: font.xl, lineHeight: 32, color: colors.heading },
  findingLabel: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22, color: colors.text },
  findingAbout: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  section: { fontFamily: fonts.black, fontSize: font.lg, lineHeight: 28, color: colors.heading, marginTop: space.md },
  qHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  qNumber: { flexShrink: 0, width: 30, height: 30, borderRadius: 15, overflow: 'hidden', textAlign: 'center', lineHeight: 30, fontFamily: fonts.black, fontSize: 14, color: colors.heading, backgroundColor: colors.primarySoft },
  qTitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 24, color: colors.heading },
  parts: { flexDirection: 'row', gap: 2, height: 28 },
  part: { flexBasis: 0, minWidth: 0, borderRadius: 4 },
  partCenter: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  partText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 16 },
  scaleLegend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  legendChip: { width: 28, height: 22, borderRadius: 4, overflow: 'hidden', textAlign: 'center', lineHeight: 22, fontFamily: fonts.bold, fontSize: 13 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  scaleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.xl },
  scalePlot: { height: SCALE_H + 24, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.borderDark },
  scaleSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  scaleCol: { width: '70%', maxWidth: 56, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  colValue: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, color: colors.text },
  meanBox: { minWidth: 130, gap: 2, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.surface },
  meanValue: { fontFamily: fonts.black, fontSize: 40, lineHeight: 46, color: colors.heading },
  meanShare: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.text, maxWidth: 160 },
});

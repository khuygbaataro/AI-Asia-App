// «Тайлан»: аппын хэрэглээний нийт тоо, Google Form судалгааны нэгтгэл, хуулж авах дүгнэлт.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { chartSteps, colors, font, fonts, radius, shadow, space } from '../theme';
import { ubDay } from '../usage';
import type { Metric } from '../usage';
import { Box, Button, Card, Choice, Confirm, EDITOR_WIDTH, Field, fill, Hint, Line, Pill, t, Title, useWide } from './parts';
import { AdminError } from './repo';
import type { AdminErrorCode, AdminRepo } from './repo';
import { answeredScales, dayCount, duration, isoDay, parseSurvey, percent, reportText, scaleStats, series, shortDay, startOf, surveyLines, totals, usageLines } from './report';
import type { Bucket, Period, SurveyDoc, SurveyQuestion, SurveyRow, UsageRow } from './report';

const r = t.report;
const TILES: Metric[] = ['people', 'active', 'opens', 'seconds', 'moods', 'exercises', 'tests'];
const PERIODS: Period[] = [7, 30, 'all'];
const stepColor = (i: number, count: number) => chartSteps[count <= 1 ? 4 : Math.round((i * 4) / (count - 1))] ?? colors.primary;
/** Хөтөч хуулах эрхгүй (HTTP, хуучин хөтөч) бол false. */
const toClipboard = (text: string): Promise<boolean> => {
  try {
    return navigator.clipboard.writeText(text).then(() => true, () => false);
  } catch {
    return Promise.resolve(false);
  }
};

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
  // Хэд хэдэн судалгаа бол нэг нэгээр нь харуулна. Анх хамгийн сүүлд холбосныг биш, эхнийхийг.
  const [picked, setPicked] = useState<string | null>(null);
  const shown = docs.find((x) => x.row.id === picked) ?? docs[0];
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
          {docs.length > 1 ? (
            <View style={s.picker}>
              <Text style={s.sub}>{r.surveys}</Text>
              <Line>
                {docs.map((x, i) => (
                  <Choice key={x.row.id} testID={`survey-${i}`} label={x.doc?.title || r.waiting} selected={x.row.id === shown?.row.id} onPress={() => setPicked(x.row.id)} />
                ))}
              </Line>
            </View>
          ) : null}
          {shown ? <Survey key={shown.row.id} row={shown.row} doc={shown.doc} onRemove={owner ? () => void remove(shown.row.id) : undefined} /> : null}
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
  const remove = onRemove ? <Confirm testID="survey-remove" label={r.remove} ask={r.removeAsk} onYes={onRemove} /> : null;
  if (!doc) {
    return (
      <Card title={r.waiting} hint={r.waitingText}>
        <Line>{remove}</Line>
      </Card>
    );
  }
  const scales = answeredScales(doc);
  return (
    <>
      <Card title={doc.title} hint={row.updated_at ? fill(r.updated, { at: isoDay(row.updated_at) }) : undefined} right={<Pill tone="on" label={fill(r.responses, { n: doc.responses })} />}>
        <View style={s.summary}>
          <Text style={s.sub}>{r.summary}</Text>
          {surveyLines(doc).map((l) => (
            <View key={l} style={s.bullet}>
              <View style={s.dot} />
              <Text selectable style={s.body}>
                {l}
              </Text>
            </View>
          ))}
        </View>
        <Line>{remove}</Line>
      </Card>
      {scales.length > 0 ? <Scales list={scales} /> : null}
      {doc.questions.map((q, i) => (q.kind === 'scale' || q.answered === 0 ? null : <Options key={i} q={q} />))}
    </>
  );
}

function Options({ q }: { q: SurveyQuestion }) {
  const list = q.kind === 'multi' ? [...q.options].sort((a, b) => b.n - a.n) : q.options;
  return (
    <Card title={q.title} hint={fill(q.kind === 'multi' ? r.multi : r.choice, { n: q.answered })}>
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
                <View style={[s.fill, { width: `${p}%` }]} />
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function Scales({ list }: { list: SurveyQuestion[] }) {
  const first = list[0];
  return (
    <Card title={r.scaleTitle} hint={r.scaleHint}>
      {first ? (
        <View style={s.legend}>
          {first.low ? <Text style={s.axisText}>{first.low}</Text> : null}
          {first.options.map((o, i) => (
            <View key={i} style={s.key}>
              <View style={[s.swatch, { backgroundColor: stepColor(i, first.options.length) }]} />
              <Text style={s.axisText}>{o.label}</Text>
            </View>
          ))}
          {first.high ? <Text style={s.axisText}>{first.high}</Text> : null}
        </View>
      ) : null}
      {list.map((q, i) => {
        const x = scaleStats(q);
        return (
          <View key={i} style={[{ gap: space.sm }, i > 0 && s.rowLine]}>
            <View style={s.optionHead}>
              <Text style={[s.body, { flex: 1 }]}>{q.title}</Text>
              <Text style={s.mean}>{x.mean.toFixed(1)}</Text>
            </View>
            <View style={s.stack} accessible accessibilityRole="image" accessibilityLabel={q.options.map((o) => fill(r.bar, { label: o.label, n: o.n, p: percent(o.n, q.answered) })).join('. ')}>
              {q.options.map((o, j) =>
                o.n > 0 ? (
                  <View key={j} style={[s.segment, { flexGrow: o.n, backgroundColor: stepColor(j, q.options.length) }]}>
                    <Text style={[s.segmentText, j * 2 >= q.options.length - 1 && { color: colors.onPrimary }]}>{o.n}</Text>
                  </View>
                ) : null,
              )}
            </View>
            <Hint>{fill(r.scaleShare, { p: x.share, hi: x.max - 1, max: x.max })}</Hint>
          </View>
        );
      })}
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
  picker: { gap: space.sm, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.primarySoft },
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
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.lg },
  mean: { fontFamily: fonts.black, fontSize: font.lg, lineHeight: 26, color: colors.heading },
  stack: { flexDirection: 'row', gap: 2, height: 28 },
  segment: { flexBasis: 0, minWidth: 0, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
});

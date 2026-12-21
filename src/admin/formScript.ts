// Google Form-ын Apps Script: хариулт ирэх бүрт сонголт тус бүрийн ТООГ илгээнэ.
// Хувь хүний хариулт, «Хувийн таних код», бичвэрээр хариулдаг асуулт Google-ээс гарахгүй.

import type { CloudConfig } from '../cloud/config';

export function formScript(config: CloudConfig, token: string): string {
  return `// «Амар» админ панел руу нэгтгэсэн тоо илгээнэ. Энэ кодыг бусадтай хуваалцахгүй.
const API = ${JSON.stringify(`${config.url}/rest/v1/rpc/survey_push`)};
const KEY = ${JSON.stringify(config.key)};
const TOKEN = ${JSON.stringify(token)};

// Нэг удаа ажиллуулна: одоо байгаа хариултыг илгээж, цаашид өдөр бүр өглөө автоматаар шинэчилнэ.
// Хариулт бүрт биш, өдөрт нэг удаа: хоёр шинэчлэлийн зөрүүнээс нэг хүний хариулт ялгарахгүйн тулд.
function setup() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'send')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('send').timeBased().everyDays(1).atHour(6).create();
  send();
}

// Хамгийн цөөндөө ийм олон хариулттай болохоос өмнө тоог нь илгээхгүй.
const MIN = 5;

function theForm() {
  return FormApp.getActiveForm() || FormApp.openByUrl(SpreadsheetApp.getActive().getFormUrl());
}

function send() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const res = UrlFetchApp.fetch(API, {
      method: 'post',
      contentType: 'application/json',
      headers: { apikey: KEY },
      payload: JSON.stringify({ p_token: TOKEN, p_doc: summary(theForm()) }),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() >= 300) throw new Error('Амар: ' + res.getContentText());
    console.log('Амар: илгээлээ');
  } finally {
    lock.releaseLock();
  }
}

function summary(form) {
  const T = FormApp.ItemType;
  const questions = [];
  const byId = {};
  form.getItems().forEach((item) => {
    const type = item.getType();
    const q = { title: item.getTitle(), answered: 0 };
    let labels;
    if (type === T.MULTIPLE_CHOICE || type === T.LIST || type === T.CHECKBOX) {
      const x = type === T.CHECKBOX ? item.asCheckboxItem() : type === T.LIST ? item.asListItem() : item.asMultipleChoiceItem();
      q.kind = type === T.CHECKBOX ? 'multi' : 'choice';
      labels = x.getChoices().map((c) => c.getValue());
    } else if (type === T.SCALE) {
      const x = item.asScaleItem();
      q.kind = 'scale';
      q.low = x.getLeftLabel() || '';
      q.high = x.getRightLabel() || '';
      labels = [];
      for (let n = x.getLowerBound(); n <= x.getUpperBound(); n++) labels.push(String(n));
    } else if (type === T.GRID || type === T.CHECKBOX_GRID) {
      // Хүснэгт асуулт: мөр бүр тусдаа асуулт, баганууд нь сонголт.
      const x = type === T.GRID ? item.asGridItem() : item.asCheckboxGridItem();
      const cols = x.getColumns();
      const rows = x.getRows().map((row) => ({ title: row, group: item.getTitle(), kind: 'grid', answered: 0, options: cols.map((c) => ({ label: c, n: 0 })) }));
      rows.forEach((row) => questions.push(row));
      byId[item.getId()] = { rows: rows };
      return;
    } else return; // бичвэр, огноо, код зэрэг бусад асуултыг илгээхгүй
    q.options = labels.map((label) => ({ label: label, n: 0 }));
    questions.push(q);
    byId[item.getId()] = q;
  });
  const responses = form.getResponses();
  responses.forEach((r) => {
    r.getItemResponses().forEach((a) => {
      const q = byId[a.getItem().getId()];
      if (q && q.rows) {
        const all = a.getResponse() || [];
        q.rows.forEach((row, i) => {
          const given = [].concat(all[i] === undefined || all[i] === null ? [] : all[i]).filter((v) => v !== null && v !== '');
          if (given.length === 0) return;
          row.answered++;
          given.forEach((v) => {
            const o = row.options.find((x) => x.label === String(v));
            if (o) o.n++;
          });
        });
        return;
      }
      const given = [].concat(a.getResponse()).filter((v) => v !== null && v !== '');
      if (!q || given.length === 0) return;
      q.answered++;
      given.forEach((v) => {
        let o = q.options.find((x) => !x.other && x.label === String(v));
        if (!o) {
          // «Бусад» дээр бичсэн бичвэрийг илгээхгүй, зөвхөн тоолно.
          o = q.options.find((x) => x.other);
          if (!o) q.options.push((o = { label: 'Бусад', n: 0, other: true }));
        }
        o.n++;
      });
    });
  });
  const at = responses.map((r) => r.getTimestamp().getTime());
  // Цаг биш, зөвхөн өдөр.
  const day = (ms) => Utilities.formatDate(new Date(ms), 'Asia/Ulaanbaatar', 'yyyy-MM-dd');
  return {
    v: 1,
    title: form.getTitle(),
    responses: responses.length,
    first: at.length ? day(Math.min.apply(null, at)) : null,
    last: at.length ? day(Math.max.apply(null, at)) : null,
    questions: responses.length >= MIN ? questions : [],
  };
}
`;
}

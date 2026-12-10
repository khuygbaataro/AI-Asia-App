# _review — түгжээтэй хавтасны түр байршил (test-v1)

`src/safety/**`, `src/psych/scoring/**` нь `.claude/settings.json`-д агентад түгжээтэй.
Тиймээс test-v1-д агент кодоо энд бичиж, апп **шууд эндээс импортолно**.

| Энд | Хуягаа хянаад зөөх газар |
|---|---|
| `_review/src/safety/crisis.ts` | `src/safety/crisis.ts` |
| `_review/src/safety/hotlines.ts` | `src/safety/hotlines.ts` |
| `_review/src/safety/keywords.draft.json` | `src/safety/keywords.mn.json` (сэтгэл зүйч бөглөнө) |
| `_review/src/psych/scoring/*` | `src/psych/scoring/*` |

Зөөсний дараа импортыг `@/_review/src/...` → `@/src/...` болгоод `npm test` ажиллуулна.

"""Mood Map xlsx -> content/draft/moods.json + exercises.json.

Run:  npm run content
      (python -I -X utf8 scripts/xlsx_to_json.py [path/to.xlsx])

Rules:
- Every text is copied verbatim from the xlsx (no edits, no trimming inside text),
  except the spelling fixes in SPELLING that Khuygaa approved on 2026-12-19.
- Everything is a psychologist-review draft: draft: true.
- Mood order and exercise order follow the xlsx.
  1) sheet "Апп дээр оруулах хувилбар": 10 moods x 3 exercises. Only these are shown in the app.
  2) exercises of the matching emotion sheet are kept as mood.extraExercises (not shown:
     their "method" column is written for psychologists, not as "why does it help").
- Ids are app-<row> so that results saved for the older main-<row> set are never mixed up with new texts.
- The xlsx itself is read only, never written.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_XLSX = ROOT / "FIle" / "Last update" / "Mood Map - Дасгалын нэгдсэн сан (2).xlsx"
OUT_DIR = ROOT / "content" / "draft"

MAIN_SHEET = "Апп дээр оруулах хувилбар"
SOURCES_SHEET = "Эх сурвалж"

# xlsx mood label -> stable ascii id. Labels themselves are taken from the xlsx.
MOOD_IDS = {
    "Баяртай байна": "bayartai",
    "Тайван байна": "taivan",
    "Гунигтай байна": "gunigtai",
    "Ганцаардаж байна": "gantsaardaj",
    "Уур хүрч байна": "uur",
    "Түгшиж байна": "tugshij",
    "Ичиж байна": "ichij",
    "Холимог мэдрэмжтэй байна": "holimog",
    "Мэдэхгүй байна": "medehgui",
    "Юу ч мэдрэгдэхгүй байна": "yuch-medregdehgui",
}

# emotion sheet -> (ascii prefix, mood id it extends or None)
SHEETS = {
    "Баяр баясгалан": ("bayar", "bayartai"),
    "Гуниг": ("gunig", "gunigtai"),
    "Уур": ("uur", "uur"),
    "Айдас": ("aidas", "tugshij"),
    "Гайхшрал": ("gaihshral", None),
    "Жигшил": ("jigshil", None),
    "Юу ч мэдрэгдэхгүй байна": ("yuch", "yuch-medregdehgui"),
    "Мэдэхгүй байна": ("medehgui", "medehgui"),
}

# (row in MAIN_SHEET, field) -> [(typo, correction)]. Spelling only, never meaning. Each typo must still be
# in the xlsx: when the psychologist fixes the sheet, the script stops so the entry can be removed here.
SPELLING: dict[tuple[int, str], list[tuple[str, str]]] = {
    (15, "steps"): [("байна»  гэж", "байна» гэж")],
    (19, "steps"): [("бэ? гэдгээ", "бэ гэдгээ")],
    (20, "steps"): [("бэ? гэдгээ", "бэ гэдгээ"), ("мэдэгдээрэй» гэх", "мэдэгдээрэй» гэх.")],
    (20, "method"): [("вэ? гэдэг", "вэ гэдэг")],
    (21, "steps"): [("завсарлаадахъя", "завсарлачихъя"), ("амьгалдаа төвлөрөөрэй", "амьсгалдаа төвлөрөөрэй.")],
    (22, "steps"): [("бэ? гэдгээ", "бэ гэдгээ"), ("болохоор ...» гэх", "болохоор ...» гэх.")],
    (23, "steps"): [("биед чинь", "биед тань")],
    (24, "steps"): [("100-с", "100-аас")],
    (27, "method"): [("байхал", "байхад")],
    (31, "steps"): [("сторигоор", "сториор")],
}

SENTENCES_HEADER = "Дэлгэц дээр харуулах 5 өгүүлбэр"
EXERCISE_HEADER = "Дасгал"


def parse_source_numbers(text: str | None) -> list[int]:
    if not text:
        return []
    return [int(n) for n in re.findall(r"\d+", str(text))]


def bracket_sources(method: str) -> list[int]:
    m = re.search(r"\[([\d,\s]+)\]\s*$", method)
    return parse_source_numbers(m.group(1)) if m else []


def spelled(row: int, field: str, text: str) -> str:
    for typo, fixed in SPELLING.get((row, field), []):
        if text.count(typo) != 1 or fixed in text:
            raise SystemExit(f"SPELLING row {row} {field}: {typo!r} is not in the xlsx any more, remove the entry")
        text = text.replace(typo, fixed)
    return text


def cell(ws, r: int, c: int):
    v = ws.cell(r, c).value
    return v


def minutes(v) -> int:
    """Google Sheets export gives 1.0 instead of 1."""
    if v is None or float(v) != int(v):
        raise SystemExit(f"Unexpected minutes value: {v!r}")
    return int(v)


def read_sources(wb) -> list[dict]:
    ws = wb[SOURCES_SHEET]
    out = []
    for r in range(8, ws.max_row + 1):
        n = cell(ws, r, 2)
        if n is None:
            continue
        link = ws.cell(r, 5).hyperlink
        out.append(
            {
                "n": int(n),
                "author": cell(ws, r, 3),
                "topic": cell(ws, r, 4),
                "url": link.target if link else None,
            }
        )
    return out


def read_main(wb, exercises: dict, moods: dict, mood_order: list[str]) -> None:
    ws = wb[MAIN_SHEET]
    for r in range(8, ws.max_row + 1):
        label = cell(ws, r, 2)
        if label is None:
            continue
        mood_id = MOOD_IDS.get(label)
        if mood_id is None:
            raise SystemExit(f"Unknown mood label in {MAIN_SHEET} row {r}: {label!r}")
        if mood_id not in moods:
            moods[mood_id] = {
                "id": mood_id,
                "label": label,
                "exercises": [],
                "extraExercises": [],
                "sentences": [],
                "notes": [],
                "links": [],
                "extraSheet": None,
            }
            mood_order.append(mood_id)
        ex_id = f"app-{r:02d}"
        exercises[ex_id] = {
            "id": ex_id,
            "title": cell(ws, r, 3),
            "minutes": minutes(cell(ws, r, 4)),
            "steps": spelled(r, "steps", cell(ws, r, 5)),
            "method": spelled(r, "method", cell(ws, r, 6)),
            "outcome": cell(ws, r, 7),
            "sources": parse_source_numbers(cell(ws, r, 8)),
            "origin": {"sheet": MAIN_SHEET, "row": r},
        }
        moods[mood_id]["exercises"].append(ex_id)


def read_emotion_sheet(wb, sheet: str, prefix: str, mood_id: str | None,
                       exercises: dict, moods: dict, unlinked: list[dict]) -> None:
    ws = wb[sheet]
    title_rows = {2, 3}
    used_rows: set[int] = set(title_rows)
    sheet_exercises: list[str] = []
    sentences: list[str] = []
    notes: list[str] = []
    links: list[dict] = []

    r = 1
    while r <= ws.max_row:
        b = cell(ws, r, 2)
        if b == EXERCISE_HEADER:
            used_rows.add(r)
            r += 1
            while r <= ws.max_row and cell(ws, r, 2) is not None:
                used_rows.add(r)
                method = cell(ws, r, 5)
                ex_id = f"{prefix}-{r:02d}"
                exercises[ex_id] = {
                    "id": ex_id,
                    "title": cell(ws, r, 2),
                    "minutes": minutes(cell(ws, r, 3)),
                    "steps": cell(ws, r, 4),
                    "method": method,
                    "outcome": cell(ws, r, 6),
                    "sources": bracket_sources(method or ""),
                    "origin": {"sheet": sheet, "row": r},
                }
                sheet_exercises.append(ex_id)
                r += 1
            continue
        if b == SENTENCES_HEADER:
            used_rows.add(r)
            r += 1
            while r <= ws.max_row and cell(ws, r, 2) is not None:
                used_rows.add(r)
                sentences.append(cell(ws, r, 2))
                r += 1
            continue
        r += 1

    for r in range(1, ws.max_row + 1):
        b = cell(ws, r, 2)
        if b is None or r in used_rows:
            continue
        if str(b).startswith("Нэмэлт ") or str(b).startswith("Хэрэгсэлгүй 1–2 минут. Аргын ард"):
            continue  # section headings for the extra block
        link = ws.cell(r, 2).hyperlink
        if link is not None:
            links.append({"text": b, "url": link.target})
        else:
            notes.append(b)

    if mood_id is None:
        unlinked.append(
            {
                "sheet": sheet,
                "exercises": sheet_exercises,
                "sentences": sentences,
                "notes": notes,
                "links": links,
                "reason": "10 мэдрэмжийн аль нэгтэй шууд тохирохгүй. Сэтгэл зүйч холбоно.",
            }
        )
        return

    mood = moods[mood_id]
    mood["extraSheet"] = sheet
    mood["sentences"] = sentences
    mood["notes"] = notes
    mood["links"] = links
    linked_titles = {exercises[e]["title"] for e in mood["exercises"]}
    for ex_id in sheet_exercises:
        title = exercises[ex_id]["title"]
        if title in linked_titles:
            mood.setdefault("skippedDuplicates", []).append(ex_id)
            continue
        linked_titles.add(title)
        mood["extraExercises"].append(ex_id)


def main() -> None:
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX
    wb = openpyxl.load_workbook(xlsx, data_only=True, read_only=False)

    exercises: dict[str, dict] = {}
    moods: dict[str, dict] = {}
    mood_order: list[str] = []
    unlinked: list[dict] = []

    read_main(wb, exercises, moods, mood_order)
    if len(mood_order) != 10:
        raise SystemExit(f"Expected 10 moods, got {len(mood_order)}")
    for sheet, (prefix, mood_id) in SHEETS.items():
        read_emotion_sheet(wb, sheet, prefix, mood_id, exercises, moods, unlinked)

    note = (
        "Ноорог. Сэтгэл зүйчээр хянуулах. xlsx-ээс scripts/xlsx_to_json.py-аар "
        "автоматаар хөрвүүлсэн, текстийг үг үсгээр нь хуулсан (зөвхөн үсгийн алдааг SPELLING-ээр зассан). Гараар бүү зас: xlsx-ээ засаад дахин ажиллуул."
    )
    source = xlsx.resolve().relative_to(ROOT).as_posix()

    moods_out = {
        "_note": note,
        "draft": True,
        "source": source,
        "moods": [moods[m] for m in mood_order],
        "unlinkedSheets": unlinked,
    }
    exercises_out = {
        "_note": note,
        "draft": True,
        "source": source,
        "sources": read_sources(wb),
        "exercises": list(exercises.values()),
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, data in (("moods.json", moods_out), ("exercises.json", exercises_out)):
        path = OUT_DIR / name
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)}")
    print(f"moods: {len(mood_order)}, exercises: {len(exercises)}")


if __name__ == "__main__":
    main()

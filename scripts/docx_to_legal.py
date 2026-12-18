"""Нууцлалын бодлого, үйлчилгээний нөхцөлийн Word-ыг content/draft/legal.json болгоно.

Ажиллуулах: python -I -X utf8 scripts/docx_to_legal.py <terms.docx> <privacy.docx>
Текстийг үг үсгээр нь хуулна. Ганц засвар: FIXES (доор шалтгаантай).
"""
import json
import pathlib
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"

# Нөхцөлийн эхний самбарт 1800-1008, харин 3.4-т 1800-2000 гэж зөрсөн. Буруу дугаар аюултай тул
# 3.4 болон CLAUDE.md-ийн зөвшөөрсөн ганц дугаарт (1800-2000) тааруулав. Нандиа эх файлдаа засна.
FIXES = {"1800-1008": "1800-2000"}


def text(p):
    out = []
    for t in p.iter():
        if t.tag == W + "t":
            out.append(t.text or "")
        elif t.tag == W + "br":
            out.append("\n")
        elif t.tag == W + "tab":
            out.append(" ")
    s = "".join(out)
    for a, b in FIXES.items():
        s = s.replace(a, b)
    return s.strip()


def blocks(path):
    body = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml")).find(W + "body")
    res = []

    def para(p):
        raw = text(p)
        style = p.find(f"{W}pPr/{W}pStyle")
        style = style.get(W + "val") if style is not None else ""
        listed = p.find(f"{W}pPr/{W}numPr") is not None
        for line in filter(None, (x.strip() for x in raw.split("\n"))):
            if style == "Heading1" or re.match(r"^\d+\. [А-ЯӨҮЁ]+ ЗҮЙЛ:", line):
                kind = "h1"
            elif style == "Heading2":
                kind = "h2"
            elif listed or line.startswith("•"):
                kind = "li"
                line = line.lstrip("• ").strip()
            else:
                kind = "p"
            res.append({"type": kind, "text": line})

    for c in body:
        if c.tag == W + "p":
            para(c)
        elif c.tag == W + "tbl":
            for tr in c.iter(W + "tr"):
                cells = [[x for p in tc.iter(W + "p") for x in text(p).split("\n") if x.strip()] for tc in tr.findall(W + "tc")]
                if len(cells) == 1:
                    lines = cells[0]
                    res.append({"type": "warn", "text": "\n".join(x.strip() for x in lines)})
                else:
                    res.append({"type": "meta", "text": " ".join(" ".join(x) for x in cells).strip()})
    return res


terms, privacy = (blocks(a) for a in sys.argv[1:3])
out = {
    "_note": "Word эхээс scripts/docx_to_legal.py-аар үүсгэсэн. Гараар засахгүй. Эх: FIle/Last update/ (Нандиа, 2026-12-18).",
    "draft": True,
    "version": "2026-12-18",
    "contactEmail": "amarappmgl@gmail.com",
    "docs": {
        "terms": {"heading": "Үйлчилгээний нөхцөл", "title": terms[0]["text"], "blocks": terms[1:]},
        "privacy": {"heading": "Нууцлалын бодлого", "title": privacy[0]["text"], "blocks": privacy[1:]},
    },
}
dest = pathlib.Path(__file__).resolve().parent.parent / "content" / "draft" / "legal.json"
dest.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(dest, len(terms), len(privacy))

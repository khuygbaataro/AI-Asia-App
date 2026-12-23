"""Нууцлалын бодлого, үйлчилгээний нөхцөлийн Word-ыг content/draft/legal.json болгоно.

Ажиллуулах: python -I -X utf8 scripts/docx_to_legal.py <terms.docx> <privacy.docx>
Текстийг үг үсгээр нь хуулна. Засвар: FIXES, нэмэлт: PRIVACY_ADD (доор шалтгаантай).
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


# Хуягаагийн шийдвэр (2026-12-19): дуугаар тэмдэглэл бичих (OpenAI) хэсгийг бодлогод нэмэв. Эх Word-д байхгүй.
# Түлхүүр = аль мөрийн ард орох (эхлэл нь). Эх Word-д орсны дараа эндээс хасна.
PRIVACY_DATE = ("2026 оны 12 сарын 18", "2026 оны 12 сарын 24")
PRIVACY_ADD = {
    # 2026-12-24: эхний дэлгэцээс Google, серверийн тайлбарыг энд шилжүүлэв.
    "Хэрэглэгч серверт хадгалах сонголт хийсэн": [
        ("h2", "3.3 Google бүртгэлээр нэвтрэх"),
        ("li", "Заавал биш: Аппликейшныг нэвтрэхгүйгээр бүтнээр нь ашиглаж болно."),
        ("li", "Хадгалах мэдээлэл: Google бүртгэлийн и-мэйл, нэр, профайл зургийн холбоос. Зөвхөн нэвтрэхэд хэрэглэнэ. Зар сурталчилгаанд ашиглахгүй, бусдад зарахгүй."),
        ("li", "Гадаад улсад хадгалах: Эдгээр мэдээлэл Supabase үйлчилгээний Бүгд Найрамдах Солонгос Улсын Сөүл хот дахь серверт дамжиж, хадгалагдана. Хэрэглэгч \"Google-ээр нэвтрэх\" товчийг дарснаар үүнийг зөвшөөрнө."),
        ("li", "Нэвтэрсэн ч мэдрэмж, нойр, стресс, тестийн хариу, тэмдэглэл энэ сервер рүү дамжихгүй, зөвхөн тухайн төхөөрөмж дээр хадгалагдана."),
    ],
    "AI Чатботын бичвэр:": [
        ("li", "Дуут тэмдэглэлийн бичлэг: Хэрэглэгч тэмдэглэлээ дуугаар бичих сонголтыг ашигласан үед хийсэн ярианы бичлэг (нэг удаад 2 минут хүртэл). Текст болгосны дараа бичлэгийг Аппликейшн болон манай сервер хадгалахгүй."),
    ],
    "Аноним байдал:": [
        ("li", "Хамт дамжих мэдээлэл: Хариултыг тохируулахын тулд тухайн өдрийн мэдрэмж, нойр, стресс, хийсэн дасгалын тоо чатын бичвэртэй хамт дамжина. Тэмдэглэл, тестийн хариу дамжихгүй."),
        ("li", "Чатын хадгалалт: Аппликейшн болон манай сервер яриаг хадгалахгүй. Anthropic өөрийн нөхцөл, бодлогын дагуу түр хугацаанд хадгалж болно. AI чатыг \"Тохиргоо\" хэсгээс хүссэн үедээ унтрааж болно."),
        ("h2", "4.1 Дуугаар тэмдэглэл бичих (OpenAI API)"),
        ("p", "Хэрэглэгч өдрийн тэмдэглэлээ дуугаар бичих сонголтыг ашиглавал ярианы бичлэгийг OpenAI компанийн API текст болгон хөрвүүлнэ:"),
        ("li", "Зөвшөөрөл: Энэ нь заавал биш сонголт. Анх ашиглахаас өмнө Аппликейшн тусад нь зөвшөөрөл авах бөгөөд \"Тохиргоо\" хэсгээс хүссэн үедээ унтрааж болно."),
        ("li", "Дамжуулах мэдээлэл: Зөвхөн тухайн ярианы бичлэг АНУ-ын OpenAI компанийн серверт шифрлэгдэн дамжина. Хэрэглэгчийн нэр, и-мэйл, утасны дугаар, тестийн хариуг хамт дамжуулахгүй. Харин бичлэгт өөрөө хэлсэн зүйл хамт дамжих тул нэр, утас, хаяг зэрэг хувийн мэдээллээ хэлэхгүй байхыг зөвлөж байна."),
        ("li", "Хадгалалт: Аппликейшн болон манай сервер бичлэгийг хадгалахгүй. Буцаж ирсэн текстийг хэрэглэгч өөрөө хадгалбал зөвхөн тухайн төхөөрөмж дээр хадгалагдана. OpenAI өөрийн нөхцөл, бодлогын дагуу мэдээллийг түр хугацаанд хадгалж болно."),
        ("li", "Гадаад улс руу дамжуулах: AI чатбот болон дуугаар бичих сонголтыг ашиглахад холбогдох мэдээлэл Монгол Улсаас гадагш, АНУ-ын компанийн серверт дамжина. Эдгээрийг ашиглахгүйгээр Аппликейшны бусад хэсгийг бүрэн ашиглах боломжтой."),
        ("h2", "4.2 Амартай дуугаар ярилцах (OpenAI, Чимэгэ)"),
        ("li", "Заавал биш: Чатад дуугаар ярилцах сонголтыг \"Ярьж эхлэх\" товч дарж эхлүүлнэ. Үүнээс өмнө микрофон нээгдэхгүй. Бичгээр ярилцах боломж хэвээр."),
        ("li", "Дамжуулах мэдээлэл: Ярианы бичлэг Чимэгэ Системс компанид очиж текст болно. Тэр үйлчилгээ ажиллахгүй бол бичлэг OpenAI компанид очно. Тэр текст чатын бичвэртэй ижил журмаар Anthropic руу дамжина. AI-ийн хариуны текст Чимэгэ Системс компанид очиж дуу болно. Нэр, и-мэйл, тестийн хариуг хамт дамжуулахгүй. OpenAI, Anthropic компанийн сервер Монгол Улсаас гадна байрлана."),
        ("li", "Хадгалалт: Аппликейшн болон манай сервер ярианы бичлэг, хариуны дууг хадгалахгүй. Эдгээр компани өөрийн нөхцөл, бодлогын дагуу мэдээллийг түр хугацаанд хадгалж болно."),
    ],
}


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


def with_additions(src):
    res, used = [], set()
    for b in src:
        res.append({**b, "text": b["text"].replace(*PRIVACY_DATE)})
        for k, extra in PRIVACY_ADD.items():
            if b["text"].startswith(k):
                used.add(k)
                res += [{"type": t, "text": x} for t, x in extra]
    if used != set(PRIVACY_ADD):
        sys.exit(f"Word-ын бүтэц өөрчлөгдсөн, нэмэлтийн байр олдсонгүй: {set(PRIVACY_ADD) - used}")
    return res


terms, privacy = (blocks(a) for a in sys.argv[1:3])
privacy = with_additions(privacy)
out = {
    "_note": "Word эхээс scripts/docx_to_legal.py-аар үүсгэсэн. Гараар засахгүй. Эх: FIle/Last update/ (Нандиа, 2026-12-18).",
    "draft": True,
    "version": "2026-12-18",
    "contactEmail": "amarappmgl@gmail.com",
    "docs": {
        "terms": {"heading": "Үйлчилгээний нөхцөл", "title": terms[0]["text"], "blocks": terms[1:]},
        "privacy": {"heading": "Нууцлалын бодлого", "version": "2026-12-24", "title": privacy[0]["text"], "blocks": privacy[1:]},
    },
}
dest = pathlib.Path(__file__).resolve().parent.parent / "content" / "draft" / "legal.json"
dest.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(dest, len(terms), len(privacy))

#!/usr/bin/env python3
"""2D зургаас Meshy API v2 ашиглан 3D (GLB) загвар үүсгэнэ, шалгана, каталогт бүртгэнэ.

Жишээ:
    python scripts/generate_3d.py --image assets/3d/concepts/bankhar.png --name bankhar --kind character --dry-run
    python scripts/generate_3d.py --image assets/3d/concepts/bankhar.png --name bankhar --kind character
    python scripts/generate_3d.py --check assets/3d/inbox/bankhar.glb --kind character
    python scripts/generate_3d.py --approve bankhar
    python scripts/generate_3d.py --reject bankhar --reason "дөрвөн нүдний толбогүй"

MESHY_API_KEY, MESHY_CREDITS_PER_DAY-г .env файлаас эсвэл орчны хувьсагчаас уншина.
Зөвхөн Python стандарт сан ашиглана (Windows, macOS, Linux).
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import mimetypes
import os
import re
import shutil
import struct
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets" / "3d"
INBOX = ASSETS / "inbox"
MODELS = ASSETS / "models"
CATALOG = ASSETS / "catalog.json"
API_BASE = "https://api.meshy.ai/openapi/v2"

LIMITS = {
    "character": {"triangles": 20_000, "bytes": 2 * 1024 * 1024},
    "furniture": {"triangles": 5_000, "bytes": 2 * 1024 * 1024},
    "wearable": {"triangles": 3_000, "bytes": 1 * 1024 * 1024},
    "structure": {"triangles": 15_000, "bytes": 2 * 1024 * 1024},
}
CREDITS_PER_CALL = 30
ALLOWED_IMAGE = {".png", ".jpg", ".jpeg", ".webp"}
MAX_IMAGE_BYTES = 20 * 1024 * 1024
POLL_TIMEOUT_S = 15 * 60
TERMINAL = {"SUCCEEDED", "FAILED", "CANCELED"}

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")  # Windows консолд кирилл зөв харагдана


# ---------- .env ----------

def load_env() -> None:
    """.env файлын KEY=VALUE мөрүүдийг орчны хувьсагчид нэмнэ (байгааг дарахгүй)."""
    path = ROOT / ".env"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.split("#", 1)[0].strip().strip('"').strip("'")
        os.environ.setdefault(key.strip(), value)


# ---------- каталог ----------

def load_catalog() -> list[dict]:
    if CATALOG.exists():
        return json.loads(CATALOG.read_text(encoding="utf-8"))
    return []


def save_catalog(entries: list[dict]) -> None:
    CATALOG.parent.mkdir(parents=True, exist_ok=True)
    CATALOG.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def find_entry(entries: list[dict], name: str) -> dict:
    for e in reversed(entries):
        if e["name"] == name:
            return e
    sys.exit(f"Каталогт '{name}' олдсонгүй")


def daily_budget() -> int:
    try:
        return int(os.environ.get("MESHY_CREDITS_PER_DAY", "300"))
    except ValueError:
        return 300


def credits_used_today(entries: list[dict]) -> int:
    today = dt.date.today().isoformat()
    return sum(CREDITS_PER_CALL for e in entries if e.get("created_at", "").startswith(today))


# ---------- GLB шалгалт ----------

def glb_stats(path: Path) -> dict:
    data = path.read_bytes()
    if len(data) < 20:
        raise ValueError("файл хэт жижиг, GLB биш")
    magic, version, _length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF":
        raise ValueError("GLB биш")
    chunk_len, chunk_type = struct.unpack_from("<II", data, 12)
    if chunk_type != 0x4E4F534A:
        raise ValueError("эхний chunk JSON биш")
    gltf = json.loads(data[20:20 + chunk_len].decode("utf-8"))

    accessors = gltf.get("accessors", [])
    triangles = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if prim.get("mode", 4) != 4:
                continue
            if "indices" in prim:
                triangles += accessors[prim["indices"]]["count"] // 3
            elif "POSITION" in prim.get("attributes", {}):
                triangles += accessors[prim["attributes"]["POSITION"]]["count"] // 3

    used = set(gltf.get("extensionsUsed", []))
    return {
        "bytes": len(data),
        "triangles": triangles,
        "draco": "KHR_draco_mesh_compression" in used,
        "textures": len(gltf.get("images", [])),
    }


def check_limits(stats: dict, kind: str) -> list[str]:
    lim = LIMITS[kind]
    problems = []
    if stats["triangles"] > lim["triangles"]:
        problems.append(f"гурвалжин {stats['triangles']:,} > {lim['triangles']:,}")
    if stats["bytes"] > lim["bytes"]:
        problems.append(f"хэмжээ {stats['bytes'] / 1e6:.1f} MB > {lim['bytes'] / 1e6:.1f} MB")
    if stats["draco"]:
        problems.append("Draco шахалттай (Android дээр асуудал гарч болзошгүй)")
    return problems


# ---------- Meshy API ----------

def image_to_data_uri(image: str) -> str:
    if image.startswith(("http://", "https://", "data:")):
        return image
    path = Path(image)
    if not path.exists():
        sys.exit(f"Зураг олдсонгүй: {path}")
    if path.suffix.lower() not in ALLOWED_IMAGE:
        sys.exit(f"Зөвхөн {', '.join(sorted(ALLOWED_IMAGE))} зураг")
    raw = path.read_bytes()
    if len(raw) > MAX_IMAGE_BYTES:
        sys.exit("Зураг 20 MB-аас их байна")
    mime = mimetypes.guess_type(path.name)[0] or "image/png"
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def build_request(image_uri: str, kind: str, texture_model: str) -> dict:
    return {
        "image_url": image_uri,
        "ai_model": "latest",
        "should_texture": True,
        "texture_model": texture_model,
        "enable_pbr": False,
        "target_formats": ["glb"],
        "should_remesh": True,
        "topology": "triangle",
        "target_polycount": LIMITS[kind]["triangles"],
    }


def api_call(method: str, url: str, key: str, body: dict | None = None) -> tuple[dict, dict]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.loads(resp.read().decode("utf-8") or "{}"), dict(resp.headers)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")[:500]
        sys.exit(f"Meshy API алдаа {e.code}: {detail}")


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as resp, dest.open("wb") as f:
        shutil.copyfileobj(resp, f)


def generate(args: argparse.Namespace) -> int:
    entries = load_catalog()
    budget = daily_budget()
    used = credits_used_today(entries)
    if used + CREDITS_PER_CALL > budget:
        print(f"Өдрийн кредитийн хязгаар хүрлээ ({used}/{budget}). Хуягаагаас зөвшөөрөл ав.")
        return 2

    body = build_request(image_to_data_uri(args.image), args.kind, args.texture_model)

    if args.dry_run:
        shown = dict(body, image_url=body["image_url"][:60] + "…")
        print("POST", f"{API_BASE}/image-to-3d")
        print(json.dumps(shown, ensure_ascii=False, indent=2))
        print(f"Өнөөдөр ашигласан: {used}, энэ дуудлага ~{CREDITS_PER_CALL} кредит, хязгаар: {budget}")
        return 0

    key = os.environ.get("MESHY_API_KEY")
    if not key:
        print("MESHY_API_KEY тохируулаагүй байна (.env-ээ шалга).")
        return 1

    task, headers = api_call("POST", f"{API_BASE}/image-to-3d", key, body)
    task_id = task.get("id") or task.get("result")
    if not task_id and headers.get("Location"):
        task_id = headers["Location"].rstrip("/").split("/")[-1]
    if not task_id:
        print("Task id олдсонгүй:", json.dumps(task)[:300])
        return 1
    print(f"Task үүслээ: {task_id}")

    wait = int(headers.get("Retry-After", "5") or 5)
    started = time.monotonic()
    status = "?"
    while True:
        time.sleep(max(wait, 3))
        task, headers = api_call("GET", f"{API_BASE}/tasks/{task_id}", key)
        status = task.get("status", "?")
        print(f"  төлөв: {status} {task.get('progress', '')}")
        if status in TERMINAL:
            break
        if time.monotonic() - started > POLL_TIMEOUT_S:
            print("Хугацаа хэтэрлээ. Дараа нь task id-аар шалгана уу.")
            return 1
        wait = int(headers.get("Retry-After", "10") or 10)

    entry = {
        "name": args.name,
        "kind": args.kind,
        "source": str(args.image),
        "task_id": task_id,
        "texture_model": body["texture_model"],
        "target_polycount": body["target_polycount"],
        "created_at": dt.datetime.now().isoformat(timespec="seconds"),
        "status": "inbox" if status == "SUCCEEDED" else "failed",
        "notes": args.notes or "",
    }

    if status != "SUCCEEDED":
        entry["reason"] = json.dumps(task.get("task_error") or status, ensure_ascii=False)
        entries.append(entry)
        save_catalog(entries)
        print(f"Амжилтгүй: {entry['reason']}")
        return 1

    output = task.get("output", {})
    glb_url = output.get("model_urls", {}).get("glb")
    if not glb_url:
        print("GLB холбоос олдсонгүй:", json.dumps(output)[:300])
        return 1
    glb_path = INBOX / f"{args.name}.glb"
    download(glb_url, glb_path)
    if output.get("thumbnail_url"):
        download(output["thumbnail_url"], INBOX / f"{args.name}.png")

    stats = glb_stats(glb_path)
    problems = check_limits(stats, args.kind)
    entry.update({"triangles": stats["triangles"], "bytes": stats["bytes"], "problems": problems})
    entries.append(entry)
    save_catalog(entries)

    print(f"Хадгаллаа: {glb_path.relative_to(ROOT)}")
    print(f"  гурвалжин: {stats['triangles']:,}, хэмжээ: {stats['bytes'] / 1e6:.2f} MB")
    for p in problems:
        print(f"  ! {p}")
    print("Дараа нь: апп дээр туршаад --approve эсвэл --reject --reason ...")
    return 0


# ---------- батлах / татгалзах / шалгах ----------

def approve(name: str) -> int:
    entries = load_catalog()
    entry = find_entry(entries, name)
    src = INBOX / f"{name}.glb"
    if not src.exists():
        print(f"{src.relative_to(ROOT)} олдсонгүй")
        return 1
    MODELS.mkdir(parents=True, exist_ok=True)
    shutil.move(str(src), MODELS / f"{name}.glb")
    thumb = INBOX / f"{name}.png"
    if thumb.exists():
        shutil.move(str(thumb), MODELS / f"{name}.png")
    entry["status"] = "approved"
    entry["decided_at"] = dt.datetime.now().isoformat(timespec="seconds")
    save_catalog(entries)
    print(f"Батлагдлаа: assets/3d/models/{name}.glb")
    return 0


def reject(name: str, reason: str) -> int:
    if not reason.strip():
        print("Татгалзсан шалтгаанаа --reason-оор заавал бич.")
        return 1
    entries = load_catalog()
    entry = find_entry(entries, name)
    entry["status"] = "rejected"
    entry["reason"] = reason
    entry["decided_at"] = dt.datetime.now().isoformat(timespec="seconds")
    save_catalog(entries)
    for ext in (".glb", ".png"):
        (INBOX / f"{name}{ext}").unlink(missing_ok=True)
    print(f"Татгалзлаа: {name} — {reason}")
    return 0


def check(path: str, kind: str) -> int:
    stats = glb_stats(Path(path))
    problems = check_limits(stats, kind)
    print(json.dumps(stats, indent=2))
    for p in problems:
        print(f"! {p}")
    return 1 if problems else 0


def main() -> int:
    load_env()
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--image", help="2D зураг (файл, URL)")
    p.add_argument("--name", help="загварын нэр, латин жижиг үсгээр (bankhar, avdar)")
    p.add_argument("--kind", choices=sorted(LIMITS), default="character")
    p.add_argument("--texture-model", default="meshy-7", help="meshy-7 | meshy-n1 | meshy-6-lite")
    p.add_argument("--notes", help="юуг анхаарсан")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--check", metavar="GLB")
    p.add_argument("--approve", metavar="NAME")
    p.add_argument("--reject", metavar="NAME")
    p.add_argument("--reason", default="")
    args = p.parse_args()

    if args.approve:
        return approve(args.approve)
    if args.reject:
        return reject(args.reject, args.reason)
    if args.check:
        return check(args.check, args.kind)
    if not (args.image and args.name):
        p.error("--image ба --name хоёулаа хэрэгтэй")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", args.name):
        p.error("--name зөвхөн латин жижиг үсэг, тоо, зураас")
    return generate(args)


if __name__ == "__main__":
    raise SystemExit(main())

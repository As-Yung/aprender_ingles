#!/usr/bin/env python3
"""
Helper to add clips to "Scene Practice" (src/modules/scenes/catalog.ts).

For each candidate in scripts/scene-candidates.json it searches YouTube, keeps only uploads from the
official channels listed for that candidate (studio / network / licensed clip channel), checks the
video can be embedded, and reads its English captions (human-made preferred) to measure speech
speed and to let a person pick a SHORT excerpt (a few lines) for the exercise.
Full captions are never committed: the results only live in the job annotations / artifact.

Uso: python scripts/find-scenes.py scripts/scene-candidates.json build/scene-research.json
     python scripts/find-scenes.py --annotate build/scene-research.json <part 0-4>
(needs internet: GitHub Actions → "Investigar escenas")
"""
import json
import re
import sys
import time

if sys.argv[1] == "--annotate":
    data = json.load(open(sys.argv[2], encoding="utf8"))
    part = int(sys.argv[3])
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    size = 6000
    chunks = [text[i : i + size] for i in range(0, len(text), size)]
    for i, c in enumerate(chunks[part * 10 : part * 10 + 10]):
        c = c.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
        print(f"::notice title=scenes {part * 10 + i}/{len(chunks)}::{c}")
    sys.exit(0)

from yt_dlp import YoutubeDL  # noqa: E402

in_file, out_file = sys.argv[1], sys.argv[2]
candidates = json.load(open(in_file, encoding="utf8"))
norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())  # noqa: E731

search = YoutubeDL({"quiet": True, "extract_flat": True, "skip_download": True})
detail = YoutubeDL({"quiet": True, "skip_download": True, "writesubtitles": True, "writeautomaticsub": True})


def cues_from_json3(data):
    out = []
    for ev in data.get("events", []):
        segs = ev.get("segs")
        if not segs or "tStartMs" not in ev:
            continue
        text = re.sub(r"\s+", " ", "".join(s.get("utf8", "") for s in segs)).strip()
        if not text:
            continue
        out.append([round(ev["tStartMs"] / 1000, 2), round(ev.get("dDurationMs", 0) / 1000, 2), text])
    return out


def captions(info):
    for kind, tracks in (("manual", info.get("subtitles") or {}), ("auto", info.get("automatic_captions") or {})):
        langs = [k for k in tracks if k in ("en", "en-US", "en-GB")] or [k for k in tracks if k.startswith("en") and "-" not in k[3:]]
        if kind == "auto":
            langs = [k for k in tracks if k in ("en", "en-orig")]
        for lang in langs:
            fmt = next((f for f in tracks[lang] if f.get("ext") == "json3"), None)
            if not fmt:
                continue
            try:
                raw = detail.urlopen(fmt["url"]).read().decode("utf8")
                cues = cues_from_json3(json.loads(raw))
                if cues:
                    return kind, lang, cues
            except Exception as e:  # noqa: BLE001
                print("  captions error", lang, e)
    return None, None, []


out = {"found": [], "missing": []}
for c in candidates:
    try:
        res = search.extract_info(f"ytsearch10:{c['query']}", download=False)
        allowed = [norm(x) for x in c["channels"]]
        vids = [
            e for e in res.get("entries", [])
            if e and norm(e.get("channel") or e.get("uploader")) in allowed and 25 <= (e.get("duration") or 0) <= 420
        ]
        pick = None
        for v in vids[:3]:
            info = detail.extract_info(f"https://www.youtube.com/watch?v={v['id']}", download=False)
            if info.get("playable_in_embed") is False or info.get("age_limit", 0) >= 18:
                continue
            kind, lang, cues = captions(info)
            if not cues:
                continue
            pick = {
                **c,
                "youtubeId": info["id"],
                "video": f"{info.get('channel')} | {info.get('title')}",
                "duration": info.get("duration"),
                "embed": info.get("playable_in_embed"),
                "captions": f"{kind}:{lang}",
                "cues": cues[:50],
            }
            break
        if pick:
            out["found"].append(pick)
            print("✔", c["query"], "→", pick["youtubeId"], pick["captions"], len(pick["cues"]))
        else:
            out["missing"].append({**c, "videos": [f"{e.get('id')} {e.get('duration')}s {e.get('channel')} | {e.get('title')}" for e in res.get("entries", [])[:6] if e]})
            print("✗", c["query"])
    except Exception as e:  # noqa: BLE001
        out["missing"].append({**c, "error": str(e)[:300]})
        print("✗", c["query"], e)
    time.sleep(1.5)

import os  # noqa: E402

os.makedirs(os.path.dirname(out_file), exist_ok=True)
json.dump(out, open(out_file, "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(f"\n{len(out['found'])} found, {len(out['missing'])} missing → {out_file}")

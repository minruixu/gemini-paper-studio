#!/usr/bin/env python3
"""Gemini Paper Studio live HTTP + SSE backend (stdlib Python 3 only).

Serves:
  - Static web UI from `studio-app/web/` at `/`
  - `GET /api/health`
  - `GET /api/runs`
  - `GET /api/runs/<run_id>`
  - `GET /api/runs/<run_id>/events` (Server-Sent Events)
  - `POST /api/runs/start`
  - `GET / HEAD /files/<relpath>` with full HTTP Range (206 Partial Content) support

Usage:
  python3 studio-app/server.py [--host 127.0.0.1] [--port 8765]
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import mimetypes
import os
import re
import subprocess
import sys
import time
import urllib.parse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

STUDIO_DIR = Path(__file__).resolve().parent
WORKSPACE_ROOT = STUDIO_DIR.parent
WEB_DIR = STUDIO_DIR / "web"

if str(STUDIO_DIR) not in sys.path:
    sys.path.insert(0, str(STUDIO_DIR))

import tracker  # noqa: E402
import resolver  # noqa: E402

MIME_OVERRIDES: Dict[str, str] = {
    ".mp4": "video/mp4",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".pdf": "application/pdf",
    ".json": "application/json; charset=utf-8",
    ".srt": "text/plain; charset=utf-8",
    ".vtt": "text/vtt; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".log": "text/plain; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".wasm": "application/wasm",
    ".ico": "image/x-icon",
}

REFERENCE_RUN_ID = "duodiscover-2610.17184"


def guess_mime(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in MIME_OVERRIDES:
        return MIME_OVERRIDES[ext]
    mime, _ = mimetypes.guess_type(str(path))
    return mime or "application/octet-stream"


def _read_json_safe(path: Path) -> Optional[Any]:
    if not path.is_file():
        return None
    try:
        with open(path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return None


def _read_text_safe(path: Path, max_bytes: int = 512_000) -> Optional[str]:
    if not path.is_file():
        return None
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            return fh.read(max_bytes)
    except Exception:
        return None


def _read_feedback(run_id: str) -> List[Dict[str, Any]]:
    fp = tracker.run_dir(run_id) / "feedback.jsonl"
    if not fp.is_file():
        return []
    items: List[Dict[str, Any]] = []
    try:
        with open(fp, "r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    items.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    except OSError:
        return []
    return items


def _append_feedback(run_id: str, stage: str, target: str, action: str, message: str) -> Dict[str, Any]:
    rid = tracker.sanitize_run_id(run_id)
    fp = tracker.run_dir(rid) / "feedback.jsonl"
    with tracker._run_lock(rid):
        fp.parent.mkdir(parents=True, exist_ok=True)
        seq = 1
        if fp.is_file():
            try:
                with open(fp, "r", encoding="utf-8") as fh:
                    seq = sum(1 for _ in fh) + 1
            except OSError:
                seq = 1
        entry = {
            "id": seq,
            "ts": tracker.utc_now(),
            "stage": stage or "general",
            "target": target or "",
            "action": action or "note",
            "message": message or "",
        }
        with open(fp, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
    summary = f"Director feedback [{entry['action']}]"
    if entry["target"]:
        summary += f" on {entry['target']}"
    if entry["message"]:
        summary += f": {entry['message']}"
    tracker.append_log(rid, entry["stage"], summary, level="info")
    return entry


def _disk_fingerprint(run: Dict[str, Any]) -> Tuple[int, ...]:
    rid = run["run_id"]
    is_ref = bool(run.get("is_reference"))
    paper_dir_rel = run.get("paper_dir") or f"paper-studio/papers/{rid}"
    paper_dir = WORKSPACE_ROOT / paper_dir_rel
    preview_dir = WORKSPACE_ROOT / "paper-studio" / "previews" / rid
    export_dir = WORKSPACE_ROOT / "paper-studio" / "exports" / rid
    vo_dir = paper_dir / ("vo3" if is_ref and (paper_dir / "vo3").is_dir() else "vo")

    clips_n = len(list((vo_dir / "clips").glob("*.wav"))) if (vo_dir / "clips").is_dir() else 0
    raw_n = len(list((vo_dir / "raw").glob("*.wav"))) if (vo_dir / "raw").is_dir() else 0
    align_ok = 1 if (vo_dir / "align.json").is_file() else 0
    vo_size = (vo_dir / "vo.wav").stat().st_size if (vo_dir / "vo.wav").is_file() else 0
    seg_n = len(list((paper_dir / "seg").glob("*.js"))) if (paper_dir / "seg").is_dir() else 0
    stills_n = len(list(preview_dir.rglob("*.png"))) if preview_dir.is_dir() else 0
    covers_n = len(list((export_dir / "cover").iterdir())) if (export_dir / "cover").is_dir() else 0
    mp4_n = len(list(export_dir.glob("*.mp4"))) if export_dir.is_dir() else 0
    fb_path = tracker.run_dir(rid) / "feedback.jsonl"
    fb_size = fb_path.stat().st_size if fb_path.is_file() else 0
    return (clips_n, raw_n, align_ok, vo_size, seg_n, stills_n, covers_n, mp4_n, fb_size)


def _read_recent_events(run_id: str, limit: int = 100) -> List[Dict[str, Any]]:
    ep = tracker.events_path(run_id)
    if not ep.is_file():
        return []
    events: List[Dict[str, Any]] = []
    try:
        with open(ep, "r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    events.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    except OSError:
        return []
    return events[-limit:]


def _rel_from_workspace(path: Path) -> str:
    try:
        return path.relative_to(WORKSPACE_ROOT).as_posix()
    except ValueError:
        try:
            return path.resolve().relative_to(WORKSPACE_ROOT.resolve()).as_posix()
        except ValueError:
            return path.as_posix()


def _page_num_from_name(name: str) -> Optional[int]:
    m = re.search(r"(?:^|[_\-])(?:p|page)(\d+)\.(?:png|jpg|jpeg|webp|svg)$", name, re.IGNORECASE)
    if m:
        return int(m.group(1))
    return None


def _discover_paper_pages(paper_dir: Path) -> List[Dict[str, Any]]:
    thumbs_map: Dict[int, str] = {}
    highres_map: Dict[int, str] = {}
    svg_map: Dict[int, str] = {}

    thumbs_dir = paper_dir / "kit" / "thumbs"
    if thumbs_dir.is_dir():
        for p in thumbs_dir.iterdir():
            if p.is_file():
                num = _page_num_from_name(p.name)
                if num is not None:
                    thumbs_map[num] = tracker.file_url(_rel_from_workspace(p))

    svg_dir = paper_dir / "kit" / "svg"
    if svg_dir.is_dir():
        for p in svg_dir.iterdir():
            if p.is_file() and p.suffix.lower() == ".svg":
                num = _page_num_from_name(p.name)
                if num is not None:
                    svg_map[num] = tracker.file_url(_rel_from_workspace(p))

    processed_dir = paper_dir / "processed"
    if processed_dir.is_dir():
        for p in processed_dir.rglob("*.png"):
            if p.is_file():
                num = _page_num_from_name(p.name)
                if num is not None:
                    # Prefer full-page images (not figure crops)
                    if "fig" not in p.name.lower() and "crop" not in p.name.lower():
                        highres_map[num] = tracker.file_url(_rel_from_workspace(p))

    all_pages = sorted(set(thumbs_map) | set(highres_map) | set(svg_map))
    result: List[Dict[str, Any]] = []
    for num in all_pages:
        img = highres_map.get(num) or svg_map.get(num) or thumbs_map.get(num) or ""
        thumb = thumbs_map.get(num) or highres_map.get(num) or svg_map.get(num) or ""
        result.append(
            {
                "page": num,
                "thumb_url": thumb,
                "image_url": img,
                "svg_url": svg_map.get(num),
            }
        )
    return result


def _enrich_manifest_urls(manifest: Any, paper_dir: Path) -> Any:
    """Attach `url` to figure/image/page paths inside paper_manifest.json if present."""
    if not isinstance(manifest, dict):
        return manifest
    processed_dir = paper_dir / "processed"

    def _resolve_img(val: str) -> Optional[str]:
        if not val or not isinstance(val, str):
            return None
        cand = Path(val)
        if cand.is_absolute():
            if cand.exists():
                return tracker.file_url(_rel_from_workspace(cand))
            return None
        for base in (processed_dir, paper_dir, WORKSPACE_ROOT):
            full = base / val
            if full.exists():
                return tracker.file_url(_rel_from_workspace(full))
        return None

    def _walk(obj: Any) -> Any:
        if isinstance(obj, list):
            return [_walk(x) for x in obj]
        if isinstance(obj, dict):
            out = {k: _walk(v) for k, v in obj.items()}
            for key in ("image_path", "crop_path", "file_path", "path", "page_image", "png_path"):
                v = out.get(key)
                if isinstance(v, str) and not out.get("url"):
                    u = _resolve_img(v)
                    if u:
                        out["url"] = u
            return out
        return obj

    return _walk(manifest)


def _discover_reference_run() -> Optional[Dict[str, Any]]:
    paper_dir = WORKSPACE_ROOT / "paper-studio" / "papers" / REFERENCE_RUN_ID
    export_dir = WORKSPACE_ROOT / "paper-studio" / "exports" / REFERENCE_RUN_ID
    if not paper_dir.is_dir() or not export_dir.is_dir():
        return None
    v3_videos = sorted(p for p in export_dir.glob("*-v3.mp4") if not p.name.startswith("video-"))
    if not v3_videos:
        return None
    video_path = v3_videos[-1]
    srt_path = video_path.with_suffix(".srt")

    src = _read_json_safe(paper_dir / "source.json") or {}
    meta = src.get("metadata") if isinstance(src, dict) else {}
    title = (meta.get("title") if isinstance(meta, dict) else None) or "DuoDiscover (v3 Reference Film)"
    mtime = _dt.datetime.fromtimestamp(video_path.stat().st_mtime, _dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    video_rel = _rel_from_workspace(video_path)
    srt_rel = _rel_from_workspace(srt_path) if srt_path.is_file() else None
    pdf_rel = _rel_from_workspace(paper_dir / "paper.pdf")
    script_rel = _rel_from_workspace(paper_dir / "script-v3.json")
    audio_rel = _rel_from_workspace(paper_dir / "vo3" / "vo.wav")

    vo_tl = _read_json_safe(paper_dir / "vo3" / "timeline.json")
    duration = None
    if isinstance(vo_tl, dict):
        duration = vo_tl.get("duration") or vo_tl.get("total_duration")
        if duration is None and isinstance(vo_tl.get("lines"), list) and vo_tl["lines"]:
            last = vo_tl["lines"][-1]
            duration = last.get("end") or last.get("t1")

    stages = []
    stage_summaries = {
        "ingest": f"Reference paper PDF ({src.get('pages', 35)} pages, vector kit ready)",
        "curate": "Legacy reference build (pre-Dataset Curator)",
        "script": "Reference script (script-v3.json)",
        "voice": "Reference voiceover (vo3/vo.wav)",
        "visual": "Reference staging (film-v3.js + seg/*.js)",
        "export": "Reference v3 master film (437.6s)",
    }
    stage_arts: Dict[str, List[Dict[str, Any]]] = {
        "ingest": [{"kind": "pdf", "path": pdf_rel, "url": tracker.file_url(pdf_rel), "label": "paper.pdf", "added_at": mtime}],
        "curate": [],
        "script": [{"kind": "script", "path": script_rel, "url": tracker.file_url(script_rel), "label": "script-v3.json", "added_at": mtime}],
        "voice": [{"kind": "audio", "path": audio_rel, "url": tracker.file_url(audio_rel), "label": "vo3/vo.wav", "added_at": mtime}],
        "visual": [],
        "export": [
            {"kind": "video", "path": video_rel, "url": tracker.file_url(video_rel), "label": "DuoDiscover v3 Reference MP4", "added_at": mtime},
        ]
        + (
            [{"kind": "srt", "path": srt_rel, "url": tracker.file_url(srt_rel), "label": "DuoDiscover v3 Reference SRT", "added_at": mtime}]
            if srt_rel
            else []
        ),
    }

    flat_arts = []
    for s in tracker.STAGES:
        sid = s["id"]
        arts = stage_arts.get(sid, [])
        for a in arts:
            flat_arts.append({"stage_id": sid, **a})
        stages.append(
            {
                "id": sid,
                "index": s["index"],
                "label": s["label"],
                "status": "done",
                "summary": stage_summaries[sid],
                "metrics": {},
                "started_at": mtime,
                "finished_at": mtime,
                "updated_at": mtime,
                "artifacts": arts,
            }
        )

    return {
        "run_id": REFERENCE_RUN_ID,
        "title": f"{title} [v3 Reference]",
        "paper_input": src.get("source_url", "https://arxiv.org/pdf/2610.17184"),
        "paper_dir": _rel_from_workspace(paper_dir),
        "status": "completed",
        "current_stage": "export",
        "is_reference": True,
        "lang": "zh",
        "created_at": mtime,
        "updated_at": mtime,
        "output": {
            "video": video_rel,
            "video_url": tracker.file_url(video_rel),
            "srt": srt_rel,
            "srt_url": tracker.file_url(srt_rel) if srt_rel else None,
            "duration": round(float(duration), 2) if isinstance(duration, (int, float)) else None,
        },
        "stages": stages,
        "artifacts": flat_arts,
    }


def _normalize_stage_labels(run: Dict[str, Any]) -> Dict[str, Any]:
    label_map = {s["id"]: s["label"] for s in tracker.STAGES}
    for st in run.get("stages", []):
        sid = st.get("id")
        if sid in label_map:
            st["label"] = label_map[sid]
    return run


def _is_english_run(run: Dict[str, Any]) -> bool:
    rid = str(run.get("run_id") or "").lower()
    if run.get("lang") == "en":
        return True
    if "-en-" in rid or rid.endswith("-en"):
        return True
    return False


def list_all_runs(lang: Optional[str] = None) -> List[Dict[str, Any]]:
    runs: List[Dict[str, Any]] = []
    seen_ids = set()
    if tracker.RUNS_DIR.is_dir():
        for entry in sorted(tracker.RUNS_DIR.iterdir()):
            sp = entry / "run_state.json"
            if sp.is_file():
                data = _read_json_safe(sp)
                if isinstance(data, dict) and data.get("run_id"):
                    _normalize_stage_labels(data)
                    runs.append(data)
                    seen_ids.add(data["run_id"])

    ref = _discover_reference_run()
    if ref and ref["run_id"] not in seen_ids:
        runs.append(ref)

    if lang == "en":
        runs = [r for r in runs if _is_english_run(r)]

    en_live = sorted(
        [r for r in runs if not r.get("is_reference") and _is_english_run(r)],
        key=lambda r: r.get("updated_at") or "",
        reverse=True,
    )
    other_live = sorted(
        [r for r in runs if not r.get("is_reference") and not _is_english_run(r)],
        key=lambda r: r.get("updated_at") or "",
        reverse=True,
    )
    refs = [r for r in runs if r.get("is_reference")]
    return en_live + other_live + refs


def get_base_run(run_id: str) -> Optional[Dict[str, Any]]:
    state = tracker.load_run_state(run_id)
    if state is not None:
        return state
    if run_id == REFERENCE_RUN_ID:
        return _discover_reference_run()
    return None


def enrich_run(run: Dict[str, Any]) -> Dict[str, Any]:
    out = _normalize_stage_labels(json.loads(json.dumps(run)))  # shallow-safe deep copy
    rid = out["run_id"]
    is_ref = bool(out.get("is_reference"))
    paper_dir_rel = out.get("paper_dir") or f"paper-studio/papers/{rid}"
    paper_dir = WORKSPACE_ROOT / paper_dir_rel
    preview_dir = WORKSPACE_ROOT / "paper-studio" / "previews" / rid
    export_dir = WORKSPACE_ROOT / "paper-studio" / "exports" / rid

    # 1. Source info & PDF
    source_json = _read_json_safe(paper_dir / "source.json")
    pdf_path = paper_dir / "paper.pdf"
    out["source_info"] = {
        **(source_json if isinstance(source_json, dict) else {}),
        "pdf_path": _rel_from_workspace(pdf_path) if pdf_path.is_file() else None,
        "pdf_url": tracker.file_url(_rel_from_workspace(pdf_path)) if pdf_path.is_file() else None,
    }

    # 2. Processed manifest & page images
    manifest = _read_json_safe(paper_dir / "processed" / "paper_manifest.json")
    out["processed_manifest"] = _enrich_manifest_urls(manifest, paper_dir) if manifest else None
    out["paper_pages"] = _discover_paper_pages(paper_dir)

    # 3. Curated provenance facts
    facts = _read_json_safe(paper_dir / "facts.curated.json")
    if facts is None:
        facts = _read_json_safe(paper_dir / "facts.curated.raw.json")
    out["facts_curated"] = facts

    # 4. Plan, script, fact-check
    out["plan_md"] = _read_text_safe(paper_dir / "plan.md")
    script_candidates = [paper_dir / "script-v3.json", paper_dir / "script.json"] if is_ref else [paper_dir / "script.json"]
    script_data = None
    for sc in script_candidates:
        script_data = _read_json_safe(sc)
        if script_data is not None:
            break
    out["script_json"] = script_data
    check_text = _read_text_safe(paper_dir / "factcheck.md")
    if check_text is None:
        check_text = _read_text_safe(paper_dir / "\u6838\u67e5.md")
    out["check_md"] = check_text

    # 5. Voiceover timeline, audio & per-line clips
    vo_dir_name = "vo3" if is_ref and (paper_dir / "vo3").is_dir() else "vo"
    vo_dir = paper_dir / vo_dir_name
    vo_timeline = _read_json_safe(vo_dir / "timeline.json")
    vo_wav = vo_dir / "vo.wav"
    out["vo_timeline"] = vo_timeline
    out["audio_url"] = tracker.file_url(_rel_from_workspace(vo_wav)) if vo_wav.is_file() else None

    voice_clips: List[Dict[str, Any]] = []
    clips_dir = vo_dir / "clips"
    if clips_dir.is_dir():
        for wav in sorted(clips_dir.glob("*.wav")):
            rel = _rel_from_workspace(wav)
            try:
                sz = wav.stat().st_size
            except OSError:
                sz = 0
            voice_clips.append({"id": wav.stem, "url": tracker.file_url(rel), "size_bytes": sz})
    out["voice_clips"] = voice_clips
    raw_paras_ready = len(list((vo_dir / "raw").glob("*.wav"))) if (vo_dir / "raw").is_dir() else 0

    # 6. Stills, film modules & live interactive 2D/3D stage preview URL
    stills: List[Dict[str, str]] = []
    seen_stills = set()
    for a in out.get("artifacts", []):
        if a.get("kind") == "stills" and a.get("path"):
            seen_stills.add(a["path"])
            stills.append({"path": a["path"], "url": a.get("url") or tracker.file_url(a["path"]), "label": a.get("label") or Path(a["path"]).name})
    if preview_dir.is_dir():
        for png in sorted(preview_dir.rglob("*.png")):
            rel = _rel_from_workspace(png)
            if rel not in seen_stills:
                seen_stills.add(rel)
                stills.append({"path": rel, "url": tracker.file_url(rel), "label": png.name})
    out["stills"] = stills

    film_modules: List[Dict[str, str]] = []
    film_main = paper_dir / ("film-v3.js" if is_ref and (paper_dir / "film-v3.js").is_file() else "film.js")
    if film_main.is_file():
        rel = _rel_from_workspace(film_main)
        film_modules.append({"name": film_main.name, "path": rel, "url": tracker.file_url(rel)})
    seg_dir = paper_dir / "seg"
    if seg_dir.is_dir():
        for js in sorted(seg_dir.glob("*.js")):
            rel = _rel_from_workspace(js)
            film_modules.append({"name": f"seg/{js.name}", "path": rel, "url": tracker.file_url(rel)})
    out["film_modules"] = film_modules

    stage_preview_vo: Optional[str] = None
    if (paper_dir / vo_dir_name / "timeline.json").is_file() and (paper_dir / vo_dir_name / "align.json").is_file():
        stage_preview_vo = vo_dir_name
    elif (paper_dir / "vo-est" / "timeline.json").is_file() and (paper_dir / "vo-est" / "align.json").is_file():
        stage_preview_vo = "vo-est"
    elif (paper_dir / vo_dir_name / "timeline.json").is_file():
        stage_preview_vo = vo_dir_name
    elif (paper_dir / "vo-est" / "timeline.json").is_file():
        stage_preview_vo = "vo-est"
    out["stage_preview_vo"] = stage_preview_vo
    if film_main.is_file() and stage_preview_vo:
        paper_dir_name = paper_dir.name
        out["stage_preview_url"] = (
            f"/ps/engine/stage.html?film=papers/{urllib.parse.quote(paper_dir_name)}/{urllib.parse.quote(film_main.name)}"
            f"&vo={urllib.parse.quote(stage_preview_vo)}"
        )
    else:
        out["stage_preview_url"] = None

    # 7. SRT text, QC summary & cover posters
    srt_text = None
    output = out.get("output") or {}
    if output.get("srt"):
        srt_text = _read_text_safe(WORKSPACE_ROOT / output["srt"])
    if srt_text is None and export_dir.is_dir():
        srts = sorted(export_dir.glob("*.srt"))
        if srts:
            srt_text = _read_text_safe(srts[-1])
    out["srt_text"] = srt_text

    qc_summary = None
    if export_dir.is_dir():
        qcs = sorted(export_dir.glob("*-qc.json"))
        if qcs:
            qc_summary = _read_json_safe(qcs[-1])
    out["qc_summary"] = qc_summary

    covers: List[Dict[str, str]] = []
    seen_covers = set()
    cover_label_map = {
        "cover-16x9": "16:9 Landscape Cover",
        "cover-3x4": "3:4 Portrait Cover",
    }
    for a in out.get("artifacts", []):
        if a.get("kind") == "cover" and a.get("path"):
            p_str = a["path"]
            seen_covers.add(p_str)
            stem = Path(p_str).stem.lower()
            lbl = cover_label_map.get(stem, a.get("label") or Path(p_str).name)
            covers.append({"label": lbl, "path": p_str, "url": a.get("url") or tracker.file_url(p_str)})
    cover_dir = export_dir / "cover"
    if cover_dir.is_dir():
        for img in sorted(cover_dir.iterdir()):
            if not img.is_file() or img.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
                continue
            if not re.match(r"^[A-Za-z0-9._-]+$", img.name):
                continue
            rel = _rel_from_workspace(img)
            if rel in seen_covers:
                continue
            seen_covers.add(rel)
            lbl = cover_label_map.get(img.stem.lower(), img.name)
            covers.append({"label": lbl, "path": rel, "url": tracker.file_url(rel)})
    out["covers"] = covers

    # 8. Recent events, feedback, live progress counters & calibrated server timings
    out["events"] = [] if is_ref else _read_recent_events(rid, limit=100)
    out["feedback"] = [] if is_ref else _read_feedback(rid)

    script_lines = script_data.get("lines") if isinstance(script_data, dict) and isinstance(script_data.get("lines"), list) else []
    facts_ready = 0
    if isinstance(facts, list):
        facts_ready = len(facts)
    elif isinstance(facts, dict):
        if isinstance(facts.get("records"), list):
            facts_ready = len(facts["records"])
        elif isinstance(facts.get("facts"), list):
            facts_ready = len(facts["facts"])
    seg_ready = sum(1 for m in film_modules if m.get("name", "").startswith("seg/"))
    out["live_progress"] = {
        "clips_ready": len(voice_clips),
        "clips_total": len(script_lines),
        "raw_paras_ready": raw_paras_ready,
        "modules_ready": seg_ready,
        "modules_total": 12,
        "facts_ready": facts_ready,
        "stills_ready": len(stills),
        "covers_ready": len(covers),
    }

    tracker.annotate_timings(out)
    return out


def _safe_workspace_file(relpath: str) -> Optional[Path]:
    """Resolve `/files/<relpath>` safely inside WORKSPACE_ROOT.

    Blocks `..`, null bytes, and leading slashes, while allowing legitimate
    workspace symlinks (e.g. `assets/...` pointing to shared read-only assets).
    """
    decoded = urllib.parse.unquote(relpath)
    if "\x00" in decoded or decoded.startswith("/"):
        return None
    parts = [p for p in decoded.split("/") if p != ""]
    if not parts or any(p in (".", "..") for p in parts):
        return None
    candidate = WORKSPACE_ROOT.joinpath(*parts)
    # Lexical containment check (does not break on valid internal symlinks)
    try:
        candidate.relative_to(WORKSPACE_ROOT)
    except ValueError:
        return None
    if not candidate.exists() or not candidate.is_file():
        return None
    return candidate


def _parse_range_header(range_header: str, file_size: int) -> Optional[Tuple[int, int]]:
    """Parse a single HTTP `Range: bytes=...` header. Returns (start, end) inclusive."""
    m = re.match(r"^bytes=(\d*)-(\d*)$", range_header.strip())
    if not m:
        return None
    start_s, end_s = m.group(1), m.group(2)
    if not start_s and not end_s:
        return None
    if start_s == "":
        # Suffix range: last N bytes
        length = int(end_s)
        if length <= 0:
            return None
        start = max(0, file_size - length)
        end = file_size - 1
    else:
        start = int(start_s)
        end = int(end_s) if end_s else file_size - 1
        if start >= file_size or start > end:
            return None
        end = min(end, file_size - 1)
    return start, end


def _slugify_paper_input(paper: str, short: str = "") -> str:
    if short:
        return tracker.sanitize_run_id(short.lower())
    # Detect arXiv ID like 2610.17184
    m = re.search(r"(\d{4}\.\d{4,5})", paper)
    if m:
        return tracker.sanitize_run_id(f"paper-{m.group(1)}")
    stem = Path(paper).stem if ("/" in paper or paper.endswith(".pdf")) else paper[:32]
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", stem.lower()).strip("-") or "paper"
    ts = _dt.datetime.now(_dt.timezone.utc).strftime("%m%d-%H%M")
    return tracker.sanitize_run_id(f"{slug[:24]}-{ts}")


class StudioHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args: Any) -> None:
        # Concise server log to stderr
        sys.stderr.write(f"[studio-server] {self.address_string()} - {fmt % args}\n")

    def _send_json(self, payload: Any, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _send_error_json(self, status: int, message: str) -> None:
        self._send_json({"ok": False, "error": message}, status=status)

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Range, Last-Event-ID")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self) -> None:
        self._handle_get_or_head(head_only=True)

    def do_GET(self) -> None:
        self._handle_get_or_head(head_only=False)

    def _handle_get_or_head(self, head_only: bool) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            now_ms = tracker.utc_now_ms()
            self._send_json(
                {
                    "ok": True,
                    "port": self.server.server_port,
                    "workspace": str(WORKSPACE_ROOT),
                    "server_now": tracker.utc_now(),
                    "server_now_ms": now_ms,
                }
            )
            return

        if path == "/api/runs":
            now_ms = tracker.utc_now_ms()
            lang_q = query.get("lang", [None])[0]
            runs = [tracker.annotate_timings(r, now_ms=now_ms) for r in list_all_runs(lang=lang_q)]
            self._send_json(
                {
                    "server_now": tracker.utc_now(),
                    "server_now_ms": now_ms,
                    "runs": runs,
                }
            )
            return

        m_sse = re.match(r"^/api/runs/([^/]+)/events$", path)
        if m_sse:
            if head_only:
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                return
            run_id = urllib.parse.unquote(m_sse.group(1))
            since_q = query.get("since", [None])[0]
            last_id = self.headers.get("Last-Event-ID") or since_q
            since_seq = int(last_id) if (last_id and str(last_id).isdigit()) else 0
            self._serve_sse(run_id, since_seq=since_seq)
            return

        m_run = re.match(r"^/api/runs/([^/]+)$", path)
        if m_run:
            run_id = urllib.parse.unquote(m_run.group(1))
            base = get_base_run(run_id)
            if base is None:
                self._send_error_json(404, f"Run not found: {run_id}")
                return
            self._send_json(enrich_run(base))
            return

        if path.startswith("/files/"):
            rel = path[len("/files/") :]
            target = _safe_workspace_file(rel)
            if target is None:
                self._send_error_json(404, f"File not found or forbidden: {rel}")
                return
            self._serve_file(target, head_only=head_only)
            return

        for prefix, ws_base in (
            ("/ps/", "paper-studio/"),
            ("/assets/", "assets/"),
            ("/gtv2/node_modules/", "scripts/gtv2/node_modules/"),
        ):
            if path.startswith(prefix):
                rel = path[len(prefix) :]
                target = _safe_workspace_file(ws_base + rel)
                if target is None:
                    self._send_error_json(404, f"Asset not found or forbidden: {path}")
                    return
                self._serve_file(target, head_only=head_only)
                return

        # Serve static UI from studio-app/web/
        self._serve_web_static(path, head_only=head_only)

    def do_POST(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        m_fb = re.match(r"^/api/runs/([^/]+)/feedback$", parsed.path)
        if parsed.path not in ("/api/runs/start", "/api/runs/resolve") and not m_fb:
            self._send_error_json(404, f"Unknown POST endpoint: {parsed.path}")
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        raw = self.rfile.read(min(length, 1_048_576)) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_error_json(400, "Invalid JSON body")
            return

        if m_fb:
            run_id = urllib.parse.unquote(m_fb.group(1))
            if get_base_run(run_id) is None:
                self._send_error_json(404, f"Run not found: {run_id}")
                return
            stage = str(body.get("stage") or "general").strip()
            target = str(body.get("target") or "").strip()
            action = str(body.get("action") or "note").strip().lower()
            message = str(body.get("message") or "").strip()
            if not message and not target:
                self._send_error_json(400, "Please provide a target or feedback message.")
                return
            entry = _append_feedback(run_id, stage=stage, target=target, action=action, message=message)
            self._send_json({"ok": True, "entry": entry})
            return

        if parsed.path == "/api/runs/resolve":
            query = str(body.get("query") or body.get("paper") or "").strip()
            if not query:
                self._send_error_json(400, "Missing required field: query")
                return
            result = resolver.resolve_paper(query)
            self._send_json(result, status=200 if result.get("ok") else 400)
            return

        paper = str(body.get("paper") or "").strip()
        if not paper:
            self._send_error_json(400, "Missing required field: paper")
            return

        short = str(body.get("short") or "").strip()
        plan_only = bool(body.get("plan_only", False))
        audit_citations = bool(body.get("audit_citations", False))
        ingest_only = bool(body.get("ingest_only", False))

        run_id = _slugify_paper_input(paper, short=short)
        paper_dir = f"paper-studio/papers/{run_id}"
        title = str(body.get("title") or "").strip() or f"{run_id} ({paper[:48]})"

        tracker.init_run(run_id, paper_input=paper, paper_dir=paper_dir, title=title)
        tracker.update_stage(run_id, "ingest", status="running", summary="Submitted background job; starting paper ingestion...")

        log_path = tracker.run_dir(run_id) / "runner.log"
        env = os.environ.copy()
        env["GEMINICUT_RUN_ID"] = run_id
        env["GEMINICUT_NO_OPEN"] = "1"

        if ingest_only:
            cmd = [
                sys.executable,
                str(WORKSPACE_ROOT / "paper-studio" / "tools" / "ingest_paper.py"),
                paper,
                "--short",
                run_id,
                "--decompose",
            ]
        else:
            cmd = [str(WORKSPACE_ROOT / "scripts" / "paper2video.sh"), paper, "--short", run_id, "--auto"]
            if plan_only:
                cmd.append("--plan-only")
            if audit_citations:
                cmd.append("--audit-citations")

        try:
            log_fh = open(log_path, "ab")
            proc = subprocess.Popen(
                cmd,
                cwd=str(WORKSPACE_ROOT),
                stdout=log_fh,
                stderr=subprocess.STDOUT,
                env=env,
                start_new_session=True,
            )
            tracker.append_log(run_id, "ingest", f"Spawned background runner PID={proc.pid}: {' '.join(cmd)}")
        except Exception as exc:
            tracker.update_stage(run_id, "ingest", status="error", summary=f"Failed to start runner: {exc}")
            self._send_error_json(500, f"Failed to spawn runner: {exc}")
            return

        self._send_json({"ok": True, "run_id": run_id, "pid": proc.pid, "url": f"/?run={run_id}"})

    def _serve_web_static(self, req_path: str, head_only: bool) -> None:
        rel = req_path.lstrip("/")
        if not rel or rel.endswith("/"):
            rel = rel + "index.html"
        parts = [p for p in rel.split("/") if p]
        if any(p in (".", "..") for p in parts):
            self._send_error_json(403, "Forbidden")
            return
        target = WEB_DIR.joinpath(*parts)
        if not target.is_file():
            # SPA fallback to index.html for clean routes without extension
            if "." not in Path(rel).name and (WEB_DIR / "index.html").is_file():
                target = WEB_DIR / "index.html"
            else:
                self._send_error_json(404, f"Web asset not found: {req_path}")
                return
        self._serve_file(target, head_only=head_only, no_cache=True)

    def _serve_file(self, target: Path, head_only: bool = False, no_cache: bool = False) -> None:
        try:
            st = target.stat()
        except OSError:
            self._send_error_json(404, "File unavailable")
            return

        file_size = st.st_size
        mime = guess_mime(target)
        range_header = self.headers.get("Range")

        if range_header:
            parsed_range = _parse_range_header(range_header, file_size)
            if parsed_range is None:
                self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                self.send_header("Content-Range", f"bytes */{file_size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            start, end = parsed_range
            length = end - start + 1
            self.send_response(HTTPStatus.PARTIAL_CONTENT)
            self.send_header("Content-Type", mime)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
            self.send_header("Content-Length", str(length))
            self.send_header("Access-Control-Allow-Origin", "*")
            if no_cache:
                self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            if head_only:
                return
            self._stream_file_range(target, start, length)
            return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(file_size))
        self.send_header("Access-Control-Allow-Origin", "*")
        if no_cache:
            self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if head_only:
            return
        self._stream_file_range(target, 0, file_size)

    def _stream_file_range(self, target: Path, offset: int, length: int) -> None:
        chunk_size = 64 * 1024
        remaining = length
        try:
            with open(target, "rb") as fh:
                fh.seek(offset)
                while remaining > 0:
                    data = fh.read(min(chunk_size, remaining))
                    if not data:
                        break
                    self.wfile.write(data)
                    remaining -= len(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _serve_sse(self, run_id: str, since_seq: int = 0) -> None:
        base = get_base_run(run_id)
        if base is None:
            self._send_error_json(404, f"Run not found: {run_id}")
            return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.send_header("X-Accel-Buffering", "no")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

        def _write_sse(chunk: str) -> bool:
            try:
                self.wfile.write(chunk.encode("utf-8"))
                self.wfile.flush()
                return True
            except (BrokenPipeError, ConnectionResetError, OSError):
                return False

        # Initial snapshot
        enriched = enrich_run(base)
        if not _write_sse(f"event: state\ndata: {json.dumps(enriched, ensure_ascii=False)}\n\n"):
            return

        last_seq = since_seq
        for ev in enriched.get("events", []):
            seq = int(ev.get("seq", 0))
            if seq > last_seq:
                if not _write_sse(f"id: {seq}\nevent: log\ndata: {json.dumps(ev, ensure_ascii=False)}\n\n"):
                    return
                last_seq = seq

        sp = tracker.state_path(run_id)
        ep = tracker.events_path(run_id)
        last_state_sig: Optional[Tuple[int, int]] = None
        if sp.is_file():
            st = sp.stat()
            last_state_sig = (st.st_mtime_ns, st.st_size)
        last_disk_fp = _disk_fingerprint(base)

        last_heartbeat = time.monotonic()
        tick = 0
        try:
            while True:
                time.sleep(0.5)
                tick += 1
                # Stream any new events
                if ep.is_file():
                    new_events = _read_recent_events(run_id, limit=200)
                    for ev in new_events:
                        seq = int(ev.get("seq", 0))
                        if seq > last_seq:
                            if not _write_sse(f"id: {seq}\nevent: log\ndata: {json.dumps(ev, ensure_ascii=False)}\n\n"):
                                return
                            last_seq = seq

                # Push updated state snapshot whenever run_state.json OR disk artifacts change
                state_changed = False
                if sp.is_file():
                    st = sp.stat()
                    sig = (st.st_mtime_ns, st.st_size)
                    if sig != last_state_sig:
                        last_state_sig = sig
                        state_changed = True

                if not state_changed and tick % 2 == 0:
                    cur_fp = _disk_fingerprint(base)
                    if cur_fp != last_disk_fp:
                        last_disk_fp = cur_fp
                        state_changed = True

                if state_changed:
                    fresh = get_base_run(run_id)
                    if fresh is not None:
                        last_disk_fp = _disk_fingerprint(fresh)
                        payload = enrich_run(fresh)
                        if not _write_sse(f"event: state\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"):
                            return

                # Heartbeat every 10s
                now_m = time.monotonic()
                if now_m - last_heartbeat >= 10.0:
                    last_heartbeat = now_m
                    if not _write_sse(f": heartbeat {int(time.time())}\n\n"):
                        return
        except (BrokenPipeError, ConnectionResetError, OSError):
            return


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> int:
    parser = argparse.ArgumentParser(description="Gemini Paper Studio live backend server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    httpd = ReusableThreadingHTTPServer((args.host, args.port), StudioHandler)
    sys.stderr.write(f"[studio-server] Listening on http://{args.host}:{args.port} (workspace={WORKSPACE_ROOT})\n")
    sys.stderr.flush()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

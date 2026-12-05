#!/usr/bin/env python3
"""Gemini Paper Studio run state & event tracker (stdlib Python 3 only).

Stores per-run state in `studio-app/runs/<run_id>/run_state.json` and
append-only events in `studio-app/runs/<run_id>/events.jsonl`.

CLI usage:
  python3 studio-app/tracker.py init <run_id> --paper-input <str> --paper-dir <relpath> --title <str>
  python3 studio-app/tracker.py stage <run_id> <stage_id> --status <pending|running|done|error> --summary <str> [--metrics-json <json>]
  python3 studio-app/tracker.py artifact <run_id> <stage_id> --kind <kind> --path <relpath> [--label <str>]
  python3 studio-app/tracker.py log <run_id> <stage_id> <message> [--level info|warn|error]
  python3 studio-app/tracker.py complete <run_id> --video <relpath> [--srt <relpath>] [--duration <float>]
"""

from __future__ import annotations

import argparse
import contextlib
import datetime as _dt
import fcntl
import json
import os
import re
import sys
import tempfile
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

STUDIO_DIR = Path(__file__).resolve().parent
WORKSPACE_ROOT = STUDIO_DIR.parent
RUNS_DIR = STUDIO_DIR / "runs"

STAGES: List[Dict[str, Any]] = [
    {"id": "ingest", "index": 1, "label": "Paper Ingest & Parse"},
    {"id": "curate", "index": 2, "label": "Provenance Curation"},
    {"id": "script", "index": 3, "label": "Lecture Plan & Script"},
    {"id": "voice", "index": 4, "label": "Gemini TTS Voiceover"},
    {"id": "visual", "index": 5, "label": "2D/3D Visual Staging"},
    {"id": "export", "index": 6, "label": "Final Mix & Delivery"},
]

STAGE_IDS = [s["id"] for s in STAGES]
VALID_STATUSES = ("pending", "running", "done", "error")
ARTIFACT_KINDS = (
    "pdf",
    "manifest",
    "facts",
    "plan",
    "script",
    "check",
    "audio",
    "stills",
    "video",
    "srt",
    "cover",
)


def utc_now() -> str:
    return _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def utc_now_ms() -> int:
    return int(time.time() * 1000)


def parse_iso_ms(ts: Optional[str]) -> Optional[int]:
    if not ts or not isinstance(ts, str):
        return None
    try:
        s = ts.strip()
        if s.endswith("Z"):
            s = s[:-1] + "+00:00"
        dt = _dt.datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=_dt.timezone.utc)
        return int(dt.timestamp() * 1000)
    except Exception:
        return None


def annotate_timings(state: Dict[str, Any], now_ms: Optional[int] = None) -> Dict[str, Any]:
    """Attach server_now, server_now_ms, per-stage elapsed_s, and total_elapsed_s (in-place)."""
    if now_ms is None:
        now_ms = utc_now_ms()
    now_iso = _dt.datetime.fromtimestamp(now_ms / 1000.0, _dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    state["server_now"] = now_iso
    state["server_now_ms"] = now_ms

    created_ms = parse_iso_ms(state.get("created_at"))
    updated_ms = parse_iso_ms(state.get("updated_at"))
    stage_starts: List[int] = []
    stage_finishes: List[int] = []

    for st in state.get("stages", []):
        status = st.get("status", "pending")
        s_ms = parse_iso_ms(st.get("started_at"))
        f_ms = parse_iso_ms(st.get("finished_at"))
        u_ms = parse_iso_ms(st.get("updated_at"))

        if status in ("running", "done", "error") and s_ms is None:
            s_ms = u_ms or f_ms or created_ms
            if s_ms is not None:
                st["started_at"] = _dt.datetime.fromtimestamp(s_ms / 1000.0, _dt.timezone.utc).strftime(
                    "%Y-%m-%dT%H:%M:%SZ"
                )

        if s_ms is not None:
            stage_starts.append(s_ms)
        if f_ms is not None:
            stage_finishes.append(f_ms)

        st["started_at_ms"] = s_ms
        st["finished_at_ms"] = f_ms

        if status in ("done", "error") and s_ms is not None:
            end_ms = f_ms if f_ms is not None else (u_ms if u_ms is not None else now_ms)
            st["elapsed_s"] = round(max(0.0, (end_ms - s_ms) / 1000.0), 2)
        elif status == "running" and s_ms is not None:
            st["elapsed_s"] = round(max(0.0, (now_ms - s_ms) / 1000.0), 2)
        else:
            st["elapsed_s"] = None

    run_start_ms = min(stage_starts) if stage_starts else created_ms
    state["started_at_ms"] = run_start_ms
    run_status = state.get("status", "pending")

    if run_start_ms is None:
        state["total_elapsed_s"] = None
    elif run_status in ("completed", "error"):
        run_end_ms = max(stage_finishes) if stage_finishes else (updated_ms or now_ms)
        state["total_elapsed_s"] = round(max(0.0, (run_end_ms - run_start_ms) / 1000.0), 2)
    elif run_status == "running":
        state["total_elapsed_s"] = round(max(0.0, (now_ms - run_start_ms) / 1000.0), 2)
    else:
        state["total_elapsed_s"] = 0.0

    return state


def sanitize_run_id(run_id: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "-", run_id.strip()).strip("-")
    if not cleaned or cleaned in (".", ".."):
        raise ValueError(f"Invalid run_id: {run_id!r}")
    return cleaned


def normalize_relpath(path_str: str) -> str:
    if not path_str:
        return ""
    p = Path(path_str)
    if p.is_absolute():
        try:
            rel = p.resolve().relative_to(WORKSPACE_ROOT.resolve())
            return rel.as_posix()
        except ValueError:
            # Try without resolving symlinks
            try:
                rel = p.relative_to(WORKSPACE_ROOT)
                return rel.as_posix()
            except ValueError:
                return path_str.lstrip("/")
    return Path(path_str).as_posix().lstrip("./")


def file_url(relpath: str) -> str:
    rel = normalize_relpath(relpath)
    if not rel:
        return ""
    return "/files/" + urllib.parse.quote(rel, safe="/")


def run_dir(run_id: str) -> Path:
    return RUNS_DIR / sanitize_run_id(run_id)


def state_path(run_id: str) -> Path:
    return run_dir(run_id) / "run_state.json"


def events_path(run_id: str) -> Path:
    return run_dir(run_id) / "events.jsonl"


@contextlib.contextmanager
def _run_lock(run_id: str) -> Iterator[None]:
    d = run_dir(run_id)
    d.mkdir(parents=True, exist_ok=True)
    lock_file = d / ".lock"
    with open(lock_file, "a+", encoding="utf-8") as fh:
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(fh.fileno(), fcntl.LOCK_UN)


def _atomic_write_json(target: Path, payload: Dict[str, Any]) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", suffix=".json", dir=str(target.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
        os.replace(tmp_name, target)
    except Exception:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise


def _append_event(
    run_id: str,
    event_type: str,
    stage: str,
    message: str,
    level: str = "info",
    data: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    ep = events_path(run_id)
    ep.parent.mkdir(parents=True, exist_ok=True)
    seq = 1
    if ep.exists():
        try:
            with open(ep, "r", encoding="utf-8") as fh:
                seq = sum(1 for _ in fh) + 1
        except OSError:
            seq = 1
    event: Dict[str, Any] = {
        "seq": seq,
        "ts": utc_now(),
        "type": event_type,
        "stage": stage,
        "level": level,
        "message": message,
    }
    if data:
        event["data"] = data
    with open(ep, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(event, ensure_ascii=False) + "\n")
    return event


def _default_stages() -> List[Dict[str, Any]]:
    return [
        {
            "id": s["id"],
            "index": s["index"],
            "label": s["label"],
            "status": "pending",
            "summary": "",
            "metrics": {},
            "started_at": None,
            "finished_at": None,
            "updated_at": None,
            "artifacts": [],
        }
        for s in STAGES
    ]


def _ensure_state_unlocked(run_id: str) -> Dict[str, Any]:
    sp = state_path(run_id)
    if sp.exists():
        with open(sp, "r", encoding="utf-8") as fh:
            return json.load(fh)
    now = utc_now()
    return {
        "run_id": sanitize_run_id(run_id),
        "title": run_id,
        "paper_input": "",
        "paper_dir": f"paper-studio/papers/{sanitize_run_id(run_id)}",
        "status": "running",
        "current_stage": "ingest",
        "is_reference": False,
        "created_at": now,
        "updated_at": now,
        "output": {"video": None, "srt": None, "duration": None},
        "stages": _default_stages(),
        "artifacts": [],
    }


def load_run_state(run_id: str) -> Optional[Dict[str, Any]]:
    sp = state_path(run_id)
    if not sp.exists():
        return None
    with open(sp, "r", encoding="utf-8") as fh:
        return json.load(fh)


def _find_stage(state: Dict[str, Any], stage_id: str) -> Dict[str, Any]:
    for st in state.get("stages", []):
        if st.get("id") == stage_id:
            return st
    raise ValueError(f"Unknown stage_id {stage_id!r}; expected one of {STAGE_IDS}")


def _recompute_overall(state: Dict[str, Any]) -> None:
    stages = state.get("stages", [])
    if any(s["status"] == "error" for s in stages):
        state["status"] = "error"
    elif stages and all(s["status"] == "done" for s in stages):
        state["status"] = "completed"
    elif any(s["status"] in ("running", "done") for s in stages):
        state["status"] = "running"
    else:
        state["status"] = "pending"

    running = [s["id"] for s in stages if s["status"] == "running"]
    if running:
        state["current_stage"] = running[-1]
    else:
        done = [s["id"] for s in stages if s["status"] == "done"]
        if done:
            # Point to next pending stage if any, else last done stage
            pending = [s["id"] for s in stages if s["status"] == "pending"]
            state["current_stage"] = pending[0] if pending else done[-1]
        elif stages:
            state["current_stage"] = stages[0]["id"]


def init_run(
    run_id: str,
    paper_input: str = "",
    paper_dir: str = "",
    title: str = "",
    is_reference: bool = False,
) -> Dict[str, Any]:
    rid = sanitize_run_id(run_id)
    now = utc_now()
    pdir = normalize_relpath(paper_dir) if paper_dir else f"paper-studio/papers/{rid}"
    with _run_lock(rid):
        existing = load_run_state(rid)
        if existing:
            state = existing
            if paper_input:
                state["paper_input"] = paper_input
            if paper_dir:
                state["paper_dir"] = pdir
            if title:
                state["title"] = title
            state["is_reference"] = bool(is_reference)
            state["updated_at"] = now
        else:
            state = {
                "run_id": rid,
                "title": title or rid,
                "paper_input": paper_input,
                "paper_dir": pdir,
                "status": "running",
                "current_stage": "ingest",
                "is_reference": bool(is_reference),
                "created_at": now,
                "updated_at": now,
                "output": {"video": None, "srt": None, "duration": None},
                "stages": _default_stages(),
                "artifacts": [],
            }
        _atomic_write_json(state_path(rid), state)
        _append_event(
            rid,
            "init",
            "ingest",
            f"Initialized paper run: {state['title']}",
            data={"paper_input": state["paper_input"], "paper_dir": state["paper_dir"]},
        )
    return state


def update_stage(
    run_id: str,
    stage_id: str,
    status: str,
    summary: str = "",
    metrics: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    if status not in VALID_STATUSES:
        raise ValueError(f"Invalid status {status!r}; expected one of {VALID_STATUSES}")
    rid = sanitize_run_id(run_id)
    now = utc_now()
    with _run_lock(rid):
        state = _ensure_state_unlocked(rid)
        st = _find_stage(state, stage_id)
        st["status"] = status
        if summary:
            st["summary"] = summary
        if metrics:
            existing_metrics = st.get("metrics") or {}
            existing_metrics.update(metrics)
            st["metrics"] = existing_metrics
        if status == "running":
            if not st.get("started_at"):
                st["started_at"] = now
            st["finished_at"] = None
        if status in ("done", "error"):
            if not st.get("started_at"):
                st["started_at"] = st.get("updated_at") or now
            st["finished_at"] = now
        st["updated_at"] = now
        state["updated_at"] = now
        _recompute_overall(state)
        annotate_timings(state)
        _atomic_write_json(state_path(rid), state)
        msg = f"[{st['label']}] status -> {status}" + (f": {summary}" if summary else "")
        _append_event(
            rid,
            "stage",
            stage_id,
            msg,
            level="error" if status == "error" else "info",
            data={"status": status, "summary": summary, "metrics": metrics or {}},
        )
    return state


def add_artifact(
    run_id: str,
    stage_id: str,
    kind: str,
    path: str,
    label: str = "",
) -> Dict[str, Any]:
    rid = sanitize_run_id(run_id)
    rel = normalize_relpath(path)
    now = utc_now()
    entry = {
        "stage_id": stage_id,
        "kind": kind,
        "path": rel,
        "url": file_url(rel),
        "label": label or Path(rel).name,
        "added_at": now,
    }
    with _run_lock(rid):
        state = _ensure_state_unlocked(rid)
        st = _find_stage(state, stage_id)
        # Deduplicate by (kind, path) within stage and top-level
        st_arts = [
            a for a in st.get("artifacts", []) if not (a.get("kind") == kind and a.get("path") == rel)
        ]
        st_arts.append({k: v for k, v in entry.items() if k != "stage_id"})
        st["artifacts"] = st_arts
        st["updated_at"] = now

        top_arts = [
            a
            for a in state.get("artifacts", [])
            if not (a.get("stage_id") == stage_id and a.get("kind") == kind and a.get("path") == rel)
        ]
        top_arts.append(entry)
        state["artifacts"] = top_arts
        state["updated_at"] = now
        _atomic_write_json(state_path(rid), state)
        _append_event(
            rid,
            "artifact",
            stage_id,
            f"Artifact registered ({kind}): {entry['label']}",
            data=entry,
        )
    return state


def append_log(
    run_id: str,
    stage_id: str,
    message: str,
    level: str = "info",
) -> Dict[str, Any]:
    rid = sanitize_run_id(run_id)
    with _run_lock(rid):
        state = _ensure_state_unlocked(rid)
        if stage_id in STAGE_IDS:
            st = _find_stage(state, stage_id)
            st["updated_at"] = utc_now()
        state["updated_at"] = utc_now()
        _atomic_write_json(state_path(rid), state)
        ev = _append_event(rid, "log", stage_id, message, level=level)
    return ev


def complete_run(
    run_id: str,
    video: str,
    srt: Optional[str] = None,
    duration: Optional[float] = None,
    summary: str = "",
) -> Dict[str, Any]:
    rid = sanitize_run_id(run_id)
    video_rel = normalize_relpath(video)
    srt_rel = normalize_relpath(srt) if srt else None
    now = utc_now()

    with _run_lock(rid):
        state = _ensure_state_unlocked(rid)
        st = _find_stage(state, "export")
        st["status"] = "done"
        if not st.get("started_at"):
            st["started_at"] = st.get("updated_at") or now
        st["finished_at"] = now
        st["updated_at"] = now
        if summary:
            st["summary"] = summary
        elif not st.get("summary"):
            dur_txt = f" ({duration:.1f}s)" if duration is not None else ""
            st["summary"] = f"Delivered final video: {Path(video_rel).name}{dur_txt}"

        metrics = st.get("metrics") or {}
        if duration is not None:
            metrics["duration_sec"] = round(float(duration), 2)
        st["metrics"] = metrics

        state["output"] = {
            "video": video_rel,
            "video_url": file_url(video_rel),
            "srt": srt_rel,
            "srt_url": file_url(srt_rel) if srt_rel else None,
            "duration": round(float(duration), 2) if duration is not None else None,
        }

        # Ensure video and srt artifacts are recorded on export stage
        def _upsert_art(kind: str, rel: str, label: str) -> None:
            item = {
                "kind": kind,
                "path": rel,
                "url": file_url(rel),
                "label": label,
                "added_at": now,
            }
            st["artifacts"] = [
                a for a in st.get("artifacts", []) if not (a.get("kind") == kind and a.get("path") == rel)
            ] + [item]
            top_item = {"stage_id": "export", **item}
            state["artifacts"] = [
                a
                for a in state.get("artifacts", [])
                if not (a.get("stage_id") == "export" and a.get("kind") == kind and a.get("path") == rel)
            ] + [top_item]

        _upsert_art("video", video_rel, Path(video_rel).name)
        if srt_rel:
            _upsert_art("srt", srt_rel, Path(srt_rel).name)

        state["status"] = "completed"
        state["current_stage"] = "export"
        state["updated_at"] = now
        annotate_timings(state)
        _atomic_write_json(state_path(rid), state)
        _append_event(
            rid,
            "complete",
            "export",
            st["summary"],
            data=state["output"],
        )
    return state


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Gemini Paper Studio live run tracker")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_init = sub.add_parser("init", help="Initialize a new paper-to-video run")
    p_init.add_argument("run_id")
    p_init.add_argument("--paper-input", default="", help="Original paper input (PDF, arXiv ID, URL, DOI)")
    p_init.add_argument("--paper-dir", default="", help="Workspace-relative paper directory")
    p_init.add_argument("--title", default="", help="Display title")
    p_init.add_argument("--is-reference", action="store_true", help="Mark as reference run")

    p_stage = sub.add_parser("stage", help="Update stage status, summary, and metrics")
    p_stage.add_argument("run_id")
    p_stage.add_argument("stage_id", choices=STAGE_IDS)
    p_stage.add_argument("--status", required=True, choices=VALID_STATUSES)
    p_stage.add_argument("--summary", default="")
    p_stage.add_argument("--metrics-json", default="", help="JSON object of stage metrics")

    p_art = sub.add_parser("artifact", help="Register a stage artifact")
    p_art.add_argument("run_id")
    p_art.add_argument("stage_id", choices=STAGE_IDS)
    p_art.add_argument("--kind", required=True, choices=ARTIFACT_KINDS)
    p_art.add_argument("--path", required=True, help="Workspace-relative artifact path")
    p_art.add_argument("--label", default="")

    p_log = sub.add_parser("log", help="Append a log event to events.jsonl")
    p_log.add_argument("run_id")
    p_log.add_argument("stage_id")
    p_log.add_argument("message")
    p_log.add_argument("--level", default="info", choices=("info", "warn", "error"))

    p_done = sub.add_parser("complete", help="Mark run completed with final video & SRT")
    p_done.add_argument("run_id")
    p_done.add_argument("--video", required=True, help="Workspace-relative MP4 path")
    p_done.add_argument("--srt", default=None, help="Workspace-relative SRT path")
    p_done.add_argument("--duration", type=float, default=None, help="Duration in seconds")
    p_done.add_argument("--summary", default="", help="Optional completion summary")

    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if args.cmd == "init":
        state = init_run(
            args.run_id,
            paper_input=args.paper_input,
            paper_dir=args.paper_dir,
            title=args.title,
            is_reference=args.is_reference,
        )
        print(json.dumps({"ok": True, "run_id": state["run_id"], "state": str(state_path(state["run_id"]))}, ensure_ascii=False))
    elif args.cmd == "stage":
        metrics = json.loads(args.metrics_json) if args.metrics_json else None
        state = update_stage(
            args.run_id,
            args.stage_id,
            status=args.status,
            summary=args.summary,
            metrics=metrics,
        )
        print(json.dumps({"ok": True, "run_id": state["run_id"], "stage": args.stage_id, "status": args.status}, ensure_ascii=False))
    elif args.cmd == "artifact":
        state = add_artifact(
            args.run_id,
            args.stage_id,
            kind=args.kind,
            path=args.path,
            label=args.label,
        )
        print(json.dumps({"ok": True, "run_id": state["run_id"], "stage": args.stage_id, "kind": args.kind}, ensure_ascii=False))
    elif args.cmd == "log":
        ev = append_log(args.run_id, args.stage_id, args.message, level=args.level)
        print(json.dumps({"ok": True, "seq": ev["seq"]}, ensure_ascii=False))
    elif args.cmd == "complete":
        state = complete_run(
            args.run_id,
            video=args.video,
            srt=args.srt,
            duration=args.duration,
            summary=args.summary,
        )
        print(json.dumps({"ok": True, "run_id": state["run_id"], "status": state["status"]}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

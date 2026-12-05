"""Antigravity-native Python workflow for Gemini 4 paper-to-video production (v4 + Scientific Literature).

Run via Antigravity's `run_workflow` tool:
    run_workflow(
        ScriptPath="<repo-root>/.agents/workflows/paper_video_v4.py",
        Args={
            "paper": "2610.17184",       # local PDF, arXiv ID, DOI, PMID, URL, or paper title
            "short": "duodiscover",      # optional short slug
            "plan_only": False,          # True = stop after plan + script + provenance + optional citation audit
            "audit_citations": False,    # True = run Scientific Literature Citation Checker on source manuscript
            "max_fix": 1,                # max visual QA fix loops after export
            "voice_config": "local-tts/lecture-v4/voice.json",
        },
        Description="Gemini 4 paper-to-video pipeline",
    )

All agents run on Gemini 4. Heavy local tasks
(alignment, full render, audio mix) serialize automatically via `scripts/heavy.sh`.
"""

paper_input = (args or {}).get("paper")
if not paper_input:
    raise ValueError("paper_video_v4.py requires Args['paper'] (PDF path, arXiv ID, DOI, URL, or title)")

short_slug = (args or {}).get("short", "")
plan_only = bool((args or {}).get("plan_only", False))
audit_citations = bool((args or {}).get("audit_citations", False))
max_fix = int((args or {}).get("max_fix", 1))
voice_config = (args or {}).get("voice_config", "local-tts/lecture-v4/voice.json")

INGEST_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "paper_id": {"type": "string", "description": "Directory name under paper-studio/papers/"},
        "title": {"type": "string"},
        "pages": {"type": "integer"},
        "curated_facts_path": {"type": "string"},
        "notes": {"type": "string"},
    },
    "required": ["ok", "paper_id"],
}

SCRIPT_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "opening_line": {"type": "string"},
        "est_duration_s": {"type": "number"},
        "lint_errors": {"type": "integer"},
        "citation_audit_summary": {"type": "string"},
        "notes": {"type": "string"},
    },
    "required": ["ok", "opening_line"],
}

VOICE_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "duration": {"type": "number"},
        "opening_end": {"type": "number"},
        "listen": {"type": "array", "items": {"type": "string"}},
        "notes": {"type": "string"},
    },
    "required": ["ok", "duration"],
}

BUILD0_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "files": {"type": "array", "items": {"type": "string"}},
        "groups": {
            "type": "array",
            "items": {"type": "array", "items": {"type": "string"}},
            "description": "Remaining 2D segment module groups (2-4 groups, excluding film and open)",
        },
        "stage3d": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "module": {"type": "string"},
                    "lines": {"type": "string"},
                    "page": {"type": "integer"},
                    "figure": {"type": "string"},
                },
                "required": ["module", "lines"],
            },
        },
        "notes": {"type": "string"},
    },
    "required": ["ok", "groups", "stage3d"],
}

BUILD_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "files": {"type": "array", "items": {"type": "string"}},
        "cover_frame": {"type": "string"},
        "requests": {"type": "array", "items": {"type": "string"}},
        "notes": {"type": "string"},
    },
    "required": ["ok"],
}

EXPORT_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "video": {"type": "string"},
        "duration": {"type": "number"},
        "lufs": {"type": "number"},
        "gemini_report": {"type": "string"},
        "notes": {"type": "string"},
    },
    "required": ["ok", "video"],
}

ACCEPT_SCHEMA = {
    "type": "object",
    "properties": {
        "pass": {"type": "boolean"},
        "report": {"type": "string"},
        "must_fix": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "module": {"type": "string"},
                    "time": {"type": "string"},
                    "issue": {"type": "string"},
                },
                "required": ["module", "issue"],
            },
        },
        "could_improve": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["pass", "must_fix", "report"],
}

PACK_SCHEMA = {
    "type": "object",
    "properties": {
        "ok": {"type": "boolean"},
        "cover_3x4": {"type": "string"},
        "cover_16x9": {"type": "string"},
        "titles": {"type": "array", "items": {"type": "string"}},
        "notes": {"type": "string"},
    },
    "required": ["ok"],
}

# ---------------- Phase 0: Ingest + Paper Processing + Dataset Curator Provenance
phase("Ingest & Provenance")
short_flag = f" --short {short_slug}" if short_slug else ""
ingest = await agent(
    f"Read `.agents/skills/paper-video-google/SKILL.md` (Stage 0) and execute ingestion + provenance curation.\n"
    f"1. Run `python3 paper-studio/tools/ingest_paper.py {paper_input!r}{short_flag} --decompose`.\n"
    f"2. Read `paper-studio/papers/<id>/processed/paper_manifest.json` and `paper.txt`, then extract key opening candidates, "
    f"core metrics, baselines, and conclusions into `paper-studio/papers/<id>/facts.curated.raw.json` following `dataset-curator` provenance rules.\n"
    f"3. Run `uv run ~/.gemini/config/plugins/scientific-literature/skills/dataset_curator/scripts/verify_provenance.py` to generate "
    f"`paper-studio/papers/<id>/facts.curated.json`.\n"
    f"Return structured summary with exact paper_id.",
    schema=INGEST_SCHEMA,
    role="Ingest & Curate Facts",
)
if not ingest.get("ok"):
    raise RuntimeError(f"Ingest failed: {ingest}")

pid = ingest["paper_id"]
log(f"Ingested {pid}: {ingest.get('title', '')} ({ingest.get('pages', '?')} pages)")

# ---------------- Phase 1: Plan + Lecture Script + Gemini 4 Cross-Review + Fact/Citation Check
phase("Plan, Script & Verification")
cite_note = (
    "5. Run Scientific Literature `citation-checker` on `paper-studio/papers/{pid}/paper.pdf` to audit key references and claims, "
    "and note any unsupported/problematic citations in `核查.md`.\n"
    if audit_citations
    else ""
)
script_res = await agent(
    f"Read `.agents/skills/paper-video-google/SKILL.md` (Stage 1), `paper-studio/讲课文案卡.md`, and `paper-studio/速查卡.md`.\n"
    f"Paper directory: `paper-studio/papers/{pid}` (use `paper.txt`, `kit/manifest.json`, and verified `facts.curated.json`).\n"
    f"1. Write `plan.md` (3 opening candidates, v4 lecture outline, MechSet 2D & World3D table, gallery groups, semantic palette) "
    f"and run `page_geom.py` for any 3D stage pages.\n"
    f"2. Write `script.json` (`style: 'lecture-v4'`, `tempo: 1.0`, `lead: 0.15`, `para`, `emph`).\n"
    f"3. Run `lint_script.py` (must be 0 ERROR), `argon.py fields`, `argon.py review` (Gemini 4 Neon + Carbon cross-check), and `argon.py polish`.\n"
    f"4. Fact-check every line against `paper.txt` and `facts.curated.json`, write `核查.md`, fix factual errors, re-lint to 0 ERROR, "
    f"and run `argon.py titles`.\n"
    f"{cite_note}"
    f"Update `status.json` to `check`.",
    schema=SCRIPT_SCHEMA,
    role="Plan, Script & Fact-Check",
)
if not script_res.get("ok"):
    raise RuntimeError(f"Script stage failed: {script_res}")

log(f"Script ready: opening='{script_res['opening_line']}', est={script_res.get('est_duration_s', '?')}s")

if plan_only:
    log("plan_only=True — stopping after plan, script, and provenance verification.")
    result = {"stage": "plan_ready", "paper_id": pid, "ingest": ingest, "script": script_res}
    print(result)
else:
    # ---------------- Phase 2: Gemini TTS Voice + Alignment + Audio QA
    phase("Voice (Gemini TTS)")
    voice = await agent(
        f"Read `.agents/skills/paper-video-google/SKILL.md` (Stage 2) and `paper-studio/声音卡-v4.md`.\n"
        f"Produce voiceover for `paper-studio/papers/{pid}` using `--voice {voice_config}`:\n"
        f"1. Check `python3 paper-studio/tools/gemini_api.py spent` and dry-run `tts_v4.py`.\n"
        f"2. Synthesize with `.tools/sound/bin/python -I paper-studio/tools/tts_v4.py paper-studio/papers/{pid} --voice {voice_config}`.\n"
        f"3. Align via `scripts/heavy.sh .tools/asr/bin/python scripts/gametheory/vo_align.py paper-studio/papers/{pid}/vo`.\n"
        f"4. Run `click_scan.py --fix`, `check_open.py`, and `gemini_review.py audio`; `--redo` any confirmed mispronunciations.\n"
        f"Update `status.json` to `voice`.",
        schema=VOICE_SCHEMA,
        role="Voice Producer (Gemini TTS)",
    )
    if not voice.get("ok"):
        raise RuntimeError(f"Voice stage failed: {voice}")
    log(f"Voice ready: {voice['duration']:.1f}s, opening ends at {voice.get('opening_end', '?')}s")

    # ---------------- Phase 3: Build film.js + open.js, then parallel 2D & World3D modules
    phase("Build (2D + World3D)")
    b0 = await agent(
        f"Read `.agents/skills/paper-video-google/SKILL.md` (Stage 3), `paper-studio/画面语法-v4.md`, and `paper-studio/papers/{pid}/plan.md`.\n"
        f"1. Copy `paper-studio/templates/film.js` to `paper-studio/papers/{pid}/film.js`, populate the `FILM` block, "
        f"and create stub modules for all planned segments so the whole film loads cleanly.\n"
        f"2. Implement `paper-studio/papers/{pid}/seg/open.js` (frame-0 opening line >=96px + citation, check with `render.mjs` & `check_cues.py`).\n"
        f"3. Return the remaining 2D module groups (2-4 groups) and World3D segment specs (1-3 modules).",
        schema=BUILD0_SCHEMA,
        role="Build film.js & open.js",
    )
    if not b0.get("ok"):
        raise RuntimeError(f"Build film/open failed: {b0}")

    s3d_list = b0.get("stage3d", [])
    s3d_names = ", ".join(s["module"] for s in s3d_list) or "none"

    tasks = []
    for grp in b0.get("groups", []):
        tasks.append(("2d", grp))
    for idx, s3 in enumerate(s3d_list, 1):
        tasks.append(("3d", (idx, s3)))

    def _spawn_builder(item):
        kind, payload = item
        if kind == "2d":
            mods = " ".join(payload)
            return agent(
                f"Build 2D v4 segments `{mods}` for `paper-studio/papers/{pid}`.\n"
                f"Follow `paper-studio/画面语法-v4.md`, `paper-studio/engine/v4/图表速查.md`, and `plan.md`. "
                f"3D modules owned by others: {s3d_names}. Only edit your assigned `seg/*.js` files. "
                f"Verify with `render.mjs` load check, `check_cues.py`, and <=12-frame still sheets.",
                schema=BUILD_SCHEMA,
                role=f"Build 2D ({mods})",
            )
        idx, s3 = payload
        return agent(
            f"Build World3D segment #{idx} `seg/{s3['module']}.js` (lines {s3['lines']}, page {s3.get('page', '?')}, "
            f"figure {s3.get('figure', '?')}) for `paper-studio/papers/{pid}`.\n"
            f"Follow `paper-studio/engine/v4/3D速查.md` and `paper-studio/画面语法-v4.md` §4. "
            f"Verify handoff PSNR >= 28 dB, 8-frame sheet, and `check_cues.py`.",
            schema=BUILD_SCHEMA,
            role=f"Build 3D ({s3['module']})",
        )

    built = await parallel(tasks, _spawn_builder)
    reqs = [r for b in built for r in (b.get("requests") or [])]

    # ---------------- Phase 4: Integrate + Preflight + Gemini Stills Review
    phase("Integrate & Preflight")
    integ = await agent(
        f"Integrate all modules for `paper-studio/papers/{pid}` (you now own `film.js` and all `seg/*.js`).\n"
        f"1. Full load check + `check_cues.py` (0 bad, no un-animated lines) + chapter joins + 3D handoff PSNR >= 28 dB.\n"
        f"2. Run `gemini_review.py stills <sheet> --hard-only` on <=12-frame chapter sheets and fix confirmed hard issues.\n"
        f"3. Ensure `python3 paper-studio/tools/preflight.py paper-studio/papers/{pid}` exits 0.\n"
        f"Cross-module requests: {reqs or 'none'}.",
        schema=BUILD_SCHEMA,
        role="Integrate & Preflight",
    )
    if not integ.get("ok"):
        raise RuntimeError(f"Integrate failed: {integ}")

    # ---------------- Phase 5: Export + Gemini Film Review + Bounded Fix Loop
    phase("Export & Multimodal QC")
    version = 1
    short_out = short_slug or pid.split("-")[0]

    async def _export_and_accept(ver):
        exp = await agent(
            f"Export `paper-studio/papers/{pid}` version v{ver} following `.agents/skills/paper-video-google/SKILL.md` Stage 4:\n"
            f"1. `preflight.py` -> `scripts/heavy.sh node paper-studio/engine/render.mjs --film papers/{pid}/film.js --vo vo "
            f"--pipe paper-studio/exports/{pid}/video-v{ver}.mp4 --preset slow --blur 6`.\n"
            f"2. `scripts/heavy.sh .tools/sound/bin/python paper-studio/tools/finish.py paper-studio/papers/{pid} "
            f"--video paper-studio/exports/{pid}/video-v{ver}.mp4 --out paper-studio/exports/{pid}/{short_out}-论文讲解-v{ver}.mp4 --mix v4`.\n"
            f"3. Run `qc_video.py`, `check_open.py --video`, and `gemini_review.py film`.",
            schema=EXPORT_SCHEMA,
            role=f"Export v{ver}",
        )
        if not exp.get("ok"):
            raise RuntimeError(f"Export v{ver} failed: {exp}")
        acc = await agent(
            f"Acceptance QC for `paper-studio/papers/{pid}` v{ver} (`{exp['video']}`).\n"
            f"Verify every hard issue in `{exp.get('gemini_report', '*-gemini.md')}` against extracted stills (<=12/batch), "
            f"verify on-screen numbers/labels against `facts.curated.json` and `paper.txt`, and write `paper-studio/papers/{pid}/qc.md`.",
            schema=ACCEPT_SCHEMA,
            role=f"Accept QC v{ver}",
        )
        return exp, acc

    exp, acc = await _export_and_accept(version)
    fix_round = 0
    while acc.get("must_fix") and fix_round < max_fix:
        fix_round += 1
        by_mod = {}
        for item in acc["must_fix"]:
            by_mod.setdefault(item.get("module") or "film", []).append(item)
        log(f"v{version} has {len(acc['must_fix'])} must-fix items across {list(by_mod.keys())}; fix round {fix_round}")
        await parallel(
            list(by_mod.items()),
            lambda kv: agent(
                f"Fix `paper-studio/papers/{pid}/{'film.js' if kv[0] == 'film' else 'seg/' + kv[0] + '.js'}` "
                f"for v{version} QC issues:\n" + "\n".join(f"- {x.get('time', '')} {x['issue']}" for x in kv[1]),
                schema=BUILD_SCHEMA,
                role=f"Fix {kv[0]} (r{fix_round})",
            ),
        )
        version += 1
        exp, acc = await _export_and_accept(version)

    # ---------------- Phase 6: Package (Covers + Titles)
    phase("Package")
    pack = await agent(
        f"Package `{exp['video']}` for `paper-studio/papers/{pid}`:\n"
        f"Check `paper-studio/upgrade-v4/期号.json`, run `cover.py auto`, verify 3:4 & 16:9 covers and titles against `paper.txt`, "
        f"and set `status.json` stage to `delivered`.",
        schema=PACK_SCHEMA,
        role="Package Covers & Titles",
    )
    result = {
        "stage": "delivered",
        "paper_id": pid,
        "version": version,
        "video": exp["video"],
        "duration": exp.get("duration"),
        "lufs": exp.get("lufs"),
        "must_fix_left": acc.get("must_fix", []),
        "cover_3x4": pack.get("cover_3x4"),
        "cover_16x9": pack.get("cover_16x9"),
        "titles": pack.get("titles", []),
    }
    log(f"Delivered {pid} v{version}: {exp['video']}")
    print(result)

#!/usr/bin/env python3
"""出片前总检：一次跑完 lint_script、check_cues、check_open、click_scan、gap_check（全部章节），出一页汇总和总退出码。

用法（项目根目录；system python3 即可，带 numpy 的工具自动用 .tools/sound/bin/python）：
  python3 paper-studio/tools/preflight.py paper-studio/papers/<id>                 # 出片前：gap_check 抽帧全片（经 heavy.sh）
  python3 paper-studio/tools/preflight.py paper-studio/papers/<id> --gap abs,mot,con   # 只抽这几章（快）
  python3 paper-studio/tools/preflight.py paper-studio/papers/<id> --video paper-studio/exports/<id>/<名>-论文讲解-v1.mp4
                                                                                   # 成片复查：gap_check 用成片，开口 / 咔嗒也复查成片
  选项：--vo vo  --film film.js  --gap all|<scene,…>|skip  --md OUT.md  --no-heavy（gap_check 不排 heavy 队，已在槽里时用）
退出码：0 = 全部过（WARN 要看），1 = 有一项不过，2 = 有工具没跑起来。
每个工具的完整输出存在 paper-studio/previews/<id>/preflight/<工具>.log；汇总也写到 summary.md（或 --md 指定处）。
只读：不改论文目录（要修时按汇总里「修法」一列手动跑 --fix）。

各步与门限（与技能 references/05-质检闸门.md G2–G4 一致）：
  lint_script  script.json：0 ERROR（WARN 列出条数）
  check_cues   film.js + seg/*.js 的 at('ID','片段')：0 bad；有「无动作」的句子记 WARN
  check_open   开场：timeline 起点 ≤ 0.2 s、首字实测 ≤ 0.3 s（onset_fix.onset）、说完 ≤ 2.2 s、措辞、第 0 帧（--video 时）
  click_scan   vo/clips 每句句首咔嗒（≤ 120 ms 的 TTS 起始爆音）：0 处
  gap_check    大变化间隔：抽帧每处 ≤ 10 s、每章一处 ≤ 13 s；成片 12 / 15 s（同 qc_video）
"""
import argparse, datetime, json, os, re, subprocess, sys, time
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PS = ROOT / "paper-studio"
SOUND = ROOT / ".tools/sound/bin/python"
PY = str(SOUND) if SOUND.exists() else sys.executable
HEAVY = ROOT / "scripts/heavy.sh"


def run(name, cmd, logdir, timeout=None):
    t0 = time.time()
    try:
        p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
        out, code = p.stdout + (("\n" + p.stderr) if p.stderr.strip() else ""), p.returncode
    except subprocess.TimeoutExpired as e:
        out, code = (e.stdout or "") + "\n[timeout]", 2
    (logdir / f"{name}.log").write_text("$ " + " ".join(map(str, cmd)) + "\n" + out)
    return code, out, time.time() - t0


def lines_with(out, *keys):
    return [ln.strip() for ln in out.splitlines() if any(k in ln for k in keys)]


def main():
    ap = argparse.ArgumentParser(description="出片前总检（说明见文件头）", formatter_class=argparse.RawDescriptionHelpFormatter,
                                 epilog=__doc__.split("\n\n")[1])
    ap.add_argument("dir", type=Path, help="论文目录 paper-studio/papers/<id>")
    ap.add_argument("--vo", default="vo")
    ap.add_argument("--film", default="film.js")
    ap.add_argument("--gap", default="all", help="all（默认，全部章节）/ scene 名逗号分隔 / skip")
    ap.add_argument("--video", type=Path, default=None, help="成片 mp4：gap_check 用成片，check_open / click_scan 加成片复查")
    ap.add_argument("--md", type=Path, default=None, help="汇总另存一份到这里")
    ap.add_argument("--no-heavy", action="store_true", help="gap_check 抽帧不经 scripts/heavy.sh")
    a = ap.parse_args()
    d = a.dir.resolve()
    if not (d / "script.json").exists() and not (d / a.vo / "timeline.json").exists():
        print(f"{d} 不像论文目录（没有 script.json / {a.vo}/timeline.json）"); sys.exit(2)
    logdir = PS / "previews" / d.name / "preflight"
    logdir.mkdir(parents=True, exist_ok=True)
    T = lambda f: str(HERE / f)
    R = lambda p: str(p.relative_to(ROOT)) if p.is_relative_to(ROOT) else str(p)
    rows = []                                            # (step, PASS/WARN/FAIL/ERROR, 要点, 修法, 秒)

    # 1. lint_script
    code, out, dt = run("lint_script", [PY, "-I", T("lint_script.py"), str(d), "--quiet"], logdir)
    last = (lines_with(out, "lint_script ") or ["(no summary)"])[-1]
    m = re.search(r"(\d+) ERROR, (\d+) WARN", last)
    ne, nw = (int(m.group(1)), int(m.group(2))) if m else (None, None)
    res = "ERROR" if m is None else ("FAIL" if code else ("WARN" if nw else "PASS"))
    errs = [ln for ln in out.splitlines() if ln.startswith("ERROR")][:3]
    rows.append(("lint_script", res, f"{ne} ERROR · {nw} WARN" + ("；" + "；".join(e[:70] for e in errs) if errs else ""),
                 "改 script.json 后重配受影响的句子" if res == "FAIL" else "", dt))

    # 2. check_cues
    film = d / a.film
    if film.exists():
        code, out, dt = run("check_cues", [PY, "-I", T("check_cues.py"), str(film), a.vo], logdir)
        last = (lines_with(out, "cues checked") or ["(no summary)"])[-1]
        m = re.search(r"(\d+) bad · (\d+) lines without", last)
        bad, idle = (int(m.group(1)), int(m.group(2))) if m else (None, None)
        res = "ERROR" if m is None else ("FAIL" if bad else ("WARN" if idle else "PASS"))
        extra = [ln for ln in out.splitlines() if ln.startswith("BAD") or ln.startswith("no action")][:3]
        rows.append(("check_cues", res, last + ("；" + "；".join(x[:70] for x in extra) if extra else ""),
                     "改 at('ID','片段') 的片段 / 给无动作的句子加画面动作" if res in ("FAIL", "WARN") else "", dt))
    else:
        rows.append(("check_cues", "ERROR", f"没有 {R(film)}", "", 0.0))

    # 3. check_open (+ film re-check)
    cmd = [PY, "-I", T("check_open.py"), str(d), "--vo", a.vo]
    if a.video:
        cmd += ["--video", str(a.video.resolve()), "--sheet", str(logdir / "open-sheet.png")]
    code, out, dt = run("check_open", cmd, logdir)
    last = (lines_with(out, "check_open:") or ["(no summary)"])[-1]
    probs = [re.sub(r"\s+", " ", ln) for ln in out.splitlines() if ln.startswith(("FAIL", "WARN"))]
    nf = len([p for p in probs if p.startswith("FAIL")])
    res = "ERROR" if "check_open:" not in last else ("FAIL" if nf or code else ("WARN" if probs else "PASS"))
    on = next((ln for ln in out.splitlines() if "开口（首字实测）" in ln), "")
    on = re.sub(r"\s+", " ", on.split("[")[0]).replace("PASS ", "").strip()
    note = last.replace("check_open: ", "") + ("；" + "；".join(p.split("[")[0].strip()[:90] for p in probs[:3]) if probs else ("；" + on if on else ""))
    fixh = "onset_fix.py <dir> --fix（剪首字前气声 / 咔嗒，timeline 不变）" if any("首字实测" in p and p.startswith("FAIL") for p in probs) else \
           ("见日志" if res == "FAIL" else "")
    rows.append(("check_open", res, note, fixh, dt))

    # 4. click_scan (+ film re-check)
    code, out, dt = run("click_scan", [PY, "-I", T("click_scan.py"), str(d), "--vo", a.vo], logdir)
    head = (lines_with(out, "click_scan [") or ["(no summary)"])[0]
    hits = [ln.split()[0] for ln in out.splitlines() if "片段内" in ln]
    m = re.search(r"(\d+) 处句首咔嗒", head)
    res = "ERROR" if m is None or code == 2 else ("FAIL" if code else "PASS")
    note = (f"{len(hits)} 处：{' '.join(hits[:14])}" + (" …" if len(hits) > 14 else "")) if hits else "0 处"
    if a.video:
        c2, o2, d2 = run("click_scan-film", [PY, "-I", T("click_scan.py"), str(a.video.resolve()), "--vo", a.vo], logdir)
        h2 = [ln.split()[0] for ln in o2.splitlines() if "片段内" in ln]
        note += f"；成片复查 {len(h2)} 处" + (f"（{' '.join(h2[:8])}{' …' if len(h2) > 8 else ''}）" if h2 else "")
        dt += d2
    rows.append(("click_scan", res, note, "click_scan.py <dir> --fix（clip + vo.wav 同步清零、5 ms 淡，时间轴不变）" if res == "FAIL" else "", dt))

    # 5. gap_check
    if a.gap == "skip":
        rows.append(("gap_check", "SKIP", "--gap skip", "", 0.0))
    else:
        gj = logdir / "gap_check.json"
        if a.video:
            cmd = [PY, "-I", T("gap_check.py"), str(d), "--video", str(a.video.resolve()), "--vo", a.vo, "--scene", a.gap, "--json", str(gj)]
        else:
            cmd = [PY, "-I", T("gap_check.py"), str(d), "--vo", a.vo, "--film", a.film, "--scene", a.gap, "--json", str(gj)]
            if not a.no_heavy and HEAVY.exists() and not os.environ.get("AE_VIDEO_HEAVY_SLOT"):
                cmd = [str(HEAVY), *cmd]
        # v4 (2026-11-28): lecture films hold each mechanism set until understood (user picked calm over fast cuts);
        # the big-change gap is only a safety net for a picture that never changes: 25 s, one per chapter 30 s.
        try:
            v4 = json.loads((d / "script.json").read_text()).get("style") == "lecture-v4"
        except Exception:
            v4 = False
        if v4:
            cmd += ["--limit", "25", "--one", "30"]
        code, out, dt = run("gap_check", cmd, logdir)
        last = (lines_with(out, "大变化间隔（") or ["(no summary)"])[-1]
        fails = [re.sub(r"\s+", " ", ln) for ln in out.splitlines() if ln.strip().startswith("FAIL ") and "大变化间隔" not in ln]
        mode = (lines_with(out, "gap_check ") or [""])[0].split("：", 1)[-1]
        res = "ERROR" if "大变化间隔（" not in last else ("FAIL" if code else "PASS")
        if v4 and res == "FAIL":
            # lead 2026-11-28: in v4 dark MechSet stages a camera truck changes too few pixels to count, and integrators
            # started adding light sweeps just to pass; for lecture-v4 this is advisory only (WARN), never a reason to add effects
            res = "WARN"
        note = re.sub(r"^(PASS|FAIL)\s*", "", last.replace("大变化间隔", "").strip()) + (f"；{mode}" if mode else "") + ("；" + "；".join(f[5:80] for f in fails[:3]) if fails else "")
        rows.append(("gap_check", res, note, "只改该章模块：长间隔里加镜头推拉 / 换版（每 8–10 s 一次），不加内容" if res == "FAIL" else "", dt))

    # summary
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    nfail = sum(1 for r in rows if r[1] == "FAIL")
    nerr = sum(1 for r in rows if r[1] == "ERROR")
    total = 2 if nerr else (1 if nfail else 0)
    verdict = {0: "PASS 可以出片", 1: f"FAIL {nfail} 项不过，修完再出片", 2: f"ERROR {nerr} 个工具没跑起来（看日志）"}[total]
    md = [f"# preflight · {d.name}", "", f"{now} · vo `{a.vo}` · film `{a.film}`" + (f" · 成片 `{R(a.video.resolve())}`" if a.video else "") + f" · 日志 `{R(logdir)}/`", "",
          "| 步骤 | 结果 | 要点 | 修法 | 用时 |", "|---|---|---|---|---|"]
    for s, r, n, f, t in rows:
        md.append(f"| {s} | {r} | {n.replace('|', '/')} | {f} | {t:.0f} s |")
    md += ["", f"**总结：{verdict}**（退出码 {total}）", ""]
    text = "\n".join(md)
    (logdir / "summary.md").write_text(text)
    if a.md:
        a.md.parent.mkdir(parents=True, exist_ok=True); a.md.write_text(text)
    print(f"preflight {d.name}  ({now}, logs {R(logdir)}/)")
    w = max(len(r[0]) for r in rows)
    for s, r, n, f, t in rows:
        print(f"  {r:5s} {s:{w}s}  {n}" + (f"\n        修法：{f}" if f else ""))
    print(verdict)
    sys.exit(total)


if __name__ == "__main__":
    main()

"""v4 配音：按段整段合成（默认 Gemini TTS），按逐字对齐切回句子，产出和 tts_lines.py 完全相同的下游格式。

为什么（upgrade-v4/voice/报告.md）：v3 逐句单独合成，每句都像重新起头念稿；整段合成让句子之间有承接。

用法（项目根目录；生成走云端，不占 heavy 槽；对齐自动经 scripts/heavy.sh 跑 .tools/asr）：
  .tools/sound/bin/python -I paper-studio/tools/tts_v4.py paper-studio/papers/<id>
  .tools/sound/bin/python -I paper-studio/tools/tts_v4.py paper-studio/papers/<id> --dry-run       # 只看分段和估价
  选项：--script script.json  --out vo  --voice 音色配置.json（默认 local-tts/lecture-v4/voice.json）
        --model / --gemini-voice / --style / --style-mode prefix|system（临时覆盖音色配置）
        --tempo（默认音色配置的 tempo，**不读** script 的 tempo 1.2）  --lead（默认 script lead，否则 0.15）
        --gaps script|natural  --gap-min 0.1 --gap-max 0.45 --para-gap 1.0 --scene-gap 1.4 --scene-gap-max 2.0
        --same-chapter hook,title（这些 scene 之间只算换段，不算换章）  --hook-fit 2.2（开场句要在 2.2 s 内说完：
        含开场句的那次请求按这个挑 / 重配，最后只给开场句加速 ≤1.25×；0 = 不管）
        --no-verify（跳过逐句自检：每个片段单独转写，多念的切掉、还错的带上下文重配）  --clip-cer 0.15
        --req-chars 0（>0：同一章相邻几段拼成一次请求，最多这么多字；实测漏句变多，不建议）  --workers 4
        --min-req-chars 90（短于这么多字的段和同章相邻段合成一次请求：3.8 Flash TTS 短输入常整段念两遍）
        --retry-cer 0.06 --max-tries 3（整段字错率超过就重配这一段，留最好的一次）  --min-rate 3.5（整段慢于这么多字/秒
        = 模型重复念了一遍、whisper 只认出一份，按失败重配）  --line-min 0.9（整段里某句对上不到 90 % 且差 ≥ 3 个字，或不到 75 %，就单独补配这一句）  --purpose voice:<id>
        --lexicon X.json（读法表 {"写法": "念法"}，只改 say、不改字幕；依次叠加 local-tts/lecture-v4/lexicon.json、
        <论文>/tts_lexicon.json、--lexicon；timeline 的 text 记实际念的）
        --redo H02,A06（听审查出读错的句子：带上前后句重配，新版本记在 vo/tts_v4_overrides.json，之后每次都用它；
        再 --redo 同一句就再换一版；改了这句的 say 自动作废）
        --gen-only（只生成缺的整段，不对齐不切；批量时先全部生成，再一次性对齐 raw/*.wav）
然后照旧：scripts/heavy.sh .tools/asr/bin/python scripts/gametheory/vo_align.py paper-studio/papers/<id>/vo

读 script.json（lines: id, scene, text = 字幕, say = 配音, ev, gap, para = 段落号）。有 para 时同一 para 的相邻句子
连起来合成一段；没有 para 时按 scene 自动分段（每段 3–5 句、80–180 字）。
写：vo/raw/u<段>-<哈希>[-tN].wav、s-<句>-…（补配）、sv-…（自检重配）、override-<句>-rN.wav（--redo）（缓存：键 = 段文本 + 音色配置，改一句只重配那一段；.align.json = 对齐，.meta.json = 生成信息）
    vo/clips/<id>.wav（48 kHz 单声道 16 bit，句首咔嗒 / 气声已清、两端 5 ms 淡）、vo/timeline.json（vo_align.py 格式，
    多了 engine / gaps 和每句的 para）、vo/vo.wav（节目音轨）、vo/tts_v4_qc.json（每段字错率、每句切点、咔嗒 / 开口）。
时间线停顿（声音卡-v4：音乐在停顿里抬起来）：段内句间 = script gap（夹在 gap-min..gap-max）；换段 ≥ para-gap；
换章（scene 变，same-chapter 里的除外）≥ scene-gap、≤ scene-gap-max；--gaps natural 时段内用模型自己的停顿。
"""
import argparse, hashlib, json, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import numpy as np                      # noqa: E402
import soundfile as sf                  # noqa: E402
from tts_v4_align import norm           # noqa: E402
from click_scan import scan, fix        # noqa: E402
from onset_fix import trim_lead         # noqa: E402

FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
ASR_PY = ROOT / ".tools/asr/bin/python"
HEAVY = ROOT / "scripts/heavy.sh"
DEFAULT_VOICE = ROOT / "local-tts/lecture-v4/voice.json"
DEFAULT_LEXICON = ROOT / "local-tts/lecture-v4/lexicon.json"
FALLBACK_VOICE = dict(id="gemini-default", backend="gemini", model="gemini-3.8-flash-tts", voice="Kore",
                      style=None, style_mode="prefix", tempo=1.0)
END = "。！？!?…；;."


# ------------------------------------------------------------------ paragraphs
def paragraphs(lines):
    """[[line, ...], ...] in script order"""
    if any("para" in L for L in lines):
        out = []
        for L in lines:
            if out and out[-1][0].get("para") == L.get("para") and out[-1][0]["scene"] == L["scene"]:
                out[-1].append(L)
            else:
                out.append([L])
        return out
    out = []
    for L in lines:                                     # auto: per scene, 3-5 sentences, 80-180 chars
        cur = out[-1] if out and out[-1][0]["scene"] == L["scene"] else None
        n = sum(len(norm(x["say"])) for x in cur) if cur else 0
        if cur and len(cur) < 5 and n + len(norm(L["say"])) <= 180 and (len(cur) < 3 or n < 80):
            cur.append(L)
        else:
            out.append([L])
    for i in range(len(out) - 1, 0, -1):                # fold a tiny tail into the previous paragraph of the scene
        a, b = out[i - 1], out[i]
        if a[0]["scene"] == b[0]["scene"] and len(b) == 1 and len(norm(b[0]["say"])) < 30 and \
                sum(len(norm(x["say"])) for x in a + b) <= 220:
            out[i - 1] = a + b; del out[i]
    return out


def say_of(L):
    s = L.get("_spoken", L["say"]).strip()
    return s if s and s[-1] in END + "，,、：:" else s + "。"


def requests_of(paras, req_chars, min_chars=0, chap=lambda L: L["scene"], max_merge=260):
    """group paragraphs into TTS requests. req_chars > 0: pack neighbours of one chapter up to req_chars.
    min_chars > 0: a paragraph shorter than this joins its neighbour in the same chapter (next one, else the previous),
    up to max_merge chars — Gemini 3.8 Flash TTS tends to read a short input twice (2026-11-28: 55-82-char paragraphs
    were repeated in 3 of 3 takes)."""
    size = lambda r: sum(len(say_of(L)) for q in r for L in q)
    reqs = []
    for p in paras:
        r = reqs[-1] if reqs else None
        if req_chars and r and chap(r[0][0]) == chap(p[0]) and size(r) + size([p]) <= req_chars:
            r.append(p)
        else:
            reqs.append([p])
    if min_chars:
        i = 0
        while i < len(reqs):
            r = reqs[i]
            if size(r) < min_chars:
                for j in (i + 1, i - 1):
                    if 0 <= j < len(reqs) and chap(reqs[j][0][0]) == chap(r[0][0]) and size(reqs[j]) + size(r) <= max_merge:
                        lo, hi = min(i, j), max(i, j)
                        reqs[lo:hi + 1] = [reqs[lo] + reqs[hi]]
                        i = lo - 1
                        break
            i += 1
    return reqs


# ------------------------------------------------------------------ backends
def gen_gemini(text, cfg, purpose):
    """cfg: model, voice, style + style_mode (gemini_api.tts: prefix = '<style>：<text>'), or template = '...{text}'
    (the whole prompt; text the model reads before / after the script is cut off by the alignment step)"""
    import gemini_api as G
    if cfg.get("template"):
        text = cfg["template"].replace("{text}", text)
    kw = dict(voice=cfg["voice"], model=cfg["model"], style=None if cfg.get("template") else cfg.get("style"),
              purpose=purpose, style_mode=cfg.get("style_mode", "prefix"))
    if cfg.get("backend_api"):
        kw["backend"] = cfg["backend_api"]
    return G.tts(text, **kw)


BACKENDS = {"gemini": gen_gemini}      # local fallback: tools/tts_lines.py (Qwen3 Base, per line)


# ------------------------------------------------------------------ audio helpers
def env_db(x, sr, win=0.01):
    n = int(sr * win)
    m = len(x) // n
    e = np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-12)
    return 20 * np.log10(e / max(e.max(), 1e-9)), n


def cut_point(x, sr, a, b, lo, hi, quiet_db=-40.0):
    """where to cut between two sentences: the longest quiet run near [a, b] (ASR end / start); else the quietest 10 ms.
    returns (cut s, quiet run (s0, s1) or None, method)"""
    db, n = env_db(x, sr)
    w0 = max(int((min(a, b) - 0.35) * 100), int(lo * 100) + 1)
    w1 = min(int((max(a, b) + 0.35) * 100) + 1, int(hi * 100) - 1, len(db) - 1)
    if w1 <= w0:
        c = (a + b) / 2
        return c, None, "fallback"
    q = db[w0:w1] < quiet_db
    best, i = None, 0
    mid = (a + b) / 2 * 100 - w0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]:
                j += 1
            key = (j - i, -abs((i + j) / 2 - mid))
            if best is None or key > best[0]:
                best = (key, i, j)
            i = j
        else:
            i += 1
    if best and best[0][0] >= 3:                       # >= 30 ms of quiet
        s0, s1 = (w0 + best[1]) / 100, (w0 + best[2]) / 100
        return (s0 + s1) / 2, (s0, s1), "quiet"
    k = int(np.argmin(db[w0:w1])) + w0                 # no pause: quietest window, at a zero crossing
    c = int(k * n + n // 2)
    zc = np.where(np.diff(np.signbit(x[max(0, c - n):c + n])))[0]
    if zc.size:
        c = max(0, c - n) + int(zc[np.argmin(np.abs(zc - n))])
    return c / sr, None, "tight"


def tail_trim(x, sr, thr_db=-42.0, keep=0.12):
    db, n = env_db(x, sr)
    on = np.where(db > thr_db)[0]
    if not on.size:
        return x
    e = min(len(x), (on[-1] + 1) * n + int(keep * sr))
    return x[:e]


def fades(x, sr, fi=0.005, fo=0.01):
    x = np.array(x, np.float32)
    a, b = int(fi * sr), int(fo * sr)
    if len(x) > a + b:
        x[:a] *= np.linspace(0, 1, a, dtype=np.float32)
        x[len(x) - b:] *= np.linspace(1, 0, b, dtype=np.float32)
    return x


def pause_runs(x, sr, thr_db=-40.0, min_s=0.08):
    """inside-speech pauses of a raw take (seconds) — for the report"""
    db, _ = env_db(x, sr)
    on = np.where(db > thr_db)[0]
    if not on.size:
        return []
    q = db[on[0]:on[-1] + 1] < thr_db
    runs, i = [], 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]:
                j += 1
            if (j - i) / 100 >= min_s:
                runs.append(round((j - i) / 100, 2))
            i = j
        else:
            i += 1
    return runs


def junk_bounds(x, sr, al, lead_max=0.8):
    """(start, end, info): where the script really starts / ends in a take, from its alignment. Text the model said
    before the script (a style prompt read aloud — even when whisper skipped it, the first matched character comes
    late) or after it (a repeat, an ad-lib) is cut at the nearest pause."""
    T, m = al["t"], al["m"]
    dur_x = len(x) / sr
    start0, end0, junk = 0.0, dur_x, {}
    if 1 not in m:
        return start0, end0, junk
    db, _ = env_db(x, sr)

    def voiced(t0, t1):                                # seconds of sound (> -35 dB of peak) in [t0, t1)
        a, b = max(0, int(t0 * 100)), max(0, int(t1 * 100))
        return float((db[a:b] > -35).sum()) / 100

    i0, i1 = m.index(1), len(m) - 1 - m[::-1].index(1)
    first = T[i0][0] - 0.2 * i0                       # unmatched leading units: ~0.2 s each
    if (len(al.get("junk_before", "")) >= 4 or first > lead_max) and voiced(0, first - 0.1) >= 0.25:
        start0 = cut_point(x, sr, first - 0.1, first - 0.1, 0.0, first + 0.1)[0]
        junk["before"] = dict(text=al.get("junk_before", "")[:80] or "（转写里没有，按首字时间切）", s=round(start0, 2))
    e_est = T[i1][1] + 0.2 * (len(m) - 1 - i1)
    if len(al.get("junk_after", "")) >= 4 and voiced(e_est + 0.15, dur_x) >= 0.25:   # not whisper's 「感谢观看」
        end0 = cut_point(x, sr, e_est + 0.15, e_est + 0.15, max(start0, e_est - 0.1), dur_x)[0]
        junk["after"] = dict(text=al["junk_after"][:80], s=round(dur_x - end0, 2))
    return start0, end0, junk


def clean_clip(y, sr, info):
    """click -> clear it, then cut breath / noise before the first word (twice); trim the tail; fades"""
    info.setdefault("onset_cut", 0.0)
    for _ in range(2):
        hit = scan(y, sr)
        if hit:
            y = fix(y, sr, hit); info.setdefault("click", hit)
        y, cut = trim_lead(y, sr, keep=0.05)
        info["onset_cut"] = round(info["onset_cut"] + cut, 3)
        if not hit and not cut:
            break
    return fades(tail_trim(y, sr), sr)


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dir", type=Path)
    ap.add_argument("--script", default="script.json")
    ap.add_argument("--out", default="vo")
    ap.add_argument("--voice", type=Path, default=None)
    ap.add_argument("--model"); ap.add_argument("--gemini-voice"); ap.add_argument("--style")
    ap.add_argument("--style-mode", choices=["prefix", "system"])
    ap.add_argument("--tempo", type=float); ap.add_argument("--lead", type=float)
    ap.add_argument("--gaps", choices=["script", "natural"], default="script")
    ap.add_argument("--gap-min", type=float, default=0.1); ap.add_argument("--gap-max", type=float, default=0.45)
    ap.add_argument("--para-gap", type=float, default=1.0)
    ap.add_argument("--scene-gap", type=float, default=1.4); ap.add_argument("--scene-gap-max", type=float, default=2.0)
    ap.add_argument("--same-chapter", default="hook,title")
    ap.add_argument("--hook-fit", type=float, default=2.2)
    ap.add_argument("--req-chars", type=int, default=0)
    ap.add_argument("--min-req-chars", type=int, default=90, help="shorter paragraphs share a request with a neighbour")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--line-min", type=float, default=0.9, help="re-voice a sentence alone when < this share matched")
    ap.add_argument("--min-rate", type=float, default=3.5, help="a take slower than this (units/s) counts as failed")
    ap.add_argument("--retry-cer", type=float, default=0.06); ap.add_argument("--max-tries", type=int, default=3)
    ap.add_argument("--purpose", default=None)
    ap.add_argument("--no-verify", dest="verify", action="store_false", help="skip the per-clip ASR check")
    ap.add_argument("--redo", default=None, help="ID,ID: re-voice these lines (with context), keep the new version")
    ap.add_argument("--clip-cer", type=float, default=0.15, help="per-clip check: re-voice above this")
    ap.add_argument("--lexicon", type=Path, default=None, help="extra {term: spoken form} json")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--gen-only", action="store_true", help="only generate missing takes (no alignment / cutting)")
    a = ap.parse_args()

    d = a.dir.resolve()
    script = json.loads((d / a.script).read_text())
    vpath = a.voice or (DEFAULT_VOICE if DEFAULT_VOICE.exists() else None)
    cfg = dict(FALLBACK_VOICE)
    if vpath:
        cfg.update(json.loads(Path(vpath).read_text()).get("engine", {}))
    for k, v in (("model", a.model), ("voice", a.gemini_voice), ("style", a.style), ("style_mode", a.style_mode)):
        if v is not None:
            cfg[k] = v
    tempo = a.tempo if a.tempo is not None else float(cfg.get("tempo", 1.0))
    lead = a.lead if a.lead is not None else float(script.get("lead", 0.15))
    purpose = a.purpose or f"voice:{d.name}"
    gen = BACKENDS[cfg["backend"]]
    ckey = {k: cfg.get(k) for k in ("backend", "model", "voice", "style", "style_mode", "backend_api")}
    if cfg.get("template"):
        ckey["template"] = cfg["template"]
    # spoken-form lexicon (applied to say only; subtitles keep `text`): global, then the paper's, then --lexicon
    lex = {}
    for lp in (DEFAULT_LEXICON, d / "tts_lexicon.json", a.lexicon):
        if lp and Path(lp).exists():
            lex.update({k: v for k, v in json.loads(Path(lp).read_text()).items() if not k.startswith("_")})
    lines = []
    for L in script["lines"]:
        sp = L["say"]
        for k in sorted(lex, key=len, reverse=True):         # English terms match whole words only (Pi ≠ API)
            pat = ("(?<![A-Za-z])" if k[:1].isascii() and k[:1].isalpha() else "") + re.escape(k) + \
                  ("(?![A-Za-z])" if k[-1:].isascii() and k[-1:].isalpha() else "")
            sp = re.sub(pat, lambda _m, v=lex[k]: v, sp)
        lines.append(dict(L, _spoken=sp) if sp != L["say"] else L)
    if lex:
        print(f"lexicon: {len(lex)} entries, {sum('_spoken' in L for L in lines)} lines changed", flush=True)
    paras = paragraphs(lines)
    para_of = {L["id"]: i for i, p in enumerate(paras) for L in p}
    same = set(s for s in a.same_chapter.split(",") if s)

    def chapter(L):
        return "§open" if L["scene"] in same else L["scene"]

    reqs = requests_of(paras, a.req_chars, a.min_req_chars, chapter)
    VO = d / a.out
    raw, clips = VO / "raw", VO / "clips"

    def rtext(r):
        parts = [say_of(L) for p in r for L in p]
        sep = " " if parts and not any("\u4e00" <= c <= "\u9fff" for s in parts for c in s) else ""
        return sep.join(parts)

    def rkey(r):
        h = hashlib.sha1(json.dumps([rtext(r), ckey, "v4.1"], ensure_ascii=False).encode()).hexdigest()[:10]
        rep = [L for p in r for L in p if L.get("_repair")]
        if rep:
            return f"s{rep[0].get('_tag', '')}-{rep[0]['id']}-{h}"
        return f"u{para_of[r[0][0]['id']] + 1:02d}-{h}"

    nchar = sum(len(rtext(r)) for r in reqs)
    print(f"tts_v4 | {cfg['backend']} {cfg.get('model')} {cfg.get('voice')} | tempo {tempo} lead {lead} | "
          f"{len(lines)} lines, {len(paras)} paragraphs, {len(reqs)} requests, {nchar} chars "
          f"(~{nchar / 4.6:.0f} s, ~{nchar / 4.6 * 25 * 9e-6:.3f} USD at 3.8 Flash)", flush=True)
    if a.dry_run:
        for r in reqs:
            print(f"  {rkey(r)} [{', '.join(L['id'] for p in r for L in p)}] {len(rtext(r))} 字 | {rtext(r)[:60]}…")
        return
    raw.mkdir(parents=True, exist_ok=True); clips.mkdir(parents=True, exist_ok=True)

    # ---- 1) generate missing takes, align, retry bad ones (best of max_tries)
    def take(r, t):
        return raw / (rkey(r) + (f"-t{t}" if t else "") + ".wav")

    def hook_req(r):
        return bool(a.hook_fit) and lines[0]["scene"] == "hook" and r[0][0]["id"] == lines[0]["id"]

    def best_take(r):
        cands = []
        for t in range(a.max_tries):
            w = take(r, t)
            al = w.with_suffix(".align.json")
            if w.exists() and al.exists():
                j = json.loads(al.read_text())
                if len(j["units"]) != len(norm(rtext(r))):        # aligned with an older norm(): align again
                    al.unlink()
                    continue
                mi = [i for i, v in enumerate(j["m"]) if v]
                core = j["t"][mi[-1]][1] - j["t"][mi[0]][0] if mi else j["dur"]
                rate = len(j["units"]) / max(0.5, core)          # far too slow = the model repeated text whisper
                score = j["cer"] + (1.0 if rate < a.min_rate else 0.0)   # folded into one copy
                if hook_req(r):                                  # the opening line must be said by --hook-fit s
                    n0 = len(norm(say_of(lines[0])))             # even after its own speed-up (<= 1.25x)
                    said = (j["t"][n0 - 1][1] - j["t"][0][0]) / 1.25 + lead + 0.05
                    score += 0.5 if said > a.hook_fit else 0.0
                cands.append((score, t, w))
        return min(cands) if cands else None

    def synth(job):
        r, t = job
        w = take(r, t)
        t0 = time.time()
        data = gen(rtext(r), cfg, purpose)
        tmp = w.with_suffix(".part")
        tmp.write_bytes(data); tmp.rename(w)
        x, sr = sf.read(w, dtype="float32")
        w.with_suffix(".meta.json").write_text(json.dumps(dict(
            text=rtext(r), engine=ckey, gen_seconds=round(time.time() - t0, 2), seconds=round(len(x) / sr, 3), sr=sr,
            lines=[L["id"] for p in r for L in p]), ensure_ascii=False))
        print(f"  gen {w.name} {len(x) / sr:.1f}s in {time.time() - t0:.1f}s", flush=True)
        return w

    def ensure(rs):
        for rnd in range(a.max_tries + 1):
            jobs = []
            for r in rs:
                have = [t for t in range(a.max_tries) if take(r, t).exists()]
                if not have:
                    jobs.append((r, 0))
                elif rnd > 0:
                    b = best_take(r)
                    if b and b[0] > a.retry_cer and len(have) < a.max_tries:
                        jobs.append((r, min(set(range(a.max_tries)) - set(have))))
            if rnd > 0 and not jobs:
                break
            if rnd > 0:
                print(f"  retry round {rnd}: {len(jobs)} request(s) above cer {a.retry_cer}", flush=True)
            if jobs:
                with ThreadPoolExecutor(max(1, a.workers)) as ex:
                    list(ex.map(synth, jobs))
            if a.gen_only:
                return False
            al_jobs = [dict(wav=str(take(r, t)), text=rtext(r), out=str(take(r, t).with_suffix(".align.json")))
                       for r in rs for t in range(a.max_tries)
                       if take(r, t).exists() and not take(r, t).with_suffix(".align.json").exists()]
            if al_jobs:
                jf = raw / "_align-job.json"
                jf.write_text(json.dumps(al_jobs, ensure_ascii=False))
                subprocess.run([str(HEAVY), str(ASR_PY), "-I", str(HERE / "tts_v4_align.py"), str(jf)], check=True,
                               cwd=ROOT)

        return True

    if not ensure(reqs):
        return

    # ---- 2) cut each take into sentences
    def cut_take(r):
        segs_, info_ = {}, {}
        cer, t, w = best_take(r)
        al = json.loads(w.with_suffix(".align.json").read_text())
        x, sr = sf.read(w, dtype="float32")
        if x.ndim > 1:
            x = x.mean(1)
        ls = [L for p in r for L in p]
        offs, o = [], 0
        for L in ls:
            offs.append(o); o += len(norm(say_of(L)))
        assert o == len(al["units"]), (w.name, o, len(al["units"]))
        T = al["t"]
        dur_x = len(x) / sr
        start0, end0, junk = junk_bounds(x, sr, al)
        cuts, prev = [], start0
        for k in range(1, len(ls)):
            ae, bs = T[offs[k] - 1][1], T[offs[k]][0]
            c, run, how = cut_point(x, sr, ae, bs, prev, end0)
            cuts.append((c, run, how)); prev = c
        bounds = [start0] + [c for c, _, _ in cuts] + [end0]
        nat = [round(run[1] - run[0], 2) if run else 0.0 for _, run, _ in cuts]
        rq = (dict(take=w.name, lines=[L["id"] for L in ls], cer=cer, tries=sum(take(r, i).exists() for i in range(a.max_tries)),
                                   asr=al["asr"], junk=junk, pauses=pause_runs(x[int(start0 * sr):int(end0 * sr)], sr),
                                   natural_gaps=nat,
                                   cuts=[dict(t=round(c, 3), how=h) for c, _, h in cuts]))
        for k, L in enumerate(ls):
            y = x[int(bounds[k] * sr):int(bounds[k + 1] * sr)]
            info = dict(take=w.name, cut=cuts[k - 1][2] if k else "start", natural_gap_after=nat[k] if k < len(nat) else None)
            y = clean_clip(y, sr, info)
            m0 = sum(al["m"][offs[k]:offs[k] + len(norm(say_of(L)))])
            info["matched"] = round(m0 / max(1, len(norm(say_of(L)))), 3)
            segs_[L["id"]] = (y, sr)
            info_[L["id"]] = info
        return rq, segs_, info_

    qc, segs = dict(engine=ckey, requests=[], lines={}), {}
    for r in reqs:
        rq, sg, inf = cut_take(r)
        qc["requests"].append(rq); segs.update(sg); qc["lines"].update(inf)
    # a sentence the paragraph take left out / garbled (matched < --line-min) is voiced on its own and spliced in
    def needs_repair(L):                       # a real omission, not one misheard / homophone character
        m, n = qc["lines"][L["id"]]["matched"], len(norm(say_of(L)))
        return m < 0.75 or (m < a.line_min and (1 - m) * n >= 2.5)

    def repair(bad):
        """re-voice each line with its neighbours from the same request as context (a lone sentence makes 3.8 Flash
        TTS read the director's notes aloud or add words of its own); returns {id: (seg, info, rq)} for the line only"""
        reps = []
        for L in bad:
            grp = next([x for p in r for x in p] for r in reqs if any(x["id"] == L["id"] for p in r for x in p))
            k = [x["id"] for x in grp].index(L["id"])
            lo, hi = k, k + 1
            while sum(len(say_of(x)) for x in grp[lo:hi]) < 60 and (lo > 0 or hi < len(grp)):
                if lo > 0:
                    lo -= 1
                if sum(len(say_of(x)) for x in grp[lo:hi]) < 60 and hi < len(grp):
                    hi += 1
            tag = L.get("_tag", "")
            reps.append([[dict(x, _repair=True, _tag=tag) if x["id"] == L["id"] else x for x in grp[lo:hi]]])
        ensure(reps)
        out = {}
        for L, r in zip(bad, reps):
            rq, sg, inf = cut_take(r)
            out[L["id"]] = (sg[L["id"]], inf[L["id"]], rq)
        return out

    def verify(ids):
        """per-clip ASR check (same idea as vo_align): {id: alignment of the finished clip against its line}"""
        chk = raw / "_check"
        chk.mkdir(exist_ok=True)
        jobs, files = [], {}
        for i in ids:
            y, sr = segs[i]
            h = hashlib.sha1(np.asarray(y, np.float32).tobytes()).hexdigest()[:10]
            w = chk / f"{i}-{h}.wav"
            if not w.exists():
                sf.write(w, y, sr, subtype="FLOAT")
            files[i] = w
            if not w.with_suffix(".align.json").exists():
                jobs.append(dict(wav=str(w), text=say_of(by_id[i]), out=str(w.with_suffix(".align.json"))))
        if jobs:
            jf = chk / "_job.json"
            jf.write_text(json.dumps(jobs, ensure_ascii=False))
            subprocess.run([str(HEAVY), str(ASR_PY), "-I", str(HERE / "tts_v4_align.py"), str(jf)], check=True, cwd=ROOT)
        return {i: json.loads(w.with_suffix(".align.json").read_text()) for i, w in files.items()}

    by_id = {L["id"]: L for L in lines}
    ov_path = VO / "tts_v4_overrides.json"
    ov = json.loads(ov_path.read_text()) if ov_path.exists() else {}
    sig = lambda L: hashlib.sha1(json.dumps([say_of(L), ckey], ensure_ascii=False).encode()).hexdigest()[:10]
    redo_set = set(i for i in (a.redo or "").split(",") if i)
    keep_ov = lambda i: i in redo_set or (ov.get(i, {}).get("sig") == sig(by_id[i]) and (raw / ov[i]["file"]).exists())
    bad = [L for L in lines if needs_repair(L)]
    if bad:
        print(f"  repair {len(bad)} line(s) with context: {', '.join(L['id'] for L in bad)}", flush=True)
        for i, (sg, inf, rq) in repair(bad).items():
            if inf["matched"] > qc["lines"][i]["matched"]:
                inf["repaired_from"] = qc["lines"][i]["matched"]
                qc["requests"].append(rq); segs[i] = sg; qc["lines"][i] = inf

    # ---- 2b) check every finished clip on its own: trim words around the sentence (a repeat, an ad-lib, a prompt
    # read aloud), re-voice clips that are still wrong (once), keep whichever version reads better
    if a.verify:
        chk_lines = [L for L in lines if not keep_ov(L["id"])]     # manual picks are not second-guessed by ASR
        res = verify([L["id"] for L in chk_lines])
        redo = []
        for L in chk_lines:
            i, al = L["id"], res[L["id"]]
            info = qc["lines"][i]
            info["clip_cer"] = al["cer"]
            y, sr = segs[i]
            s0, e0, junk = junk_bounds(y, sr, al, lead_max=0.6)
            if junk and al["cer"] <= a.clip_cer:
                segs[i] = (clean_clip(y[int(s0 * sr):int(e0 * sr)], sr, info), sr)
                info["clip_trim"] = junk
            elif al["cer"] > a.clip_cer:
                redo.append(dict(L, _tag="v"))
        if redo:
            print(f"  clip check: re-voice {len(redo)} line(s): {', '.join(L['id'] for L in redo)}", flush=True)
            rep = repair(redo)
            old_segs = {i: segs[i] for i in rep}
            for i, (sg, inf, rq) in rep.items():
                segs[i] = sg
            res2 = verify(list(rep))
            for i, (sg, inf, rq) in rep.items():
                if res2[i]["cer"] < res[i]["cer"]:
                    inf["revoiced_from_cer"] = res[i]["cer"]; inf["clip_cer"] = res2[i]["cer"]
                    qc["requests"].append(rq); qc["lines"][i] = inf
                else:
                    segs[i] = old_segs[i]

    # ---- 2c) manual re-voice (--redo ID,ID after a listening review); the chosen version is kept across runs
    redo_ids = [i for i in (a.redo or "").split(",") if i]
    if redo_ids:
        unknown = [i for i in redo_ids if i not in by_id]
        assert not unknown, f"--redo: no such line {unknown}"
        tagged = []
        for i in redo_ids:
            n = ov.get(i, {}).get("n", 0) + 1 if ov.get(i, {}).get("sig") == sig(by_id[i]) else 1
            tagged.append(dict(by_id[i], _tag=f"r{n}"))
        print(f"  redo {len(tagged)} line(s) with context: {', '.join(redo_ids)}", flush=True)
        for i, (sg, inf, rq) in repair(tagged).items():
            n = int(next(L["_tag"] for L in tagged if L["id"] == i)[1:])
            w = raw / f"override-{i}-r{n}.wav"
            sf.write(w, sg[0], sg[1], subtype="FLOAT")
            ov[i] = dict(sig=sig(by_id[i]), n=n, file=w.name, take=inf["take"])
        ov_path.write_text(json.dumps(ov, ensure_ascii=False, indent=1))
    for i, o in ov.items():
        if i in by_id and o.get("sig") == sig(by_id[i]) and (raw / o["file"]).exists():
            y, sr = sf.read(raw / o["file"], dtype="float32")
            segs[i] = (y, sr)
            qc["lines"][i].update(override=o["file"], take=o["take"])

    # ---- 3) clips at 48 kHz (+ tempo), timeline with v4 gaps, programme track
    out_lines, prog, t = [], [], lead
    for i, L in enumerate(lines):
        y, sr = segs[L["id"]]
        tmp = clips / f"{L['id']}.v4tmp.wav"
        sf.write(tmp, y, sr, subtype="FLOAT")
        out = clips / f"{L['id']}.wav"
        tp = tempo
        if i == 0 and a.hook_fit and L["scene"] == "hook":
            need = len(y) / sr / max(0.5, a.hook_fit - lead - 0.1)
            if need > tp:
                tp = min(1.25, need)
                qc["lines"][L["id"]]["hook_tempo"] = round(tp, 3)
        flt = ["-af", f"atempo={tp:.4f}"] if abs(tp - 1) > 1e-3 else []
        subprocess.run([str(FF), "-y", "-v", "error", "-i", str(tmp), *flt, "-ar", "48000", "-ac", "1", "-c:a",
                        "pcm_s16le", str(out)], check=True)
        tmp.unlink()
        z, sr2 = sf.read(out, dtype="float32")
        dur = len(z) / sr2
        h2 = scan(z, sr2)
        if h2:
            qc["lines"][L["id"]]["click_after"] = h2
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        g = float(L.get("gap", 0.3))
        if nxt is None:
            kind = "end"
        elif chapter(nxt) != chapter(L):
            kind, g = "chapter", min(a.scene_gap_max, max(g, a.scene_gap))
        elif para_of[nxt["id"]] != para_of[L["id"]]:
            kind, g = "para", max(g, a.para_gap)
        else:
            kind = "line"
            if a.gaps == "natural" and qc["lines"][L["id"]].get("natural_gap_after"):
                g = qc["lines"][L["id"]]["natural_gap_after"] - 0.17     # clips keep ~0.05 s head + 0.12 s tail
            g = min(a.gap_max, max(a.gap_min, g))
        out_lines.append(dict(id=L["id"], scene=L["scene"], clip=str(out.relative_to(ROOT)), text=L.get("_spoken", L["say"]),
                              disp=L["text"], ev=L.get("ev"), start=round(t, 3), end=round(t + dur, 3),
                              para=para_of[L["id"]] + 1))
        qc["lines"][L["id"]].update(gap=round(g, 3), gap_kind=kind, dur=round(dur, 3))
        prog.append((t, z))
        t += dur + g
    total = round(t, 3)
    mix = np.zeros(int(total * 48000) + 48000, np.float32)
    for st, z in prog:
        i0 = int(round(st * 48000)); mix[i0:i0 + len(z)] += z
    mix = mix[:int(total * 48000)]
    mix *= min(1.0, 0.89 / max(np.abs(mix).max(), 1e-6))
    sf.write(VO / "vo.wav", mix, 48000, subtype="PCM_16")
    tl = dict(tempo=tempo, lead=lead, duration=total, lines=out_lines,
              engine=dict(tool="tts_v4", **ckey, voice_file=str(Path(vpath).resolve().relative_to(ROOT)) if vpath else None),
              gaps=dict(mode=a.gaps, gap_min=a.gap_min, gap_max=a.gap_max, para_gap=a.para_gap, scene_gap=a.scene_gap,
                        scene_gap_max=a.scene_gap_max, same_chapter=sorted(same)))
    (VO / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1))
    (VO / "tts_v4_qc.json").write_text(json.dumps(qc, ensure_ascii=False, indent=1))

    speech = sum(L["end"] - L["start"] for L in out_lines)
    chars = sum(len(norm(L["disp"])) for L in out_lines)
    warn = []
    used = {v["take"] for v in qc["lines"].values()}
    for rq in qc["requests"]:
        if rq["cer"] > a.retry_cer and rq["take"] in used and \
                not any(qc["lines"][i].get("repaired_from") is not None for i in rq["lines"]):
            warn.append(f"{rq['take']}（{rq['lines'][0]}–{rq['lines'][-1]}）cer {rq['cer']:.3f}，听一下：{rq['asr'][:50]}…")
        if rq.get("junk", {}).get("before"):
            warn.append(f"{rq['take']} 正文前多念了「{rq['junk']['before']['text'][:30]}」，已切掉 {rq['junk']['before']['s']} s")
    for k, v in qc["lines"].items():
        if v.get("click_after"):
            warn.append(f"{k} 句首还有咔嗒 {v['click_after']}")
        exp = len(norm(next(L["say"] for L in lines if L["id"] == k))) / 5.5
        if v["dur"] > 2 * exp + 1.0:
            warn.append(f"{k} 片段 {v['dur']:.1f} s，按字数应约 {exp:.1f} s——可能多念了东西，听一下")
        if v["cut"] == "tight":
            warn.append(f"{k} 句首没有停顿可切（tight cut），听一下接缝")
        if v.get("clip_cer", 0) > a.clip_cer:
            warn.append(f"{k} 片段自检字错率 {v['clip_cer']:.2f}（重配后仍高），听一下")
        if v.get("clip_trim"):
            warn.append(f"{k} 片段里多念了「{(v['clip_trim'].get('before') or v['clip_trim'].get('after'))['text'][:20]}」，已切掉")
        if v.get("revoiced_from_cer") is not None:
            warn.append(f"{k} 片段自检字错率 {v['revoiced_from_cer']:.2f}，已带上下文重配")
        if v["matched"] < 0.75:
            warn.append(f"{k} 只对上 {v['matched']:.0%} 的字（补配后仍差），听一下")
        elif v.get("repaired_from") is not None:
            warn.append(f"{k} 整段里漏念 / 念错（对上 {v['repaired_from']:.0%}），已单独补配")
    print(f"timeline {total:.1f}s | speech {speech:.1f}s ({speech / total:.0%}) | {chars} chars | "
          f"{chars / speech:.2f} chars/s | tempo {tempo}")
    print("QC:", "OK" if not warn else "\n  " + "\n  ".join(warn))


if __name__ == "__main__":
    main()

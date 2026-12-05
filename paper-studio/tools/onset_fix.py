#!/usr/bin/env python3
"""量句子的真开口（首字）；--fix 时剪掉首字前的气声 / 咔嗒 / 底噪，让开场句准时开口。配音目录、wav、成片 mp4 都能量。

用法（项目根目录；要 numpy + soundfile，用 .tools/sound/bin/python）：
  .tools/sound/bin/python -I paper-studio/tools/onset_fix.py paper-studio/papers/<id>               # 开场句（scene hook）
  .tools/sound/bin/python -I paper-studio/tools/onset_fix.py paper-studio/papers/<id> --line all    # 每句都列
  .tools/sound/bin/python -I paper-studio/tools/onset_fix.py paper-studio/papers/<id> --fix [--cut 0.70]
  .tools/sound/bin/python -I paper-studio/tools/onset_fix.py a.wav [b.wav ...] [--lead 0.15]         # 片段按 lead 处放
  .tools/sound/bin/python -I paper-studio/tools/onset_fix.py paper-studio/exports/<id>/<名>-论文讲解-v1.mp4  # 成片前 4 s
  选项：--vo vo  --line H01|ID,ID|all  --max 0.30  --keep 0.05  --json OUT
退出码：0 = 开口 ≤ --max（--fix 后已达标也算），1 = 晚于 --max，2 = 读不到输入。

「首字」怎么算（2026-11-01 7a 的复测法，批后收进工具）：10 ms 窗，电平相对片段最响窗。
  1. 有声段：> −35 dB 的窗，中间 < 80 ms 的静音并进来。
  2. 段里第一处「−20 dB 以上持续 30 ms、过零 < 4000 次/s」的窗是首字的韵母（过零高的是气声 / 擦音，跳过）；
     没有韵母的段，或短于 200 ms 且最响处连续不到 70 ms 的段（咔嗒、小噪点），记为首字前的杂音跳过。
     「三，」「二，」这种单字 + 停顿的开头最响处连续 ≥ 70 ms，算字，不会被当成杂音。
  3. 往前最多 120 ms 收回连着的声母（擦音、送气，> −32 dB），遇到更低的谷就停（谷前面是气声），这里就是开口。
  咔嗒用 click_scan.scan 认出来，只用来标注。开场句节目时间 = timeline start + 片段内开口，> 0.30 s 不过。
--fix（只用于论文 / vo 目录，默认只修开场句）：剪掉开口前 --keep（0.05 s）以外的部分，人声在片段里整体前移、尾部补静音、
  新起点 5 ms 淡入；clips/<ID>.wav、vo.wav 里这一句的那段同步改，align.json 这一句的 chars 同步前移，timeline 不变；
  原件留成 *.before-breath-shift.*（只在第一次改时备份）。--cut S 手动指定剪掉多少秒（检测被近满电平咔嗒骗了时用）。
成片模式：解码成片前 4 s 的混音量开口（配乐压在人声下 20–30 dB，所以只把 > −20 dB 算声音，擦音会算晚一点），
  咔嗒从开场句起点找；只当复查，有论文目录时以 vo 模式为准。

可 import 的函数（tts_v4.py 用；x 为 float32 单声道 ndarray，时间单位秒）：
  onset(x, sr, *, rel_db=-20.0, sustain_ms=30.0, zc_voiced=4000.0, sil_db=-35.0, gap_ms=80.0, min_seg_ms=200.0,
        back_ms=120.0, back_db=-32.0, syllable_ms=70.0, stretch=1.0, start=None) -> dict
      {'t': 开口, 'vowel': 首个韵母, 'lead': [(t0, t1, 'click' | 'breath' | 'blip'), ...] 开口前跳过的声音,
       'click': click_scan.scan 的结果或 None, 'ok': 找到了首字}；stretch 同 click_scan（atempo 前的原始输出传 1.2）；
      start：咔嗒从哪个 10 ms 窗起找（默认第一处有声音；成片传开场句起点）
  cut_lead(x, sr, cut, *, fade=0.005) -> ndarray      剪掉前 cut 秒、尾部补零（长度不变）、新起点 5 ms 淡入
  trim_lead(x, sr, *, keep=0.05, **onset_kw) -> (ndarray, cut)   给 TTS 用：剪到开口前 keep 秒，返回变短的片段和剪掉的秒数
例：from onset_fix import onset, trim_lead
    y, cut = trim_lead(x, sr)          # 句首气声 / 咔嗒 / 底噪一起去掉
"""
import argparse, json, os, sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
try:
    import numpy as np  # noqa: E402
    import soundfile as sf  # noqa: E402
except ImportError:                                  # system python3: re-run under the sound venv (CLI only)
    _SOUND = Path(__file__).resolve().parents[2] / ".tools/sound/bin/python"
    if __name__ == "__main__" and _SOUND.exists() and not os.environ.get("PS_SOUND_REEXEC"):
        os.environ["PS_SOUND_REEXEC"] = "1"
        os.execv(str(_SOUND), [str(_SOUND), "-I", str(Path(__file__).resolve()), *sys.argv[1:]])
    raise
from click_scan import WIN, FILM_EXT, frames, scan, load, vo_of, rel, backup, guess_timeline  # noqa: E402


# ---------------------------------------------------------------- core (importable)
def _segments(sound, gap):
    """runs of True, bridging False runs shorter than gap -> [(a, b)] window indices, b exclusive"""
    segs, i, n = [], 0, len(sound)
    while i < n:
        if not sound[i]:
            i += 1; continue
        a = i; b = i + 1; j = b
        while j < n:
            if sound[j]:
                b = j + 1; j += 1; continue
            k = j
            while k < n and not sound[k]:
                k += 1
            if k - j >= gap or k == n:
                break
            j = k
        segs.append((a, b)); i = max(b, j)
    return segs


def onset(x, sr, *, rel_db=-20.0, sustain_ms=30.0, zc_voiced=4000.0, sil_db=-35.0, gap_ms=80.0, min_seg_ms=200.0,
          back_ms=120.0, back_db=-32.0, syllable_ms=70.0, stretch=1.0, start=None):
    db, zc = frames(x, sr)
    if not len(db):
        return dict(t=0.0, vowel=0.0, lead=[], click=None, ok=False)
    r = db - db.max()
    hit = scan(x, sr, stretch=stretch, start=start)
    kc = int(round(hit["t1"] / WIN)) if hit else 0          # a click is followed by >= 80 ms of quiet: never speech
    W = lambda ms: max(1, int(round(ms * stretch / 1000 / WIN)))
    m, back, syl = W(sustain_ms), W(back_ms), W(syllable_ms)
    segs = _segments(r > sil_db, W(gap_ms))
    lead = []

    def kind(a, b):
        if hit and a * WIN < hit["t1"] and b * WIN > hit["t0"]:
            return "click"
        return "breath" if np.median(zc[a:b]) > 3000 else "blip"

    if hit:
        lead.append((hit["t0"], hit["t1"], "click"))
    for a, b in segs:
        if b <= kc:
            continue
        a = max(a, kc)
        ok = (r[a:b] > rel_db) & (zc[a:b] < zc_voiced)
        v = next((i for i in range(0, b - a - m + 1) if ok[i:i + m].all()), None)
        near = r[a:b] > r[a:b].max() - 6
        run = best = 0
        for f in near:
            run = run + 1 if f else 0
            best = max(best, run)
        if v is None or ((b - a) * WIN < min_seg_ms * stretch / 1000 and best < syl):
            lead.append((round(a * WIN, 2), round(b * WIN, 2), kind(a, b))); continue   # click / breath / blip
        v += a
        o = v
        while o - 1 >= a and v - (o - 1) <= back and r[o - 1] > back_db:      # the attached consonant, not a breath
            o -= 1
        if o - a >= 3:
            lead.append((round(a * WIN, 2), round(o * WIN, 2), kind(a, o)))
        return dict(t=round(o * WIN, 3), vowel=round(v * WIN, 3), lead=lead, click=hit, ok=True)
    loud = np.where(r > rel_db)[0]
    t = float(loud[0]) * WIN if loud.size else 0.0
    return dict(t=round(t, 3), vowel=round(t, 3), lead=lead, click=hit, ok=False)


def cut_lead(x, sr, cut, *, fade=0.005):
    x = np.asarray(x, np.float32)
    n = min(len(x), int(round(cut * sr)))
    y = np.concatenate([x[n:], np.zeros(n, np.float32)])
    f = min(len(y), max(1, int(fade * sr)))
    y[:f] *= np.linspace(0, 1, f, endpoint=False, dtype=np.float32)
    return y


def trim_lead(x, sr, *, keep=0.05, **kw):
    o = onset(x, sr, **kw)
    cut = max(0.0, o["t"] - keep)
    if cut <= 0:
        return np.asarray(x, np.float32), 0.0
    y = cut_lead(x, sr, cut)
    return y[:len(y) - int(round(cut * sr))], round(cut, 3)


# ---------------------------------------------------------------- CLI
def describe(o):
    names = dict(click="咔嗒", breath="气声", blip="小噪点")
    seen, parts = set(), []
    for a, b, k in o["lead"]:
        if (k, a) not in seen:
            seen.add((k, a)); parts.append(f"{names[k]} {a:.2f}–{b:.2f}")
    s = "、".join(parts)
    return (f"（首字前：{s} s）" if s else "") + ("" if o["ok"] else "（没认出首字，按 −20 dB 首窗）")


def fix_line(V, tl, L, nxt, cut):
    al_p = V / "align.json"
    clip = V / "clips" / f"{L['id']}.wav"
    for f in (clip, V / "vo.wav", al_p):
        backup(f, ".before-breath-shift")
    x, sr = sf.read(str(clip), dtype="float32")
    sf.write(str(clip), cut_lead(x, sr, cut), sr, subtype="PCM_16")
    v, sr2 = sf.read(str(V / "vo.wav"), dtype="float32")
    end = min(L["end"], nxt["start"] - 0.02) if nxt else L["end"]
    s0, s1 = int(L["start"] * sr2), int(end * sr2)
    v[s0:s1] = cut_lead(v[s0:s1], sr2, cut)
    sf.write(str(V / "vo.wav"), v, sr2, subtype="PCM_16")
    if al_p.exists():
        al = json.loads(al_p.read_text())
        for A in al["lines"]:
            if A["id"] == L["id"]:
                for c in A.get("chars", []):
                    c["t0"] = round(c["t0"] - cut, 3); c["t1"] = round(c["t1"] - cut, 3)
                A["note_breath_shift"] = f"onset_fix: 首字前 {cut:.2f} s 剪掉、人声在片段内前移、chars 同步、timeline 不变"
        tmp = al_p.with_suffix(".json.new")
        tmp.write_text(json.dumps(al, ensure_ascii=False, indent=1)); os.replace(tmp, al_p)


def main():
    ap = argparse.ArgumentParser(description="句子真开口测量 / 剪句首气声（说明见文件头）",
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__.split("\n\n")[1])
    ap.add_argument("target", nargs="+", help="论文目录 / vo 目录 / wav 文件（可多个）/ 成片 mp4")
    ap.add_argument("--vo", default="vo")
    ap.add_argument("--line", default="hook", help="hook（默认，开场句）/ 句子 id，逗号分隔 / all")
    ap.add_argument("--max", type=float, default=0.30, help="开口上限（节目时间，默认 0.30 s）")
    ap.add_argument("--lead", type=float, default=0.15, help="wav 模式：片段在节目里的起点（默认 0.15 s）")
    ap.add_argument("--fix", action="store_true", help="开口晚于 --max 的句子剪掉首字前的部分（只用于论文 / vo 目录）")
    ap.add_argument("--cut", type=float, default=None, help="手动指定剪掉的秒数（片段内时间；隐含 --fix）")
    ap.add_argument("--keep", type=float, default=0.05, help="剪的时候开口前留多少秒（默认 0.05）")
    ap.add_argument("--json", type=Path, default=None)
    a = ap.parse_args()
    t0 = Path(a.target[0])
    V = vo_of(t0, a.vo) if len(a.target) == 1 and t0.is_dir() else None
    rows, code = [], 0
    if V:
        tl = json.loads((V / "timeline.json").read_text())
        Ls = tl["lines"]
        if a.line == "hook":
            pick = [next((L for L in Ls if L.get("scene") == "hook"), Ls[0])]
        elif a.line == "all":
            pick = Ls
        else:
            want = set(a.line.split(","))
            pick = [L for L in Ls if L["id"] in want]
        hook_id = next((L["id"] for L in Ls if L.get("scene") == "hook"), Ls[0]["id"])
        print(f"onset_fix [vo] {rel(V)}")
        for L in pick:
            f = V / "clips" / f"{L['id']}.wav"
            if not f.exists():
                print(f"  FAIL {L['id']:5s} 找不到 {rel(f)}"); rows.append(dict(id=L["id"], bad=True, error="missing clip")); continue
            x, sr = load(f)
            o = onset(x, sr)
            prog = L["start"] + o["t"]
            judged = L["id"] == hook_id or a.line != "all"
            bad = judged and prog > a.max + 1e-9
            rows.append(dict(id=L["id"], clip=o["t"], prog=round(prog, 3), lead=o["lead"], judged=judged, bad=bad))
            if a.line == "all" and not judged and not o["lead"] and o["t"] <= 0.12:
                continue                                  # quiet list: only lines with something in front
            flag = ("FAIL" if bad else "PASS") if judged else "INFO"
            print(f"  {flag:4s} {L['id']:5s} 首字 片段内 {o['t']:.2f} s → 节目 {prog:.2f} s" + (f"（上限 {a.max:.2f}）" if judged else "") + describe(o))
            if (bad and a.fix) or (a.cut is not None):
                cut = a.cut if a.cut is not None else max(0.0, o["t"] - a.keep)
                i = Ls.index(L)
                fix_line(V, tl, L, Ls[i + 1] if i + 1 < len(Ls) else None, cut)
                y, sr = load(f)
                o2 = onset(y, sr)
                p2 = L["start"] + o2["t"]
                rows[-1].update(fixed_cut=round(cut, 3), prog_after=round(p2, 3), bad=p2 > a.max + 1e-9)
                print(f"       已剪 {cut:.2f} s（人声前移，clip + vo.wav + chars 同步，timeline 不变，原件 *.before-breath-shift.*）→ 开口 {p2:.2f} s")
        code = 1 if any(r["bad"] for r in rows) else 0
    elif len(a.target) == 1 and t0.suffix.lower() in FILM_EXT:
        x, sr = load(t0, 0, 4.0)
        tlp = guess_timeline(t0, a.vo)
        st = json.loads(tlp.read_text())["lines"][0]["start"] if tlp else 0.15
        # music bed sits 20–30 dB under the voice: count only > −20 dB as sound, find the click from the hook start
        o = onset(x, sr, sil_db=-20.0, back_db=-20.0, start=max(0, int(round((st - 0.05) / WIN))))
        bad = o["t"] > a.max + 1e-9
        rows.append(dict(id="film", prog=o["t"], lead=o["lead"], bad=bad))
        print(f"onset_fix [film] {rel(t0)}\n  {'FAIL' if bad else 'PASS'} 成片开口 {o['t']:.2f} s（上限 {a.max:.2f}；含配乐，只当复查）" + describe(o))
        code = 1 if bad else 0
        if a.fix or a.cut is not None:
            print("--fix 只用于论文 / vo 目录"); sys.exit(2)
    else:
        print(f"onset_fix [wav] {len(a.target)} 个文件（节目起点按 --lead {a.lead:.2f} s）")
        for f in map(Path, a.target):
            if not f.exists():
                print(f"找不到 {f}"); sys.exit(2)
            x, sr = load(f)
            o = onset(x, sr)
            prog = a.lead + o["t"]
            bad = prog > a.max + 1e-9
            rows.append(dict(id=f.name, clip=o["t"], prog=round(prog, 3), lead=o["lead"], bad=bad))
            print(f"  {'FAIL' if bad else 'PASS'} {f.name:28s} 首字 {o['t']:.2f} s → 节目 {prog:.2f} s" + describe(o))
        code = 1 if any(r["bad"] for r in rows) else 0
        if a.fix or a.cut is not None:
            print("--fix 只用于论文 / vo 目录"); sys.exit(2)
    if a.json:
        a.json.write_text(json.dumps(dict(target=a.target, rows=rows), ensure_ascii=False, indent=1))
    print("PASS 开口" if code == 0 else f"FAIL 开口晚于 {a.max:.2f} s" + ("" if a.fix else "（论文目录可 --fix）"))
    sys.exit(code)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, FileNotFoundError, json.JSONDecodeError) as e:
        print(f"onset_fix: {e}"); sys.exit(2)

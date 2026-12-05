"""tts_v4 的逐字对齐（faster-whisper，.tools/asr 环境）：整段 TTS 音频 + 原稿 -> 每个稿子字的时间、转写、字错率。

用法（重活，经 heavy.sh；tts_v4.py 会自己这样调用）：
  scripts/heavy.sh .tools/asr/bin/python -I paper-studio/tools/tts_v4_align.py JOB.json
  scripts/heavy.sh .tools/asr/bin/python -I paper-studio/tools/tts_v4_align.py --wav a.wav --text "原稿"   # 单条，打印
JOB.json = [{"wav": "/abs/a.wav", "text": "原稿（整段 say）", "out": "/abs/a.align.json"}, ...]；out 已存在就跳过。
out = {"asr": 转写, "cer": 字错率, "units": 稿子的比较单位（norm 后，每个汉字 / 英文字母 / 数字一个）,
       "t": [[t0, t1], ...] 每个单位在 wav 里的秒数（没对上的按邻居插值，"m" 里记 0）, "m": [1/0 是否对上], "dur": wav 秒数}
norm() 也给 tts_v4.py 用（它在别的环境里 import 本文件，不会加载 faster-whisper）。
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
_DROP = re.compile(r"[\s，。！？、；：“”‘’「」《》…—·,.!?;:'\"()（）\[\]【】<>\-–_/]")


_D = "零一二三四五六七八九"
_NUM = re.compile(r"(\d[\d,]*)(\.\d+)?(%?)")


def _int_cn(n):
    if n < 10:
        return _D[n]
    if n >= 100000000:
        return "".join(_D[int(c)] for c in str(n))
    if n >= 10000:
        hi, lo = divmod(n, 10000)
        return _int_cn(hi) + "万" + (("零" if lo < 1000 else "") + _int_cn(lo) if lo else "")
    out, zero = "", False
    for unit, v in ((1000, "千"), (100, "百"), (10, "十"), (1, "")):
        q, n = divmod(n, unit)
        if q:
            out += ("零" if zero else "") + _D[q] + v
            zero = False
        elif out:
            zero = True
    return out[1:] if out.startswith("一十") else out


def _num_cn(m):
    i, f, pct = m.group(1).replace(",", ""), m.group(2), m.group(3)
    s = _int_cn(int(i)) if len(i) <= 9 else "".join(_D[int(c)] for c in i)
    if f:
        s += "点" + "".join(_D[int(c)] for c in f[1:])
    return ("百分之" + s) if pct else s


_HAS_CJK = re.compile(r"[\u4e00-\u9fff]")


def norm(s, lang=None):
    """比较单位：中文时阿拉伯数字读成汉字，英文时保留数字与字母，去标点和空格、英文小写；每个字符一个单位"""
    is_en = (lang == "en") if lang else (not _HAS_CJK.search(s))
    if is_en:
        return _DROP.sub("", s).lower()
    s = re.sub(r"\$(\d[\d,]*(?:\.\d+)?)", r"\1美元", s)
    return _DROP.sub("", _NUM.sub(_num_cn, s)).lower()


def _load(path, sr=16000):
    import numpy as np
    pcm = subprocess.run([str(FF), "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32).copy()


def align(model, wav, text):
    import difflib
    import numpy as np
    audio = _load(wav)
    dur = len(audio) / 16000
    PAD0, PAD1 = 0.3, 0.6
    audio = np.concatenate([np.zeros(int(PAD0 * 16000), np.float32), audio, np.zeros(int(PAD1 * 16000), np.float32)])
    lang = "zh" if _HAS_CJK.search(text) else "en"
    ref = norm(text, lang)

    def run(prompt):
        segs, _ = model.transcribe(audio, language=lang, beam_size=5, word_timestamps=True, vad_filter=False,
                                   condition_on_previous_text=False, initial_prompt=prompt)
        out = []
        for s in segs:
            for w in s.words or []:
                cs = norm(w.word, lang)
                for i, c in enumerate(cs):
                    a = w.start + (w.end - w.start) * i / len(cs) - PAD0
                    b = w.start + (w.end - w.start) * (i + 1) / len(cs) - PAD0
                    out.append((c, a, b))
        hyp = "".join(c for c, _, _ in out)
        return out, hyp, difflib.SequenceMatcher(None, ref, hyp, autojunk=False)

    asr, hyp, sm = run(text[:200])
    if 1 - sm.ratio() > 0.12:                      # prompt can make whisper copy the script; retry without it
        a2, h2, s2 = run(None)
        if s2.ratio() > sm.ratio():
            asr, hyp, sm = a2, h2, s2
    blks = [b for b in sm.get_matching_blocks() if b.size]
    # drop tiny matches stranded > 1.5 s away from the rest (letters of a style prompt read aloud, tail hallucinations)
    while len(blks) > 1 and blks[0].size < 4 and asr[blks[1].b][1] - asr[blks[0].b + blks[0].size - 1][2] > 1.5:
        blks.pop(0)
    while len(blks) > 1 and blks[-1].size < 4 and asr[blks[-1].b][1] - asr[blks[-2].b + blks[-2].size - 1][2] > 1.5:
        blks.pop()
    times, m = [None] * len(ref), [0] * len(ref)
    for blk in blks:
        for k in range(blk.size):
            times[blk.a + k] = asr[blk.b + k][1:]
            m[blk.a + k] = 1
    known = [(i, t) for i, t in enumerate(times) if t]
    for i in range(len(ref)):
        if times[i] is None:
            prev = max([k for k in known if k[0] < i], default=(-1, (0.0, 0.0)), key=lambda x: x[0])
            nxt = min([k for k in known if k[0] > i], default=(len(ref), (dur, dur)), key=lambda x: x[0])
            f = (i - prev[0]) / (nxt[0] - prev[0])
            a = prev[1][1] + (nxt[1][0] - prev[1][1]) * f
            times[i] = (a, a + 0.1)
    def ed(r, h):
        d = list(range(len(h) + 1))
        for i in range(1, len(r) + 1):
            p, d[0] = d[0], i
            for j in range(1, len(h) + 1):
                p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (r[i - 1] != h[j - 1]))
        return d[len(h)] / max(1, len(r))
    # core = the transcript between the first and last matched character: text the model read BEFORE the script
    # (a style prompt read aloud) or after it (whisper's tail hallucinations) is cut by tts_v4, not counted as errors
    h0, h1 = (blks[0].b, blks[-1].b + blks[-1].size) if blks else (0, len(hyp))
    lead_t = asr[h0][1] if blks and h0 > 0 else None          # model said something before the script
    tail_t = asr[h1 - 1][2] if blks and h1 < len(hyp) else None
    return dict(asr=hyp, cer=round(ed(ref, hyp[h0:h1]), 4), cer_full=round(ed(ref, hyp), 4), units=ref,
                t=[[round(a, 3), round(b, 3)] for a, b in times], m=m, dur=round(dur, 3),
                junk_before=hyp[:h0], junk_after=hyp[h1:], lead_t=lead_t, tail_t=tail_t)


def main():
    from faster_whisper import WhisperModel
    if sys.argv[1] == "--wav":
        jobs = [dict(wav=sys.argv[2], text=sys.argv[4], out=None)]
    else:
        jobs = json.loads(Path(sys.argv[1]).read_text())
    todo = [j for j in jobs if not (j.get("out") and Path(j["out"]).exists())]
    if not todo:
        print("align: nothing to do", flush=True)
        return
    model = WhisperModel("mobiuslabsgmbh/faster-whisper-large-v3-turbo", device="cpu", compute_type="int8",
                         cpu_threads=4, download_root=str(ROOT / ".tools/models"))
    for j in todo:
        r = align(model, j["wav"], j["text"])
        if j.get("out"):
            Path(j["out"]).write_text(json.dumps(r, ensure_ascii=False))
        print(f"align {Path(j['wav']).name} cer {r['cer']:.3f} | {r['asr']}", flush=True)


if __name__ == "__main__":
    main()

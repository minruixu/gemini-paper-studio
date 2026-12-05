"""Lint a paper-video narration script (script.json) before voicing. Text only, stdlib only, ~0.1 s.

Usage (project root; system python3 or .tools/sound/bin/python both work):
  python3 paper-studio/tools/lint_script.py paper-studio/papers/<id>                 # reads <id>/script.json
  python3 paper-studio/tools/lint_script.py paper-studio/papers/<id>/script-v3.json  # any script file
  options: --paper FILE (paper text for quote checks; default <dir>/paper.txt, else kit/words/*.json)
           --lead 0.15 (first-line silence used for the opening estimate)   --quiet (only ERROR / WARN lines)

ERROR (exit 1) — must fix before voicing:
  missing field (id / scene / text / say / ev / gap), duplicate or non-\\w id, empty text / say / ev;
  say has Arabic digits (write 二十八 / 一点九二; names like FA4, v2 and "Figure 2", "Table 1" are fine),
  maths symbols or Greek letters (write tau, sigma, x 零), lower+UPPER acronyms (vLLM -> V L L M);
  gap > 0.45 s (the last line is the tail pad and exempt);
  the first line is not the opening (scene "hook"); opening too long (no comma <= 12 chars, one comma <= 10, never 2),
  is a question, talks to "你", uses an intensifier the paper does not use (首次 / 颠覆 / 彻底 …),
  or its ev has no English quote, or the quote is not in the paper text.
WARN — look at it: ev without a page / section / figure; a quote not found in the paper; a scene that comes back after
  another one (chapters come from scenes); missing title / abs / res scenes; abstract sentence numbers skipped
  (ev "Abstract s5"); figures and main-text tables never named in any text / ev (the gallery shows all of them).
Top level: tempo (1.2) and lead (0.15) are read by tts_lines when no flags are given — missing is an ERROR for a file
  named script.json (new naming), a WARN for older names like script-v3.json; lead > 0.2 s is an ERROR.
INFO — CamelCase names and long acronyms to listen to once (TTS may misread), and a duration estimate
  (fitted on DuoDiscover vo3: 6.5 chars/s at tempo 1.2, +0.37 s per comma, +0.30 s per line).
"""
import argparse, json, re, sys, unicodedata
from pathlib import Path

CJK = re.compile(r"[㐀-䶿一-鿿]")
NUMZH = set("零〇一二三四五六七八九十百千万亿两")
COMMA = re.compile(r"[，,、；;：:]")
TOKEN = re.compile(r"[A-Za-z][A-Za-z'\-]*|\d+(?:\.\d+)?|[㐀-䶿一-鿿]")
LABEL = re.compile(r"(?:Figures?|Figs?\.?|Tables?|Tabs?\.?|Eqs?\.?|Equations?|Algorithms?|Alg\.|Appendix|App\.|Sections?|Sec\.|"
                   r"Theorems?|Lemmas?|Definitions?|Props?\.?|Propositions?|Corollary|Steps?|Stages?|Phases?)\s*$", re.I)
SYMBOLS = set("×÷%‰≥≤≈≠±=+/\\<>^_~|§#@&*→←↑↓↔⇒⇐∑∏√∞∈∉∀∃∂∇′″°·•")
BRACKETS = set("()（）[]【】{}")
BANNED = ["首次", "第一次", "第一个", "唯一", "革命性", "颠覆", "史上", "彻底", "全面", "碾压", "惊人", "超越人类", "里程碑", "最重要", "完美"]
FIRSTY = {"首次", "第一次", "第一个"}            # allowed only when the quoted sentence says "first" (keep its qualifiers)
REFWORD = re.compile(r"p\.?\s*\d|§|Fig|Table|Tab\.|Appendix|App\.|Abstract|Eq|Section|Alg|Theorem|摘要|附录|第\s*\d+\s*页", re.I)
KNOWN_ACR = {"AI", "CPU", "GPU", "TPU", "LLM", "UC", "SOL", "API", "RL", "ML", "NLP", "CV", "IO", "SQL", "PDF", "MIT", "USA", "UK", "OK"}
# narration estimate (fit on DuoDiscover vo3, tempo 1.2, voice 书卷清欢; mean abs error ~6 % per line)
SEC_PER_CHAR, SEC_PER_COMMA, SEC_PER_LINE = 0.153, 0.37, 0.30


def weight(s):
    """spoken length in 'Chinese-character equivalents' (01-开场.md §3: CPU ≈ 2, Chinese numerals faster, English ≈ syllables)"""
    w = 0.0
    for tok in TOKEN.findall(s):
        if CJK.match(tok):
            w += 0.8 if tok in NUMZH else 1.0
        elif tok[0].isdigit():
            w += len(tok.replace(".", ""))
        elif tok.isupper():
            w += 1.25 if len(tok) == 1 else 2.0
        else:
            w += max(1, len(re.findall(r"[aeiouy]+", tok.lower())))
    return w


def commas(s):
    return len(COMMA.findall(s.strip().rstrip("。.!！?？…")))


def hook_rules(text, say, ev, lead=0.15, paper_norm=None):
    """the opening line rules shared with check_open.py -> list of (level, message)"""
    out = []
    spoken = say or text
    w, c = weight(spoken), commas(spoken)
    limit = 12 if c == 0 else 10
    est = lead + w / 6.3 + 0.3 * c + 0.1                  # 01-开场.md §3 estimate of the moment it is said
    if c >= 2:
        out.append(("ERROR", f"开场句有 {c} 个逗号：最多 1 个"))
    elif w > limit + 1e-6:
        out.append(("ERROR", f"开场句约 {w:g} 字（{'无' if c == 0 else '带一个'}逗号上限 {limit}）：删字，不要单独提速"))
    if re.search(r"[?？]|吗[。.！!]?$", text):
        out.append(("ERROR", "开场句是陈述句，不能是问题"))
    if "你" in text:
        out.append(("ERROR", "开场句不对观众说「你」"))
    q = quote_of(ev)
    for b in BANNED:
        if b in text:
            if b in FIRSTY and q and re.search(r"\bfirst\b", q, re.I):
                out.append(("WARN", f"「{b}」：原文写了 first，画面上要带原文的限定（据作者所知 / 场景 / 日期）"))
            else:
                out.append(("ERROR", f"开场句用了原文没有的程度词「{b}」"))
    if re.search(r"(?:\b[A-Z]\s){2,}[A-Z]\b", spoken):
        out.append(("WARN", "开场句里有拆开读的缩写（约 1.25 字 / 个字母）：开场不用"))
    if not q:
        out.append(("ERROR", "开场句的 ev 要带作者原句（英文引号里的整句，或 ev.quote）"))
    elif paper_norm is not None and norm(q) not in paper_norm:
        out.append(("ERROR", f"开场句的原句在论文正文里找不到：{q[:70]}"))
    return out, dict(chars=w, commas=c, limit=limit, est_end=round(est, 2))


def quote_of(ev):
    """the English quote carried by ev (object .quote, or the longest “…” / "…" span of >= 3 words)"""
    if isinstance(ev, dict):
        return ev.get("quote") or ""
    qs = re.findall(r"[“\"]([^”\"]{12,})[”\"]", ev or "")
    qs = [q for q in qs if len(re.findall(r"[A-Za-z]+", q)) >= 3]
    return max(qs, key=len) if qs else ""


def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    return re.sub(r"[^a-z0-9]+", "", s)


def paper_text(d, opt):
    """normalised paper text: --paper, <dir>/paper.txt, or the words of kit/words/p*.json joined in reading order"""
    if opt:
        return norm(Path(opt).read_text(errors="ignore")), Path(opt).name
    if (d / "paper.txt").exists():
        return norm((d / "paper.txt").read_text(errors="ignore")), "paper.txt"
    ws = sorted((d / "kit" / "words").glob("p*.json"), key=lambda p: int(re.sub(r"\D", "", p.stem) or 0))
    if ws:
        parts = []
        for p in ws:
            words = json.loads(p.read_text())
            words.sort(key=lambda w: (w[5], w[6], w[7]))
            parts.append(" ".join(w[4] for w in words))
        return norm(" ".join(parts)), "kit/words"
    return None, None


def references_page(d):
    """first page whose own line is just "References" (paper.txt, else kit/words); None if not found"""
    pat = re.compile(r"^\s*(?:\d+\.?\s*)?(References|REFERENCES|Bibliography|BIBLIOGRAPHY)\s*$")
    if (d / "paper.txt").exists():
        for blk in (d / "paper.txt").read_text(errors="ignore").split("=== PDF PAGE ")[1:]:
            n, body = blk.split(" ===", 1)
            if any(pat.match(x) for x in body.splitlines()):
                return int(n)
    for p in sorted((d / "kit" / "words").glob("p*.json"), key=lambda p: int(re.sub(r"\D", "", p.stem) or 0)):
        groups = {}
        for w in json.loads(p.read_text()):
            groups.setdefault((w[5], w[6]), []).append(w[4])
        if any(pat.match(" ".join(g)) for g in groups.values()):
            return int(re.sub(r"\D", "", p.stem))
    return None


def say_problems(say):
    out = []
    for m in re.finditer(r"\d+(?:\.\d+)?", say):
        a, b = m.start(), m.end()
        if (a > 0 and say[a - 1].isalpha() and say[a - 1].isascii()) or (b < len(say) and say[b].isalpha() and say[b].isascii()):
            continue                                       # part of a name: FA4, v2, H100, DPC4
        head = say[max(0, a - 40):a]
        clause = re.split(r"[。；;！!？?：:]", head)[-1]     # same clause only
        lab = re.search(r"(?:Figures?|Figs?\.?|Tables?|Tabs?\.?|Eqs?\.?|Equations?|Algorithms?|Alg\.|Appendix|App\.|Sections?|Sec\.|"
                        r"Theorems?|Lemmas?|Definitions?|Props?\.?|Propositions?|Corollary|Steps?|Stages?|Phases?)"
                        r"(?:\s*[A-Z]?\d+(?:\.\d+)*\s*(?:[,，、]|和|与|及|and|to|–|-|~)\s*)*\s*[A-Z]?$", clause, re.I)
        if lab:
            continue                                       # "Figure 2", "Table 1", "Figure 6 和 7", "Appendix C"
        out.append(("ERROR", f"say 里有阿拉伯数字「{m.group()}」：写成汉字读法"))
    bad = sorted({ch for ch in say if ch in SYMBOLS or "Ͱ" <= ch <= "Ͽ" or "ᴀ" <= ch <= "᷿"
                  or "⁰" <= ch <= "₟" or 0x1D400 <= ord(ch) <= 0x1D7FF or unicodedata.category(ch) == "Mn"})
    if bad:
        out.append(("ERROR", f"say 里有符号 {' '.join(bad)}：写成读法（tau、sigma、x 零、乘以、百分之）"))
    if re.search(r"[–—]{1}(?!—)", say.replace("——", "")):
        out.append(("ERROR", "say 里有 – / — 连接号：范围写成「二十二到五十三」"))
    br = sorted({ch for ch in say if ch in BRACKETS})
    if br:
        out.append(("WARN", f"say 里有括号 {' '.join(br)}：括号会被跳读或读错，改成逗号"))
    for tok in re.findall(r"[A-Za-z][A-Za-z0-9\-']*", say):
        if re.search(r"[a-z][A-Z]{2,}", tok):
            out.append(("ERROR", f"say 里的缩写「{tok}」要拆开写（vLLM → V L L M）"))
    return out


def figure_mentions(lines):
    found = {"Figure": set(), "Table": set()}
    for L in lines:
        s = f"{L.get('text', '')} {json.dumps(L.get('ev', ''), ensure_ascii=False)}"
        for m in re.finditer(r"(Figures?|Figs?\.?|Tables?|Tabs?\.?)\s*((?:\d+\s*(?:[,，、]|和|and|–|-|~|\s)\s*)*\d+)", s):
            kind = "Figure" if m.group(1).lower().startswith("fig") else "Table"
            for a, b in re.findall(r"(\d+)\s*(?:[–\-~]\s*(\d+))?", m.group(2)):
                lo, hi = int(a), int(b or a)
                found[kind].update(range(lo, hi + 1) if hi - lo < 30 else [lo, hi])
    return found


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("path", type=Path)
    ap.add_argument("--paper", default=None)
    ap.add_argument("--lead", type=float, default=0.15)
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    p = a.path if a.path.suffix == ".json" else a.path / "script.json"
    d = p.parent
    try:
        script = json.loads(p.read_text())
    except Exception as e:                               # noqa: BLE001
        print(f"ERROR cannot read {p}: {e}"); sys.exit(1)
    lines = script.get("lines") or []
    msgs = []                                           # (level, id, message)
    add = lambda lv, lid, m: msgs.append((lv, lid, m))
    if not lines:
        add("ERROR", "-", "script.json 没有 lines"); lines = []
    if "paper" not in script:
        add("WARN", "-", "顶层缺 paper（论文全名和 arXiv 号）")
    # tts_lines reads the top-level tempo / lead when no --tempo / --lead is given: required for the new file names
    lv_tl = "ERROR" if p.name == "script.json" else "WARN"
    v4 = script.get("style") == "lecture-v4"   # v4 (2026-11-28): paragraph TTS via tts_v4.py, no global speed-up
    for k, want in (("tempo", 1.0 if v4 else 1.2), ("lead", 0.15)):
        v = script.get(k)
        if v is None:
            add(lv_tl, "-", f"顶层缺 {k}（写 {want}；tts_lines 没传开关时读它，缺了会用默认值）")
        elif not isinstance(v, (int, float)):
            add("ERROR", "-", f"顶层 {k} 要是数字（现在 {v!r}）")
        elif k == "tempo" and abs(v - want) > 1e-6:
            add("WARN", "-", f"tempo {v}：{'v4 讲课稿写 1.0（配音工具不整体变速）' if v4 else '用户定的是 1.2 倍'}")
        elif k == "lead" and v > 0.2 + 1e-9:
            add("ERROR", "-", f"lead {v} 秒：开场句要在 0.2 秒内开口（写 0.15）")
    pn, psrc = paper_text(d, a.paper)

    seen, scenes_done, cur = {}, set(), None
    for i, L in enumerate(lines):
        lid = L.get("id", f"#{i + 1}")
        for k in ("id", "scene", "text", "say", "ev", "gap"):
            if k not in L:
                add("ERROR", lid, f"缺字段 {k}（id、scene 也必填：tts_lines 要用 scene）")
        if "id" in L:
            if not re.fullmatch(r"\w+", str(L["id"])):
                add("ERROR", lid, "id 只能是字母数字下划线（口播锚点 at('ID', …) 靠它）")
            if L["id"] in seen:
                add("ERROR", lid, f"id 重复（第 {seen[L['id']] + 1} 句也是）")
            seen.setdefault(L["id"], i)
        for k in ("text", "say", "scene"):
            if k in L and not str(L[k]).strip():
                add("ERROR", lid, f"{k} 是空的")
        ev = L.get("ev")
        if "ev" in L:
            if isinstance(ev, dict):
                if not (ev.get("p") or ev.get("sec") or ev.get("quote")):
                    add("ERROR", lid, "ev 对象至少要有 p / sec / quote")
            elif not str(ev or "").strip():
                add("ERROR", lid, "ev 是空的：写页码、章节、图表")
            elif not REFWORD.search(str(ev)):
                add("WARN", lid, "ev 没有页码 / 章节 / 图表号，核对不了")
            q = quote_of(ev)
            if q and pn is not None and norm(q) not in pn and i > 0:
                add("WARN", lid, f"ev 引的原句在 {psrc} 里找不到：{q[:60]}")
        if "gap" in L:
            g = L["gap"]
            if not isinstance(g, (int, float)) or g < 0:
                add("ERROR", lid, f"gap 要是 ≥0 的秒数（现在 {g!r}）")
            elif g > 0.45 + 1e-9 and i < len(lines) - 1:
                add("ERROR", lid, f"gap {g} > 0.45 秒（用户：句间停顿不超过 0.45 秒）")
        if L.get("say"):
            for lv, m in say_problems(L["say"]):
                add(lv, lid, m)
        if L.get("read") and pn is not None and norm(L["read"]) not in pn:
            add("WARN", lid, f"read 短语在 {psrc} 里找不到：{L['read'][:60]}")
        sc = L.get("scene")
        if sc != cur:
            if sc in scenes_done:
                add("WARN", lid, f"scene「{sc}」在别的 scene 之后又出现：章节、统计都按 scene 分段，应连续")
            if cur is not None:
                scenes_done.add(cur)
            cur = sc

    # opening line
    hook = None
    if lines:
        L0 = lines[0]
        if L0.get("scene") != "hook":
            add("ERROR", L0.get("id", "#1"), "第一句必须是开场结论句（scene = hook）")
        else:
            hook = L0
            res, info = hook_rules(L0.get("text", ""), L0.get("say", ""), L0.get("ev"), a.lead, pn)
            for lv, m in res:
                add(lv, L0.get("id", "#1"), m)
            if pn is None:
                add("WARN", L0.get("id", "#1"), "没有 paper.txt / kit/words：开场原句没法对原文核对")
    scenes = [L.get("scene") for L in lines]
    for s, what in (("title", "署名（论文名、机构）"), ("abs", "摘要"), ("res", "结果")):
        if lines and s not in scenes:
            add("WARN", "-", f"没有 scene「{s}」（{what}）")
    if "title" in scenes and scenes.index("title") > 3:
        add("WARN", "-", "署名句在第 4 句以后：开场之后约 5 秒内交代论文名和机构")

    # abstract coverage by sentence number in ev ("Abstract s5–6")
    cov = set()
    for L in lines:
        e = json.dumps(L.get("ev", ""), ensure_ascii=False)
        if L.get("scene") == "abs" or "Abstract" in e or "摘要" in e:
            for x, y in re.findall(r"\bs(\d+)(?:\s*[–\-~]\s*(\d+))?", e):
                cov.update(range(int(x), int(y or x) + 1))
    if cov:
        miss = [n for n in range(1, max(cov) + 1) if n not in cov]
        if miss:
            add("WARN", "-", f"摘要第 {', '.join(map(str, miss))} 句没有对应的口播（ev 里的 sN）：摘要要逐句讲完")

    # figures / main-text tables never named (gallery shows every Figure and every main-text Table)
    man = d / "kit" / "manifest.json"
    if man.exists():
        try:
            items = json.loads(man.read_text()).get("items", [])
            refs_page = references_page(d)
            want = {"Figure": {it["num"] for it in items if it["kind"] == "Figure"},
                    "Table": {it["num"] for it in items if it["kind"] == "Table" and (refs_page is None or it["page"] < refs_page)}}
            got = figure_mentions(lines)
            for k in ("Figure", "Table"):
                miss = sorted(want[k] - got[k])
                if miss:
                    note = "" if k == "Figure" or refs_page else "（没找到参考文献页，附录表也算进来了）"
                    add("WARN", "-", f"{k} {', '.join(map(str, miss))} 在 text / ev 里一次都没出现：结果画廊要放全部 Figure 和主文 Table{note}")
        except Exception as e:                           # noqa: BLE001
            add("WARN", "-", f"读 kit/manifest.json 失败：{e}")

    # v4 lecture length (2026-11-28 lead decision: 6–8 min; lecture pace ≈ 4.7 units/s, an English word ≈ 1.5 units)
    if script.get("style") == "lecture-v4" and lines:
        units = sum(len(re.findall(r"[\u4e00-\u9fff]", L.get("say", ""))) + 1.5 * len(re.findall(r"[A-Za-z]+", L.get("say", "")))
                    for L in lines)
        est4 = units / 4.7 + sum(float(L.get("gap", 0.3) or 0) for L in lines)
        if est4 > 8.5 * 60:
            add("WARN", "-", f"v4 讲课稿估算 {est4 / 60:.1f} 分钟（讲课语速 4.7 字/秒），超过 8 分钟目标：按讲课文案卡 §0 删重复解释和次要结果，不删论断")
        else:
            add("INFO", "-", f"v4 讲课稿估算 {est4 / 60:.1f} 分钟（讲课语速 4.7 字/秒）")

    # names to listen to once
    camel = sorted({t for L in lines for t in re.findall(r"\b[A-Za-z]*[a-z][A-Z][A-Za-z]*\b|\b[A-Z][a-z]+[A-Z][A-Za-z]*\b", L.get("say", ""))})
    longacr = sorted({t for L in lines for t in re.findall(r"\b[A-Z]{4,}\b", L.get("say", "")) if t not in KNOWN_ACR})

    # report
    order = {"ERROR": 0, "WARN": 1, "INFO": 2}
    for lv, lid, m in sorted(msgs, key=lambda x: order[x[0]]):
        print(f"{lv:5s} {lid:5s} {m}")
    if not a.quiet:
        if camel:
            print(f"INFO  -     抽听这些专名的读法（不对就在 say 里拆开，如 Duo Discover）：{', '.join(camel)}")
        if longacr:
            print(f"INFO  -     长缩写，确认 TTS 怎么念：{', '.join(longacr)}")
        dur, per = 0.0, {}
        for i, L in enumerate(lines):
            s = L.get("say", "")
            x = SEC_PER_CHAR * weight(s) + SEC_PER_COMMA * commas(s) + SEC_PER_LINE
            per[L.get("scene")] = per.get(L.get("scene"), 0) + x + (L.get("gap", 0.3) if i < len(lines) - 1 else 0)
            dur += x + (L.get("gap", 0.3) if isinstance(L.get("gap"), (int, float)) else 0.3)
        if lines:
            secs = " · ".join(f"{k} {v:.0f}s" for k, v in per.items())
            print(f"INFO  -     估算口播 {int(dur // 60)}:{dur % 60:04.1f}（1.2 倍，误差约 ±5%）｜{secs}")
        if hook:
            _, info = hook_rules(hook.get("text", ""), hook.get("say", ""), hook.get("ev"), a.lead, None)
            print(f"INFO  {hook.get('id', '#1'):5s} 开场句约 {info['chars']:g} 字、{info['commas']} 个逗号（上限 {info['limit']}），"
                  f"估计 {info['est_end']} 秒说完（lead {a.lead}）")
    ne = sum(1 for m in msgs if m[0] == "ERROR"); nw = sum(1 for m in msgs if m[0] == "WARN")
    print(f"lint_script {p.name}: {len(lines)} lines, {ne} ERROR, {nw} WARN" + (f" (quotes checked against {psrc})" if psrc else " (no paper text)"))
    sys.exit(1 if ne else 0)


if __name__ == "__main__":
    main()

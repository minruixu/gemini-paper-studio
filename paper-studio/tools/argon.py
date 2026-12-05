#!/usr/bin/env python3
"""Gemini 4 Argon (agy CLI) for paper-video copy: polish / review / titles / ask, plus a mechanical check. stdlib only.

Usage (project root <repo-root>):
  python3 paper-studio/tools/argon.py polish <论文目录> [--script script.json] [--lines A01-A07,O01] [--out script.argon.json]
  python3 paper-studio/tools/argon.py review <论文目录> [--script …] [--lines …] [--out review.md]
  python3 paper-studio/tools/argon.py titles <论文目录> [--script …] [--out titles.md] [--recheck titles.json]
  python3 paper-studio/tools/argon.py ask "<问题>" [--files a.md b.json] [--continue <conversation id | run dir>] [--out answer.md]
  python3 paper-studio/tools/argon.py check <原稿.json> <新稿.json> [--paper paper.txt] [--report diff.md]
  python3 paper-studio/tools/argon.py fields <稿.json>      # v4 字段：para 相邻同 scene、段长 55–120 字、问答同段；emph
  python3 paper-studio/tools/argon.py compare <稿1.json[:A01-A07]> <稿2.json> … --paper <paper.txt> [--out cmp.md]  # 盲评 2–5 版
  common: --model gemini-4-argon-high  --timeout 900 (s)  --dry (write the prompt, do not call agy)  --paper FILE

polish  rewrites text / say into lecture style per paper-studio/讲课文案卡.md (whole card + the paper pages the lines cite
        go into the prompt), then checks every line mechanically: id / scene / ev / gap / para unchanged, the set of numbers
        in text and in say unchanged (Chinese numerals converted), English terms / model / code names neither lost nor
        changed nor added, banned AI-speak and intensifiers, lint_script say rules, sentence length. A line that fails keeps
        its original wording and is marked red in the report (<out>.report.md). Then lint_script runs on the output.
review  agy reads the whole narration as a viewer who scrolls Bilibili's knowledge section and lists the lines that sound
        stiff, are hard to follow or make them swipe away (id + reason + suggested fix) -> <script>.review-<time>.md/.json.
titles  platform titles (Bilibili / Douyin), cover words (<= 10 chars), intros and hashtags; numbers and degree words are
        checked against the paper and the script -> <dir>/titles.argon.md/.json.
ask     free question; attached text files are pasted into the prompt; --continue follows up in the same agy conversation.
check   the polish check on two script files you already have (lines matched by id; added / dropped ids are listed).
fields  offline check of the v4 fields para / emph (no agy call; exit 1 on ERROR).
compare blind comparison of 2–5 versions of the same passage (random labels V–Z, revealed only in the report): agy ranks
        them as a viewer (lecture feel, clarity, stiffness) and as a fact-checker against the paper pages they cite.

Every agy call is archived in paper-studio/upgrade-v4/copy/agy-runs/<time>-<cmd>-<tag>/ (prompt.txt, response.json,
answer.md, meta.json; agy runs in the empty ws/ there so it cannot touch project files). Env: ARGON_RUNS, ARGON_AGY.
Privacy: the prompt is refused if it holds an e-mail address, the home path or the login name; authors' e-mails in the
paper text are blanked before sending. Send only paper content and our copy.
"""
import argparse, copy, datetime, difflib, json, os, re, subprocess, sys, time
from decimal import Decimal, InvalidOperation
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parents[1]
sys.path.insert(0, str(TOOLS))
from lint_script import weight, say_problems  # noqa: E402

AGY = os.environ.get("ARGON_AGY", str(Path.home() / ".local/bin/agy"))
RUNS = Path(os.environ.get("ARGON_RUNS", ROOT / "paper-studio/upgrade-v4/copy/agy-runs"))
CARD = ROOT / "paper-studio/讲课文案卡.md"
MODEL = os.environ.get("ARGON_MODEL", "gemini-4-neon-high")

AI_SPEAK = ["综上所述", "总而言之", "总的来说", "值得注意的是", "值得一提的是", "需要指出的是", "不仅如此", "与此同时", "在此基础上",
            "显而易见", "毋庸置疑", "众所周知", "让我们", "一探究竟", "赋能", "助力", "扮演着", "至关重要", "重磅", "炸裂", "硬核",
            "干货满满", "新纪元", "新范式", "不得不说", "可以说是", "无疑", "极大地", "显著地", "高达", "足足", "仅仅", "暴降",
            "狂降", "砍掉", "神器", "王炸", "天花板", "封神", "杀疯", "遥遥领先", "吊打", "秒杀", "完爆", "降维打击",
            # agy round 3: ad-speak an LLM adds while polishing (= our own evaluation)
            "巧妙", "精妙", "绝妙", "巧思", "堪称", "可谓", "无疑是", "起飞", "一举", "迎刃而解", "完美化解", "史诗级", "令人惊叹",
            "令人瞩目", "惊艳", "亮眼", "四两拨千斤", "事半功倍", "化繁为简", "秘密武器", "杀手锏", "王牌", "痛点", "抓手", "闭环",
            "护城河", "毫不夸张", "大显身手", "大放异彩", "脱颖而出", "另辟蹊径", "独辟蹊径", "脑洞大开", "海量", "天文数字",
            "立竿见影", "肉眼可见", "脱胎换骨", "鱼和熊掌", "一针见血", "直击要害", "答卷", "打破了", "严苛", "分工明确"]
INTENSIFIERS = ["首次", "第一次", "第一个", "唯一", "革命性", "颠覆", "史上", "彻底", "全面", "碾压", "惊人", "超越人类", "里程碑",
                "最重要", "完美", "最强", "震撼", "突破性", "前所未有", "终结"]
LIMIT_SAY, LIMIT_CLAUSE = 30, 15                              # 讲课文案卡 §2 (lint weight units)


# ---------------------------------------------------------------- numbers
ZD = {"零": 0, "〇": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
ZU = {"十": 10, "百": 100, "千": 1000}
ZB = {"万": 10 ** 4, "亿": 10 ** 8}
ZRUN = "[零〇一二两三四五六七八九十百千万亿]+(?:点[零〇一二三四五六七八九]+)?"
ZNUM = re.compile(rf"(第)?(§)?({ZRUN})(?:分之({ZRUN}))?")
ANUM = re.compile(r"\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?")


def zh_int(s):
    if not s:
        return 0
    if not any(c in ZU or c in ZB for c in s):                 # 二零二六 -> 2026 (digit by digit)
        return int("".join(str(ZD[c]) for c in s))
    total, sect, digit = 0, 0, None
    for c in s:
        if c in ZD:
            digit = ZD[c]
        elif c in ZU:
            sect += (1 if digit is None else digit) * ZU[c]; digit = None
        elif c in ZB:
            sect += digit or 0; total += (sect or 1) * ZB[c]; sect, digit = 0, None
    return total + sect + (digit or 0)


def zh_val(run):
    ip, _, dp = run.partition("点")
    v = str(zh_int(ip))
    if dp:
        v += "." + "".join(str(ZD[c]) for c in dp)
    return canon(v)


def canon(v):
    try:
        d = Decimal(str(v).replace(",", ""))
    except InvalidOperation:
        return str(v)
    s = format(d.normalize(), "f")
    return s.rstrip("0").rstrip(".") if "." in s else s


def numbers(s):
    """set of number values in a string: Arabic and Chinese numerals (百分之X -> X, X分之Y -> Y/X, 二零二六 -> 2026).
    A bare 一 (一样 / 一次 / 一点 …) and ordinals (第一、第二) are ignored."""
    out = set()
    for m in ANUM.finditer(s):
        out.add(canon(m.group()))
    t = s.replace("百分之", "§").replace("千分之", "§")
    for m in ZNUM.finditer(t):
        ordinal, _pct, a, b = m.groups()
        if ordinal:
            continue
        if b:                                                 # 三分之一 -> 1/3
            out.add(f"{zh_val(b)}/{zh_val(a)}"); continue
        if a in ("一",) or a.endswith("点"):
            continue
        out.add(zh_val(a))
    return out


# ---------------------------------------------------------------- English terms
ETOK = re.compile(r"[A-Za-z][A-Za-z0-9]*(?:[-.'][A-Za-z0-9]+)*")


def eng(s):
    return {t.casefold() for t in ETOK.findall(s)}


def cjk_only(s):
    return "".join(c for c in s if "一" <= c <= "鿿" and c not in "零〇一二两三四五六七八九十百千万亿点")


# ---------------------------------------------------------------- files
def load_script(d, script):
    p = Path(script) if script else d / "script.json"
    if not p.is_absolute() and not p.exists():
        p = d / script
    return p, json.loads(p.read_text())


def resolve_dir(path):
    path = Path(path)
    if path.suffix == ".json":
        return path.parent, path.name
    return path, None


def paper_pages(d, paper=None):
    """{page number: text} from paper.txt (=== PDF PAGE N ===) or kit/words; authors' e-mails blanked"""
    src = Path(paper) if paper else d / "paper.txt"
    pages = {}
    if src.exists():
        txt = src.read_text(errors="ignore").replace("\x00", "")
        parts = re.split(r"=== PDF PAGE (\d+) ===", txt)
        if len(parts) > 1:
            for i in range(1, len(parts), 2):
                pages[int(parts[i])] = parts[i + 1]
        else:
            pages[1] = txt
    else:
        for p in sorted((d / "kit" / "words").glob("p*.json"), key=lambda p: int(re.sub(r"\D", "", p.stem) or 0)):
            words = json.loads(p.read_text())
            words.sort(key=lambda w: (w[5], w[6], w[7]))
            pages[int(re.sub(r"\D", "", p.stem))] = " ".join(w[4] for w in words)
    return {k: re.sub(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", "[email]", v) for k, v in pages.items()}


def pages_cited(lines):
    got = set()
    for L in lines:
        e = json.dumps(L.get("ev", ""), ensure_ascii=False)
        got.update(int(x) for x in re.findall(r"\bp\.?\s*(\d+)", e))
        if isinstance(L.get("ev"), dict) and L["ev"].get("p"):
            got.add(int(L["ev"]["p"]))
        if "Abstract" in e or "摘要" in e:
            got.add(1)
    return sorted(got) or [1]


def paper_context(pages, want, cap=60000):
    want = [p for p in want if p in pages]
    per = max(4000, cap // max(1, len(want)))
    out = []
    for p in want:
        t = pages[p].strip()
        out.append(f"=== 第 {p} 页 ===\n{t[:per]}" + ("\n…（本页截断）" if len(t) > per else ""))
    return "\n\n".join(out)


def select(lines, spec):
    if not spec:
        return [L["id"] for L in lines]
    ids = [L["id"] for L in lines]
    pick = []
    for part in [x.strip() for x in spec.split(",") if x.strip()]:
        a, _, b = part.partition("-")
        if a not in ids or (b and b not in ids):
            sys.exit(f"--lines: 找不到 {a if a not in ids else b}")
        i, j = ids.index(a), ids.index(b) if b else ids.index(a)
        pick += ids[min(i, j):max(i, j) + 1]
    return [i for i in ids if i in set(pick)]


# ---------------------------------------------------------------- agy
def privacy(prompt):
    bad = re.findall(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", prompt)
    home = str(Path.home())
    if home in prompt:
        bad.append(home)
    user = Path.home().name
    if len(user) >= 4 and re.search(re.escape(user), prompt, re.I):
        bad.append(user)
    return bad


def run_agy(prompt, cmd, tag, a, conversation=None):
    """call agy once, archive everything, return (response text, meta, run dir)"""
    bad = privacy(prompt)
    if bad:
        sys.exit(f"argon: 提示里有个人信息，拒绝发送：{sorted(set(bad))}")
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    safe = re.sub(r"[^\w.-]+", "_", tag)[:40]
    run = RUNS / f"{stamp}-{cmd}-{safe}"
    while run.exists():                                       # two calls in the same second never share a folder
        run = run.with_name(run.name + "+")
    ws = run / "ws"
    ws.mkdir(parents=True)
    (run / "prompt.txt").write_text(prompt)
    meta = dict(cmd=cmd, tag=tag, model=a.model, time=stamp, prompt_chars=len(prompt), conversation_in=conversation)
    if a.dry:
        (run / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
        print(f"argon: --dry，提示写在 {run / 'prompt.txt'}"); sys.exit(0)
    argv = [AGY, "--model", a.model, "--sandbox", "--print-timeout", f"{a.timeout}s", "--output-format", "json"]
    if conversation:
        argv += ["--conversation", conversation]
    argv += ["-p", prompt]
    print(f"argon: agy {cmd} 运行中（{len(prompt)} 字的提示，通常 1–7 分钟）→ {run}", flush=True)
    t0 = time.time()
    try:
        r = subprocess.run(argv, cwd=ws, capture_output=True, text=True, timeout=a.timeout + 120)
    except subprocess.TimeoutExpired:
        meta.update(status="TIMEOUT"); (run / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
        sys.exit(f"argon: agy 超时（{a.timeout}s）")
    (run / "response.json").write_text(r.stdout)
    if r.stderr.strip():
        (run / "stderr.txt").write_text(r.stderr)
    meta.update(exit=r.returncode, seconds=round(time.time() - t0, 1))
    try:
        j = json.loads(r.stdout)
        text = j.get("response", "")
        meta.update(status=j.get("status"), conversation_id=j.get("conversation_id"), usage=j.get("usage"))
    except json.JSONDecodeError:
        text = r.stdout
        meta.update(status="RAW")
    (run / "answer.md").write_text(text)
    (run / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    try:
        ws.rmdir()
    except OSError:
        pass
    if r.returncode != 0 or not text.strip():
        sys.exit(f"argon: agy 失败 exit={r.returncode}：{r.stderr.strip()[-400:]}")
    print(f"argon: agy 完成 {meta['seconds']} s，conversation {meta.get('conversation_id')}", flush=True)
    return text, meta, run


def extract_json(s, key=None):
    """first JSON object (or list) in a reply that parses and, if given, has key"""
    dec = json.JSONDecoder()
    fences = [m.start(1) for m in re.finditer(r"```(?:json)?\s*([\[{])", s)]
    starts = fences + [i for i, c in enumerate(s) if c in "{["]
    for i in starts:
        try:
            obj, _ = dec.raw_decode(s[i:])
        except json.JSONDecodeError:
            continue
        if key is None or (isinstance(obj, dict) and key in obj):
            return obj
    return None


def ask_json(prompt, cmd, tag, a, key):
    text, meta, run = run_agy(prompt, cmd, tag, a)
    obj = extract_json(text, key)
    if obj is None and a.retries > 0:
        print("argon: 回答里没有可解析的 JSON，追问一次", flush=True)
        text, meta, run = run_agy("你上一条回答没有按要求输出可解析的 JSON。请只输出那个 JSON 对象，不要任何别的文字。",
                                  cmd, tag + "-retry", a, conversation=meta.get("conversation_id"))
        obj = extract_json(text, key)
    if obj is None:
        sys.exit(f"argon: 解析不出 JSON，原始回答在 {run / 'answer.md'}")
    return obj, meta, run


# ---------------------------------------------------------------- the mechanical check
def check_line(o, n, paper_norm=""):
    """o / n: original and new line dicts -> list of (level FAIL|WARN, message)"""
    out = []
    for k in ("id", "scene", "ev"):
        if k in o or k in n:
            if json.dumps(o.get(k), ensure_ascii=False, sort_keys=True) != json.dumps(n.get(k), ensure_ascii=False, sort_keys=True):
                out.append(("FAIL", f"{k} 变了"))
    for f in ("text", "say"):
        a, b = o.get(f, ""), n.get(f, "")
        na, nb = numbers(a), numbers(b)
        if na - nb:
            out.append(("FAIL", f"{f} 丢了数字 {', '.join(sorted(na - nb))}"))
        if nb - na:
            out.append(("FAIL", f"{f} 多了数字 {', '.join(sorted(nb - na))}"))
        ea, eb = eng(a), eng(b)
        if ea - eb:
            out.append(("FAIL", f"{f} 丢了英文 {', '.join(sorted(ea - eb))}"))
        for t in sorted(eb - ea):
            if t in paper_norm:
                out.append(("WARN", f"{f} 新加了英文 {t}（原文里有）"))
            else:
                out.append(("FAIL", f"{f} 新加了英文 {t}（原文里没有）"))
        for w in INTENSIFIERS:
            if w in b and w not in a:
                out.append(("FAIL", f"{f} 加了程度词「{w}」"))
        for w in AI_SPEAK:
            if w in b and w not in a:
                out.append(("WARN", f"{f} 加了 AI 腔「{w}」"))
    say = n.get("say", "")
    for lv, m in say_problems(say):
        out.append(("FAIL" if lv == "ERROR" else "WARN", m))
    if re.search(r"[：:；;（）()—/]", say):
        out.append(("WARN", "say 里有冒号 / 分号 / 括号 / 破折号 / 斜杠（文案卡 §2）"))
    w = weight(say)
    if w > LIMIT_SAY:
        out.append(("WARN", f"say 约 {w:g} 字，超过 {LIMIT_SAY}（文案卡 §2：拆句）"))
    longest = max((weight(c) for c in re.split(r"[，,。！？!?、；;：:]", say) if c.strip()), default=0)
    if longest > LIMIT_CLAUSE:
        out.append(("WARN", f"一口气约 {longest:g} 字，超过 {LIMIT_CLAUSE}"))
    for e in n.get("emph") or []:
        if e not in say:
            out.append(("WARN", f"emph「{e}」不在 say 里，已去掉"))
        elif ETOK.search(e):
            out.append(("WARN", f"emph「{e}」带英文：英文专名不标重读（文案卡 §8）"))
    sync = difflib.SequenceMatcher(None, cjk_only(n.get("text", "")), cjk_only(say)).ratio()
    if sync < 0.8:
        out.append(("WARN", f"字幕和口播不同词（相似度 {sync:.2f}）：text 跟 say 同词同序"))
    return out


def fields_check(lines):
    """v4 fields (讲课文案卡 §8): para contiguous / same scene / 55–120 chars / question + answer together; emph -> [(lv, id, msg)]"""
    out = []
    has = [L for L in lines if "para" in L]
    if not has:
        return [("INFO", "-", "没有 para 字段（v4 可选；配音会逐句合成）")]
    groups, seen, prev = [], set(), None
    for L in lines:
        p = L.get("para")
        if p is None:
            out.append(("WARN", L["id"], "缺 para（其他句子有）")); prev = None; continue
        if not isinstance(p, int):
            out.append(("ERROR", L["id"], f"para 要是整数（现在 {p!r}）")); continue
        if p != prev:
            if p in seen:
                out.append(("ERROR", L["id"], f"para {p} 不相邻（前面出现过）"))
            if prev is not None and isinstance(prev, int) and p < prev:
                out.append(("WARN", L["id"], f"para 倒退（{prev} → {p}）"))
            seen.add(p); groups.append([L])
        else:
            groups[-1].append(L)
        prev = p
    for g in groups:
        pid = f"{g[0]['id']}…{g[-1]['id']}" if len(g) > 1 else g[0]["id"]
        if len({L.get("scene") for L in g}) > 1:
            out.append(("ERROR", pid, f"para {g[0]['para']} 跨了 scene"))
        w = sum(weight(L.get("say", "")) for L in g)
        if w > 120:
            out.append(("WARN", pid, f"para {g[0]['para']} 约 {w:g} 字，超过 120（拆段）"))
        elif len(g) == 1 and g[0].get("scene") not in ("hook", "title") and w < 40:
            out.append(("WARN", pid, f"para {g[0]['para']} 只有一句（约 {w:g} 字）：一句一段每句都会重新起调"))
        if re.search(r"[?？]\s*$", g[-1].get("say", "")) and g is not groups[-1]:
            out.append(("WARN", g[-1]["id"], "设问在段尾：和回答放同一段"))
        n_emph = sum(len(L.get("emph") or []) for L in g)
        if n_emph > 3:
            out.append(("WARN", pid, f"para {g[0]['para']} 标了 {n_emph} 个重读，一段 2–3 个"))
    for L in lines:
        for e in L.get("emph") or []:
            if not isinstance(e, str) or e not in L.get("say", ""):
                out.append(("ERROR", L["id"], f"emph「{e}」不在 say 里"))
            elif ETOK.search(e):
                out.append(("WARN", L["id"], f"emph「{e}」带英文：不标"))
    return out


def cmd_fields(a):
    p = Path(a.script)
    if p.is_dir():                      # accept the paper folder too (2026-11-28)
        p = p / "script.json"
    msgs = fields_check(json.loads(p.read_text())["lines"])
    for lv, lid, m in msgs:
        print(f"{lv:5s} {lid:10s} {m}")
    ne = sum(1 for m in msgs if m[0] == "ERROR")
    print(f"argon fields {p.name}: {ne} ERROR, {sum(1 for m in msgs if m[0] == 'WARN')} WARN")
    sys.exit(1 if ne else 0)


def char_diff(a, b):
    sm = difflib.SequenceMatcher(None, a, b)
    out = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            out.append(a[i1:i2])
        else:
            if i2 > i1:
                out.append(f"~~{a[i1:i2]}~~")
            if j2 > j1:
                out.append(f"**{b[j1:j2]}**")
    return "".join(out)


def est_seconds(say):
    """(plain 4.75 chars/s, lint fit at tempo 1.2)"""
    from lint_script import commas, SEC_PER_CHAR, SEC_PER_COMMA, SEC_PER_LINE
    w = weight(say)
    return w / 4.75, SEC_PER_CHAR * w + SEC_PER_COMMA * commas(say) + SEC_PER_LINE


RED = '<span style="color:#c62828">**不过，保留原句**</span>'


def report_lines(pairs, why=None):
    """pairs: [(orig, new, checks, kept_original)] -> markdown"""
    md = []
    for o, n, ch, kept in pairs:
        lid = o["id"]
        fails = [m for lv, m in ch if lv == "FAIL"]
        warns = [m for lv, m in ch if lv == "WARN"]
        head = f"### {lid}　" + (RED if kept else ("改了" if o.get("say") != n.get("say") or o.get("text") != n.get("text") else "没改"))
        md += [head, "", "| | 口播 say |", "|---|---|", f"| 原 | {o.get('say', '')} |", f"| 新 | {n.get('say', '')} |",
               f"| 差异 | {char_diff(o.get('say', ''), n.get('say', ''))} |", ""]
        if o.get("text") != n.get("text"):
            md += [f"- 字幕：{o.get('text', '')}  →  {n.get('text', '')}"]
        if n.get("emph"):
            md += [f"- 重读：{'、'.join(n['emph'])}"]
        if why and why.get(lid):
            md += [f"- Argon 说明：{why[lid]}"]
        if fails:
            md += [f"- <span style=\"color:#c62828\">不过：{'；'.join(fails)}</span>"]
        if warns:
            md += [f"- 注意：{'；'.join(warns)}"]
        md.append("")
    return md


def apply_and_check(script, new_by_id, ids, paper_norm):
    """merge new text / say / emph into a copy of script; failed lines keep the original -> (out script, pairs)"""
    out = copy.deepcopy(script)
    pairs = []
    for L in out["lines"]:
        if L["id"] not in ids:
            continue
        o = copy.deepcopy(L)
        r = new_by_id.get(L["id"])
        if r is None:
            pairs.append((o, o, [("FAIL", "Argon 没返回这句")], True)); continue
        n = copy.deepcopy(L)
        for k in ("text", "say"):
            if isinstance(r.get(k), str) and r[k].strip():
                n[k] = r[k].strip()
        if isinstance(r.get("emph"), list):
            em = [e for e in r["emph"] if isinstance(e, str) and e and e in n["say"]][:2]
            if em:
                n["emph"] = em
            else:
                n.pop("emph", None)
        ch = check_line(o, n, paper_norm)
        if isinstance(r.get("emph"), list):
            ch += [("WARN", f"emph「{e}」不在 say 里，已去掉") for e in r["emph"] if isinstance(e, str) and e not in n["say"]]
        kept = any(lv == "FAIL" for lv, _ in ch)
        if not kept:
            L.update({k: n[k] for k in ("text", "say")})
            if "emph" in n:
                L["emph"] = n["emph"]
            elif "emph" in L and isinstance(r.get("emph"), list):
                L.pop("emph")
        pairs.append((o, n, ch, kept))
    return out, pairs


def lint(path, paper):
    argv = [sys.executable, str(TOOLS / "lint_script.py"), str(path), "--quiet"]
    if paper:
        argv += ["--paper", str(paper)]
    r = subprocess.run(argv, capture_output=True, text=True)
    return (r.stdout + r.stderr).strip()


# ---------------------------------------------------------------- commands
POLISH_RULES = """【这次润色的硬规则（高于一切）】
1. 只改每句的 text（字幕）和 say（朗读稿），可以给 emph（这句要重读的词，必须是 say 里原样出现的片段，≤2 个）。句子个数、id、顺序都不变：不合并、不拆分、不新增。
2. 意思、范围、条件、比较对象、归属（作者认为 / 作者估计）都不变；不加原文没有的内容、数字、评价、因果、形容词（巧妙、严苛、分工明确、优化过的…都不许加）。
3. 每个数字原样保留：text 用阿拉伯数字，say 用汉字读法。不取整、不换算（不能说几成、接近一半、翻倍），不增不删。
4. 英文术语、模型名、基准名、机制名、Figure / Table 编号原样保留（大小写、连字符都不改）；不新增英文词；不把英文名翻译掉（可以在旁边补中文解释）。
5. say 是给配音念的：不用冒号、分号、括号、破折号、斜杠；数字写汉字；按 say 里已有的拆法读英文（Sol Pi、Edge Bench）。text 和 say 同词同序，只差数字写法和英文拼写。
6. 一句一个意思，say 每句不超过 30 个字，逗号之间不超过 15 个字；原句太长就在句内多断几个逗号或句号（仍是同一个 id）。但**不要在短语中间硬加逗号**（「不管底层模型，用…」「每小时，能省下…」听着是卡顿）；句子已经顺就不动标点。
7. 不用文案卡 §5 黑名单里的词，不升级强度（comparable 是「相当 / 差不多」，不是「打平 / 不输」）。
8. 已经好的句子原样返回。句子之间要接得上：前后句的上下文在【全稿】里。
9. emph 一段（同一个 para）只标 2–3 个：铺垫句不标，结果句标方向动词、范围边界词或这段最好记的那 1 个数。不标英文专名和缩写，不标句首第一个词和段尾最后一个词；其他句子 emph 给空数组。
"""


def cmd_polish(a):
    d, sname = resolve_dir(a.dir)
    sp, script = load_script(d, a.script or sname)
    lines = script["lines"]
    ids = select(lines, a.lines)
    pages = paper_pages(d, a.paper)
    paper_norm = " ".join(pages.values()).casefold()
    card = CARD.read_text()
    target = [L for L in lines if L["id"] in ids]
    chunks = [target[i:i + a.chunk] for i in range(0, len(target), a.chunk)]
    new_by_id, why, runs = {}, {}, []
    for ci, chunk in enumerate(chunks):
        ctx = paper_context(pages, pages_cited(chunk))
        full = "\n".join(f"{'*' if L['id'] in ids else ' '} {L['id']} [{L.get('scene')}] {L.get('say', '')}" for L in lines)
        payload = [{k: L[k] for k in ("id", "text", "say", "ev") if k in L} for L in chunk]
        prompt = (
            "你是中文知识区（B站 / 抖音 / 视频号）顶尖的 AI 论文讲解博主，同时是严谨的文字编辑。下面是一条论文讲解视频的配音稿。"
            "请按【讲课文案卡】把标了的句子润色成讲课口吻：像一个懂行的人在给观众讲，而不是念论文。\n\n"
            f"【讲课文案卡】\n{card}\n\n{POLISH_RULES}\n"
            f"【论文：{script.get('paper', '')}】相关页的原文（只用来核对意思，不要往稿子里加新内容）：\n{ctx}\n\n"
            f"【全稿（只读，* 是这次要润色的句子）】\n{full}\n\n"
            f"【要润色的句子（第 {ci + 1}/{len(chunks)} 批）】\n{json.dumps(payload, ensure_ascii=False, indent=1)}\n\n"
            '【输出】只输出一个 JSON 对象，不要任何别的文字：{"lines":[{"id":"…","text":"…","say":"…","emph":["…"],"why":"改了什么，一句话"}]}'
        )
        obj, meta, run = ask_json(prompt, "polish", f"{d.name}-{ci + 1}", a, "lines")
        runs.append(str(run.relative_to(ROOT)) if run.is_relative_to(ROOT) else str(run))
        for r in obj.get("lines", []):
            if isinstance(r, dict) and r.get("id") in ids:
                new_by_id[r["id"]] = r
                if r.get("why"):
                    why[r["id"]] = r["why"]
    out, pairs = apply_and_check(script, new_by_id, set(ids), paper_norm)
    out.setdefault("copy", {})
    out["copy"].update(polish=dict(tool="argon.py polish", model=a.model, date=datetime.date.today().isoformat(),
                                   source=str(sp.relative_to(ROOT)) if sp.is_relative_to(ROOT) else str(sp), runs=runs))
    op = Path(a.out) if a.out else d / "script.argon.json"
    if op.exists() and not a.force:
        sys.exit(f"argon: {op} 已存在（--force 覆盖）")
    op.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    rp = op.with_suffix(".report.md")
    write_report(rp, f"argon polish · {d.name}", sp, op, pairs, why, runs, lint(op, a.paper or (d / "paper.txt" if (d / "paper.txt").exists() else None)))
    n_fail = sum(1 for p in pairs if p[3])
    print(f"argon polish: {len(pairs)} 句，{n_fail} 句没过核对（保留原句）→ {op}\n报告 → {rp}")


def write_report(rp, title, src, out, pairs, why, runs, lint_out):
    n_fail = sum(1 for p in pairs if p[3])
    n_chg = sum(1 for o, n, ch, kept in pairs if not kept and (o.get("say") != n.get("say") or o.get("text") != n.get("text")))
    t_old = sum(est_seconds(o.get("say", ""))[1] for o, *_ in pairs)
    t_new = sum(est_seconds((o if kept else n).get("say", ""))[1] for o, n, ch, kept in pairs)
    md = [f"# {title}", "", f"- 原稿：`{src}`", f"- 输出：`{out}`", f"- agy 运行：{', '.join(f'`{r}`' for r in runs) or '（无）'}",
          f"- {len(pairs)} 句：改了 {n_chg} 句，没过核对 {n_fail} 句（保留原句，标红），估算口播 {t_old:.1f} s → {t_new:.1f} s（1.2 倍）",
          "- 机械核对：id / scene / ev / gap / para 不变；text、say 的数字集合不变；英文术语不丢不改不新增；程度词、AI 腔；lint 读法；句长。"
          "**意思要人逐句读**（Argon 爱加评价、行话和广告腔）。", ""]
    md += report_lines(pairs, why)
    if lint_out:
        md += ["## lint_script", "", "```", lint_out, "```", ""]
    try:
        fc = fields_check(json.loads(Path(out).read_text())["lines"])
        md += ["## v4 字段（para / emph）", ""] + (["```"] + [f"{lv:5s} {lid:10s} {m}" for lv, lid, m in fc] + ["```"] if fc else ["无问题"]) + [""]
    except Exception as e:                                   # noqa: BLE001
        md += [f"（字段检查失败：{e}）"]
    rp.write_text("\n".join(md))


def cmd_check(a):
    po, pn = Path(a.orig), Path(a.new)
    so, sn = json.loads(po.read_text()), json.loads(pn.read_text())
    d = po.parent
    pages = paper_pages(d, a.paper)
    paper_norm = " ".join(pages.values()).casefold()
    oid = {L["id"]: L for L in so["lines"]}
    nid = {L["id"]: L for L in sn["lines"]}
    pairs = []
    for L in sn["lines"]:
        if L["id"] in oid:
            ch = check_line(oid[L["id"]], L, paper_norm)
            pairs.append((oid[L["id"]], L, ch, any(lv == "FAIL" for lv, _ in ch)))
    added = [i for i in nid if i not in oid]
    dropped = [i for i in oid if i not in nid]
    rp = Path(a.report) if a.report else pn.with_suffix(".check.md")
    md = [f"# argon check · {pn.name} 对 {po.name}", "", f"- 同 id 的句子 {len(pairs)} 句，不过 {sum(1 for p in pairs if p[3])} 句"
          "（check 只报告，不替换）", f"- 新增 id：{', '.join(added) or '无'}", f"- 删掉的 id：{', '.join(dropped) or '无'}", ""]
    md += report_lines(pairs)
    rp.write_text("\n".join(md).replace(RED, '<span style="color:#c62828">**不过**</span>'))
    for o, n, ch, bad in pairs:
        for lv, m in ch:
            print(f"{lv:4s} {o['id']:6s} {m}")
    print(f"argon check: {len(pairs)} 句同 id，{sum(1 for p in pairs if p[3])} 句不过；新增 {len(added)}，删掉 {len(dropped)} → {rp}")


REVIEW_PERSONA = """你是一个经常刷 B 站知识区和抖音科技区的观众：理工科本科，用过 ChatGPT 和写代码的 AI 工具，但不读论文，也不认识论文里的专有名词。
你刷到一条 AI 论文讲解视频。下面是它的配音稿，按播放顺序，一行一句（[章节] id 口播）。请像真的在听一样，从头到尾读一遍（只听声音，看不到字幕），然后诚实地说：
- 哪些句子听着生硬、像念论文或像 AI 念稿；
- 哪些句子听不懂（术语没解释、一句信息太多、指代不清、前后接不上）；
- 哪些地方你会想划走（太慢、太密、没有问题意识、不知道和自己有什么关系）；
- 哪些句子听着好，应该保留。
建议改法只改「怎么说」：可以拆句、换顺序、换成口语、补一句对已有内容的解释；不能加稿子和论文里没有的事实、数字、评价。数字不能取整或换算。
"""


def cmd_review(a):
    d, sname = resolve_dir(a.dir)
    sp, script = load_script(d, a.script or sname)
    lines = script["lines"]
    ids = select(lines, a.lines)
    body = "\n".join(f"[{L.get('scene')}] {L['id']} {L.get('say', '')}" for L in lines if L["id"] in ids)
    prompt = (REVIEW_PERSONA + f"\n【配音稿】（{len(ids)} 句）\n{body}\n\n"
              '【输出】只输出一个 JSON 对象，不要任何别的文字：{"issues":[{"id":"句 id","type":"生硬 | 听不懂 | 想划走 | AI腔 | 太长 | 数字太密 | 术语 | 接不上",'
              '"severity":1到3（3最严重）,"quote":"出问题的那几个字（原样摘）","reason":"为什么","fix":"建议改成什么样（给出改写句）"}],'
              '"swipe":[{"id":"…","why":"最可能划走的位置，≤3 个"}],"keep":[{"id":"…","why":"听着好的句子，≤5 个"}],"overall":"三句话总评"}')
    obj, meta, run = ask_json(prompt, "review", d.name, a, "issues")
    order = {i: k for k, i in enumerate(ids)}
    say = {L["id"]: L.get("say", "") for L in lines}
    issues = [x for x in obj.get("issues", []) if isinstance(x, dict)]
    for x in issues:
        x["_known"] = x.get("id") in order
        x["_quote_ok"] = bool(x.get("quote")) and x.get("quote", "") in say.get(x.get("id"), "")
    issues.sort(key=lambda x: (order.get(x.get("id"), 10 ** 6), -int(x.get("severity") or 0)))
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M")
    op = Path(a.out) if a.out else sp.with_name(f"{sp.stem}.review-{stamp}.md")
    md = [f"# argon review · {d.name}", "", f"- 稿子：`{sp}`（{len(ids)} 句）", f"- agy 运行：`{run}`",
          "- 视角：刷 B 站知识区的观众，只听口播。建议改法要对原文核对后再用（不加新事实、数字照抄）。", "",
          f"## 总评\n\n{obj.get('overall', '')}", "", "## 问题清单", "", "| id | 类型 | 级 | 原话 | 原因 | 建议改法 |", "|---|---|---|---|---|---|"]
    esc = lambda s: str(s or "").replace("|", "／").replace("\n", " ")
    for x in issues:
        flag = "" if x["_known"] else "（id 不存在）"
        q = esc(x.get("quote")) + ("" if x["_quote_ok"] or not x.get("quote") else "（摘录不在原句里）")
        md.append(f"| {esc(x.get('id'))}{flag} | {esc(x.get('type'))} | {esc(x.get('severity'))} | {q} | {esc(x.get('reason'))} | {esc(x.get('fix'))} |")
    md += ["", "## 最可能划走的地方", ""] + [f"- {esc(x.get('id'))}：{esc(x.get('why'))}" for x in obj.get("swipe", []) if isinstance(x, dict)]
    md += ["", "## 听着好的句子（保留）", ""] + [f"- {esc(x.get('id'))}：{esc(x.get('why'))}" for x in obj.get("keep", []) if isinstance(x, dict)]
    op.write_text("\n".join(md) + "\n")
    op.with_suffix(".json").write_text(json.dumps(obj, ensure_ascii=False, indent=1))
    print(f"argon review: {len(issues)} 条问题 → {op}")


TITLE_RULES = """【要求】
- 让人有点进来的冲动：想学一招、想了解最新进展、被一个具体的问题或反差勾住。可以用设问、对比、原文里的具体数字、「最新论文」「NVIDIA 新论文」这类事实。
- 不能夸大：只用论文里有的事实和数字（数字原样，不取整、不换算、不自己算倍数）；不用原文没有的程度词（首次、颠覆、碾压、彻底、史上、最强、天花板、封神、炸裂、王炸、杀疯了、吊打、遥遥领先……），原文这么说了才可以；不用「你一定要看」「震惊」这类诱导。
- B 站标题：信息完整、可以稍长（≤ 30 字），常见「问题 + 答案的一半」「研究对象 + 具体结果」。抖音标题：短、口语、一眼看懂（≤ 22 字），可以对观众说话。
- 封面大字：≤ 10 个字（英文按音节算），一眼读完；可以配一行 ≤ 16 字的小字。
- 简介：B 站 120–200 字，讲清这篇论文做了什么、视频讲了哪几块、论文出处（标题 + arXiv 号）；抖音 ≤ 60 字。
- 话题标签 6–10 个，用平台上常见的话题。
"""


def cmd_titles(a):
    d, sname = resolve_dir(a.dir)
    sp, script = load_script(d, a.script or sname)
    pages = paper_pages(d, a.paper)
    allp = "\n".join(pages[k] for k in sorted(pages))
    concl = ""
    m = re.search(r"\n\s*\d*\.?\s*(Conclusions?|Discussion and Conclusion)\s*\n", allp)
    if m:
        concl = allp[m.start():m.start() + 4000]
    first = pages.get(min(pages), "")[:5000] if pages else ""
    say = "\n".join(f"{L['id']} {L.get('text', '')}" for L in script["lines"])
    prompt = ("你是 B 站知识区和抖音科技区最懂网感的 AI 内容编辑。给下面这条 AI 论文讲解视频出发布用的标题、封面大字、简介和话题。\n\n" + TITLE_RULES +
              f"\n【论文】{script.get('paper', '')}\n首页原文（标题、作者、摘要）：\n{first}\n\n结论段原文：\n{concl}\n\n"
              f"【视频字幕稿（已对原文核对过的说法和数字）】\n{say}\n\n"
              '【输出】只输出一个 JSON 对象，不要任何别的文字：{"bilibili":[{"title":"…","hook":"用的什么钩子","basis":"依据哪句（id 或原文）"}]（≥6 个）,'
              '"douyin":[同上]（≥6 个）,"cover":[{"text":"≤10 字大字","sub":"小字，可空","basis":"…"}]（≥6 个）,'
              '"intro_bilibili":"…","intro_douyin":"…","tags":["#…"],"notes":"你最推荐哪个组合、为什么"}')
    if a.recheck:                                             # re-run the checks on a saved titles .json, no agy call
        obj, run = json.loads(Path(a.recheck).read_text()), Path(a.recheck)
    else:
        obj, meta, run = ask_json(prompt, "titles", d.name, a, "bilibili")
    allowed = set()
    for L in script["lines"]:
        allowed |= numbers(L.get("text", "")) | numbers(L.get("say", ""))
    allowed |= numbers(allp)
    paper_low = allp.casefold()
    hedged = set()                                            # numbers the script only gives as the authors' estimate
    for L in script["lines"]:
        if re.search(r"估计|估算|作者认为|大约", L.get("say", "")):
            hedged |= numbers(L.get("text", "")) | numbers(L.get("say", ""))

    def flags(s, kind):
        f = []
        extra = sorted(x for x in numbers(s) if x not in allowed)
        if extra:
            f.append(f"数字不在论文 / 稿子里：{', '.join(extra)}")
        for w in INTENSIFIERS + ["最强", "天花板", "封神", "炸裂", "王炸", "杀疯", "吊打", "遥遥领先", "震惊", "一定要看", "秒杀", "完爆"]:
            if w in s:
                if w in ("首次", "第一次", "第一个") and re.search(r"\bfirst\b", paper_low):
                    f.append(f"「{w}」：原文有 first，核对限定")
                else:
                    f.append(f"程度词「{w}」")
        hz = sorted(x for x in numbers(s) & hedged if not re.search(r"估|约|大约", s))
        if hz:
            f.append(f"{', '.join(hz)} 在稿子里是估计 / 约数：标题里也要带「估计」「约」")
        if "最" in s and not any("最" in w for w in f):
            f.append("有「最」字：核对原文是否这么说")
        lim = {"bilibili": 30, "douyin": 22, "cover": 10}.get(kind)
        if lim and weight(s) > lim + 1e-6:
            f.append(f"约 {weight(s):g} 字，超过 {lim}")
        return f

    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M")
    op = Path(a.out) if a.out else d / "titles.argon.md"
    if op.exists() and not a.force:
        op = op.with_name(f"{op.stem}-{stamp}.md")
    esc = lambda s: str(s or "").replace("|", "／").replace("\n", " ")
    md = [f"# argon titles · {d.name}", "", f"- 稿子：`{sp}`", f"- agy 运行：`{run}`",
          "- 核对：数字必须在论文或稿子里；程度词；估计 / 约数要带「估计」「约」；字数（B 站 ≤ 30、抖音 ≤ 22、封面 ≤ 10，按 lint 的字当量）。标了问题的不要直接用。",
          "- 机器查不了、要人看的：比较对象和条件（跟谁比、哪个模型、哪个基准）有没有丢；是不是只挑了最大的那个数。", ""]
    for kind, name in (("bilibili", "B 站标题"), ("douyin", "抖音标题")):
        md += [f"## {name}", "", "| # | 标题 | 字 | 钩子 | 依据 | 核对 |", "|---|---|---|---|---|---|"]
        for i, x in enumerate([x for x in obj.get(kind, []) if isinstance(x, dict)], 1):
            f = flags(x.get("title", ""), kind)
            md.append(f"| {i} | {esc(x.get('title'))} | {weight(x.get('title', '')):g} | {esc(x.get('hook'))} | {esc(x.get('basis'))} | "
                      + ("<span style=\"color:#c62828\">" + "；".join(f) + "</span>" if f else "过") + " |")
        md.append("")
    md += ["## 封面大字", "", "| # | 大字 | 字 | 小字 | 依据 | 核对 |", "|---|---|---|---|---|---|"]
    for i, x in enumerate([x for x in obj.get("cover", []) if isinstance(x, dict)], 1):
        f = flags(x.get("text", ""), "cover") + [f"小字：{m}" for m in flags(x.get("sub", ""), None)]
        md.append(f"| {i} | {esc(x.get('text'))} | {weight(x.get('text', '')):g} | {esc(x.get('sub'))} | {esc(x.get('basis'))} | "
                  + ("<span style=\"color:#c62828\">" + "；".join(f) + "</span>" if f else "过") + " |")
    for k, name in (("intro_bilibili", "B 站简介"), ("intro_douyin", "抖音简介")):
        f = flags(obj.get(k, ""), None)
        md += ["", f"## {name}", "", str(obj.get(k, "")), ""] + ([f"- <span style=\"color:#c62828\">核对：{'；'.join(f)}</span>"] if f else [])
    md += ["", "## 话题", "", " ".join(map(str, obj.get("tags", []))), "", "## Argon 的推荐", "", str(obj.get("notes", "")), ""]
    op.write_text("\n".join(md))
    op.with_suffix(".json").write_text(json.dumps(obj, ensure_ascii=False, indent=1))
    print(f"argon titles → {op}")


COMPARE_BRIEF = """你同时扮演两个人：
1. 一个经常刷 B 站知识区的观众（理工科本科，用过 ChatGPT 和写代码的 AI 工具，不读论文）——只听口播，判断哪一版最像「一个懂行的人在给你讲课」：听得懂、不生硬、有问题意识、前后接得上、听完学到东西。
2. 一个严格的核查编辑——拿论文原文逐句核对每一版：有没有说得比原文多（加了原文没有的数字、评价、因果、强度）或说得比原文少（丢了论断、条件、比较对象）。
下面是同一段视频配音稿的几个版本，标签是随机的，版本之间没有先后关系。请独立判断，不要因为长短或标签顺序偏向哪一版。
"""


def cmd_compare(a):
    import random
    vers = []
    for spec in a.versions:
        f, _, rng = spec.partition(":")
        p = Path(f)
        sc = json.loads(p.read_text())
        ids = select(sc["lines"], rng or None)
        lines = [L for L in sc["lines"] if L["id"] in ids]
        vers.append(dict(file=str(p), spec=spec, lines=lines))
    if not 2 <= len(vers) <= 5:
        sys.exit("compare: 给 2–5 个版本")
    rnd = random.Random(a.seed if a.seed is not None else time.time())
    labels = [chr(ord("X") - 2 + i) for i in range(len(vers))]           # V W X Y Z
    rnd.shuffle(labels)
    for v, lab in zip(vers, labels):
        v["label"] = lab
    vers.sort(key=lambda v: v["label"])
    d = Path(a.paper).parent if a.paper else Path(vers[0]["file"]).parent
    pages = paper_pages(d, a.paper)
    ctx = paper_context(pages, pages_cited([L for v in vers for L in v["lines"]]), cap=40000)
    body = "\n\n".join(f"【版本 {v['label']}】（{len(v['lines'])} 句）\n" + "\n".join(L.get("say", "") for L in v["lines"]) for v in vers)
    labs = "、".join(v["label"] for v in vers)
    prompt = (COMPARE_BRIEF + f"\n【论文原文（相关页）】\n{ctx}\n\n【配音稿（只有口播，一行一句）】\n{body}\n\n"
              f'【输出】只输出一个 JSON 对象，不要任何别的文字：{{"ranking":[按讲课好坏从好到差排 {labs}],'
              '"scores":{"版本标签":{"讲课感":1到10,"好懂":1到10,"不生硬":1到10,"忠实":1到10,"信息完整":1到10}},'
              '"comments":{"版本标签":"这一版最大的优点和最大的问题，各一两句"},'
              '"faithfulness":{"版本标签":[{"quote":"原样摘出有问题的话","problem":"比原文多了 / 少了什么"}]},'
              '"best_lines":[{"label":"版本标签","quote":"全场最像讲课的一句"}],"worst_lines":[{"label":"版本标签","quote":"最生硬的一句"}],'
              '"overall":"三句话：哪版最好、为什么、还差什么"}')
    obj, meta, run = ask_json(prompt, "compare", a.tag or "versions", a, "ranking")
    key = {v["label"]: v for v in vers}
    name = lambda lab: f"{lab}（{Path(key[lab]['file']).name}{':' + key[lab]['spec'].partition(':')[2] if key.get(lab) and ':' in key[lab]['spec'] else ''}）" if lab in key else str(lab)
    esc = lambda x: str(x or "").replace("|", "／").replace("\n", " ")
    from lint_script import weight as _w
    md = [f"# argon compare（盲评）", "", f"- agy 运行：`{run}`", "- 标签随机，评完才对上文件：", ""]
    for v in vers:
        w = sum(_w(L.get("say", "")) for L in v["lines"])
        md.append(f"  - **{v['label']}** = `{v['spec']}`（{len(v['lines'])} 句，约 {w:.0f} 字，按 4.75 字/秒约 {w / 4.75:.0f} s）")
    md += ["", "## 排名", "", " > ".join(name(x) for x in obj.get("ranking", [])), "", "## 分数", "",
           "| 版本 | 讲课感 | 好懂 | 不生硬 | 忠实 | 信息完整 |", "|---|---|---|---|---|---|"]
    for lab, sc in (obj.get("scores") or {}).items():
        if isinstance(sc, dict):
            md.append(f"| {name(lab)} | " + " | ".join(esc(sc.get(k)) for k in ("讲课感", "好懂", "不生硬", "忠实", "信息完整")) + " |")
    md += ["", "## 评语", ""] + [f"- **{name(k)}**：{esc(v)}" for k, v in (obj.get("comments") or {}).items()]
    md += ["", "## 忠实问题（Argon 提的，要对原文复核）", ""]
    for k, items in (obj.get("faithfulness") or {}).items():
        for x in items or []:
            if isinstance(x, dict):
                md.append(f"- **{name(k)}**：「{esc(x.get('quote'))}」 {esc(x.get('problem'))}")
    md += ["", "## 最像讲课的句子", ""] + [f"- {name(x.get('label'))}：{esc(x.get('quote'))}" for x in obj.get("best_lines", []) if isinstance(x, dict)]
    md += ["", "## 最生硬的句子", ""] + [f"- {name(x.get('label'))}：{esc(x.get('quote'))}" for x in obj.get("worst_lines", []) if isinstance(x, dict)]
    md += ["", "## 总评", "", esc(obj.get("overall")), ""]
    op = Path(a.out) if a.out else Path(vers[0]["file"]).with_name(f"compare-{datetime.datetime.now().strftime('%Y%m%d-%H%M')}.md")
    op.write_text("\n".join(md))
    op.with_suffix(".json").write_text(json.dumps(dict(labels={v["label"]: v["spec"] for v in vers}, result=obj), ensure_ascii=False, indent=1))
    print(f"argon compare → {op}")


def cmd_ask(a):
    parts = [a.question]
    for f in a.files or []:
        p = Path(f)
        parts.append(f"\n\n【附件 {p.name}】\n{p.read_text(errors='ignore')}")
    conv = a.cont
    if conv and Path(conv).is_dir():
        conv = json.loads((Path(conv) / "meta.json").read_text()).get("conversation_id")
    text, meta, run = run_agy("".join(parts), "ask", a.tag or "q", a, conversation=conv)
    if a.out:
        Path(a.out).write_text(text)
    print(text)
    print(f"\nargon ask: 存档 {run}（conversation {meta.get('conversation_id')}，追问用 --continue {run}）")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--model", default=MODEL)
        p.add_argument("--timeout", type=int, default=900)
        p.add_argument("--retries", type=int, default=1)
        p.add_argument("--dry", action="store_true")
        p.add_argument("--paper", default=None, help="paper text (default <dir>/paper.txt, else kit/words)")
        p.add_argument("--force", action="store_true")
        return p
    p = common(sub.add_parser("polish")); p.add_argument("dir"); p.add_argument("--script"); p.add_argument("--lines")
    p.add_argument("--out"); p.add_argument("--chunk", type=int, default=40); p.set_defaults(fn=cmd_polish)
    p = common(sub.add_parser("review")); p.add_argument("dir"); p.add_argument("--script"); p.add_argument("--lines")
    p.add_argument("--out"); p.set_defaults(fn=cmd_review)
    p = common(sub.add_parser("titles")); p.add_argument("dir"); p.add_argument("--script"); p.add_argument("--out")
    p.add_argument("--recheck", help="只重跑核对：读已有的 titles .json，不调 agy")
    p.set_defaults(fn=cmd_titles)
    p = common(sub.add_parser("ask")); p.add_argument("question"); p.add_argument("--files", nargs="*")
    p.add_argument("--continue", dest="cont"); p.add_argument("--tag"); p.add_argument("--out"); p.set_defaults(fn=cmd_ask)
    p = common(sub.add_parser("check")); p.add_argument("orig"); p.add_argument("new"); p.add_argument("--report")
    p.set_defaults(fn=cmd_check)
    p = sub.add_parser("fields"); p.add_argument("script"); p.set_defaults(fn=cmd_fields)
    p = common(sub.add_parser("compare")); p.add_argument("versions", nargs="+", help="稿.json[:A01-A07,O01]，2–5 个")
    p.add_argument("--out"); p.add_argument("--tag"); p.add_argument("--seed", type=int); p.set_defaults(fn=cmd_compare)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()

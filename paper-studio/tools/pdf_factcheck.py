#!/usr/bin/env python3
"""PDF 逐句核查（Gemini on Vertex 读论文 PDF 原件）：把 paper.pdf（inline）和 script.json 一起发过去，逐句判定并给页码 + 原文引文，
再机械核对每条引文确实在 paper.txt 里（防编造引文）。Vertex + Codex 能力实验室 2026-11-28。

    python3 paper-studio/tools/pdf_factcheck.py <论文目录> [--script script.json] [--lines A01-A07,R01] \
        [--model gemini-3.1-pro-preview] [--out <输出前缀>]

- 默认输出 <论文目录>/pdfcheck-<模型>.json / .md（不改 script.json）；--out 可以指到别处（例如实验目录）。
- 判定：ok（论文支持，强度对）/ minor（措辞、读音、轻微省略，不影响意思）/ scope（丢了范围、比较对象或条件）/
  overclaim（说得比论文强）/ wrong（和论文不符：数字、对象、归属、因果）/ unsupported（论文里找不到）。
  wrong / overclaim / unsupported / scope 算「要改」，其余算「过」。
- 每条要改的都带 page、quote（原文英文原句，逐字）、problem、fix（最小改动，只改事实，不改文风）。
- 引文核对：quote 归一化（大小写、空白、连字符断行、引号）后在 paper.txt 里找，找不到标 quote_found=false（报告里标 ⚠）。
- 每次请求带整份 PDF + 20 句（--chunk），2 路并行（--par），429 时等 90 s 起重试；记账 gemini_api.generate（Vertex），purpose = pdfcheck:<论文>。PDF ≤ 15 MB。
结论要人（或 paper-qc）裁决后再改稿，不自动写回 script.json。
实验室结论（2026-11-28，upgrade-v4/vertex/factcheck/对比.md）：**不进流水线**——两篇对照（SoL-Pi、STOP）都没多抓到 paper-qc 漏的错，
对强度词 / 列举 / 多出的条件 / 指代不敏感（STOP 上 paper-qc 的 7 处 0/7）。只在没有 paper-qc 时粗筛、或大量改数字后核数字。
"""
import argparse, base64, json, re, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gemini_api as G

BAD = {"wrong", "overclaim", "unsupported", "scope"}
PROMPT = """你是论文讲解视频的事实核查员，任务是**挑错**。附件是论文 PDF 原件。下面是视频的逐句稿（JSON，每句有 id；
text = 字幕，say = 口播，chips = 屏幕上的小标签，read = 屏幕上高亮的原文，ev = 撰稿人自己标的出处，仅供参考，可能是错的）。
按经验，这种稿子每 40 句里常有 1–3 处事实错误和 10 处左右范围 / 措辞不准，大多藏在「名词换了」「限定词丢了」「比较对象没说」里。

做法（必须照做，先找证据再比对）：
1. 把每句拆成原子论断（claims）：每个数字、每个比较、每个「谁做了什么」、每个范围 / 条件、每个因果或评价，各算一条。
   claim 必须**原样摘稿子里的中文片段**（不要翻译成英文、不要改写——改写会把错误洗掉）。
   纯过渡句、提问句、没有事实内容的句子 claims 为空。chips / read 里的内容也要拆进来。
2. 每条论断在 PDF 里找最直接的原文，逐字抄一到两句英文（quote，不要改写、不要省略号拼接）和页码（page，如 "p5"）。
3. diff：把 claim 的每个实词和 quote 一一对上，写出所有不同（中文）。逐项查：
   - 对象名词：稿子里的名词是不是原文那个东西（例如原文 environments，稿子说「测试」= 换了对象）；
   - 限定词：原文的 efficiency / recent / a / some / on X / under Y / relative to Z 有没有丢；「一项研究」不能变「已有研究」；
   - 比较对象：「更大 / 更少 / 超过」比的是谁，稿子说清了吗，和原文一样吗；
   - 数字：一致吗，取整、换算要写出来；
   - 主语 / 归属：是 A 还是 A 的变体（如 X swarm vs X）、本文还是别人；
   - 强度：may / suggests / in our experiments 有没有被说成肯定、普遍。
   没有任何不同才写「无」。
4. verdict（按 diff 定）：ok（diff 为「无」）/ minor（措辞或轻微省略，不改变意思，也不会让观众误解）/ scope（丢了范围、
   条件或比较对象，观众可能误解）/ overclaim（比原文强）/ wrong（对象、数字、归属和原文不符）/ unsupported（PDF 里找不到）。
   整句 verdict = 最严重的那条（wrong > overclaim > unsupported > scope > minor > ok）。
5. 整句不是 ok 时给 problem（中文一句话）和 fix（最小改动后的中文 text：只改事实，保持原来的说法和长度）。

逐句稿：
"""


V = ["ok", "minor", "scope", "overclaim", "wrong", "unsupported"]
SCHEMA = {"type": "OBJECT", "properties": {
    "lines": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
        "id": {"type": "STRING"},
        "claims": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "claim": {"type": "STRING"}, "page": {"type": "STRING"}, "quote": {"type": "STRING"}, "diff": {"type": "STRING"},
            "verdict": {"type": "STRING", "enum": V}}, "required": ["claim", "page", "quote", "diff", "verdict"]}},
        "verdict": {"type": "STRING", "enum": V}, "problem": {"type": "STRING"}, "fix": {"type": "STRING"}},
        "required": ["id", "claims", "verdict"]}},
    "summary": {"type": "STRING"}}, "required": ["lines", "summary"]}


def norm(s):
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("ﬁ", "fi").replace("ﬂ", "fl")
    s = re.sub(r"-\s*\n\s*", "", s)
    s = re.sub(r"[^a-z0-9%.]+", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def quote_found(q, txt_norm):
    if not q or q == "-":
        return None
    n = norm(q)
    if not n:
        return None
    if n in txt_norm:
        return True
    # tolerate PDF hyphenation / dropped words: the quote's longest 8-word window must appear
    w = n.split()
    if len(w) < 6:
        return n.replace(" ", "") in txt_norm.replace(" ", "")
    hits = sum(1 for i in range(0, len(w) - 5) if " ".join(w[i:i + 6]) in txt_norm)
    return hits >= max(1, (len(w) - 5) // 2)


def pick(lines, spec):
    if not spec:
        return lines
    ids = [l["id"] for l in lines]
    keep = set()
    for part in spec.split(","):
        if "-" in part and part.split("-")[0] in ids and part.split("-")[1] in ids:
            a, b = ids.index(part.split("-")[0]), ids.index(part.split("-")[1])
            keep.update(ids[a:b + 1])
        else:
            keep.add(part)
    return [l for l in lines if l["id"] in keep]


def run(paper_dir, script=None, lines=None, model="gemini-3.1-pro-preview", out=None, chunk_size=20, par=2):
    d = Path(paper_dir)
    sc = json.loads((Path(script) if script else d / "script.json").read_text())
    L = pick(sc["lines"], lines)
    slim = [{k: l[k] for k in ("id", "scene", "text", "say", "chips", "read", "ev") if k in l and l[k]} for l in L]
    for s in slim:
        if s.get("say") == s.get("text"):
            s.pop("say")
    pdf = (d / "paper.pdf").read_bytes()
    if len(pdf) > 15e6:
        raise SystemExit("paper.pdf > 15 MB: trim pages first")
    stem = Path(out) if out else d / f"pdfcheck-{model}"
    b64 = base64.b64encode(pdf).decode()
    gc = {"responseMimeType": "application/json", "responseSchema": SCHEMA, "temperature": 0.1, "maxOutputTokens": 65000}

    def one(chunk, retry=False):
        parts = [{"inlineData": {"mimeType": "application/pdf", "data": b64}},
                 {"text": PROMPT + json.dumps(chunk, ensure_ascii=False, indent=0)}]
        for attempt in range(4):   # Vertex 429 (shared preview quota) survives gemini_api's own retries -> wait longer
            try:
                r = G.generate(model, [{"role": "user", "parts": parts}], gc, purpose=f"pdfcheck:{d.name}")
                break
            except RuntimeError as e:
                if "HTTP 429" not in str(e) or attempt == 3:
                    raise
                time.sleep(90 * (attempt + 1))
        # answer text only (skip thought parts), then parse; on a bad JSON keep the raw reply and ask once more
        txt = "".join(p.get("text", "") for c in r.get("candidates", []) for p in c.get("content", {}).get("parts", [])
                      if not p.get("thought")).strip()
        i, j = txt.find("{"), txt.rfind("}")
        try:
            return json.loads(txt[i:j + 1], strict=False), r.get("usageMetadata", {})
        except json.JSONDecodeError as e:
            raw = Path(str(stem) + f".raw-{chunk[0]['id']}.txt"); raw.parent.mkdir(parents=True, exist_ok=True); raw.write_text(txt)
            if retry:
                raise RuntimeError(f"bad JSON twice for chunk {chunk[0]['id']} (raw: {raw}): {e}")
            return one(chunk, retry=True)

    from concurrent.futures import ThreadPoolExecutor
    chunks = [slim[k:k + chunk_size] for k in range(0, len(slim), chunk_size)]
    t = time.time()
    with ThreadPoolExecutor(max_workers=par) as ex:
        outs = list(ex.map(one, chunks))
    res = {"lines": [x for o, _ in outs for x in o.get("lines", [])], "summary": " / ".join(o.get("summary", "") for o, _ in outs)}
    usage = {k: sum(u.get(k, 0) or 0 for _, u in outs) for k in ("promptTokenCount", "candidatesTokenCount", "thoughtsTokenCount")}
    wall = round(time.time() - t, 1)
    ptxt = norm((d / "paper.txt").read_text()) if (d / "paper.txt").exists() else ""
    byid = {l["id"]: l for l in L}
    for x in res.get("lines", []):
        for c in x.get("claims", []) or []:
            c["quote_found"] = quote_found(c.get("quote", ""), ptxt) if ptxt else None
        worst = [c for c in x.get("claims", []) or [] if c.get("verdict") not in ("ok", None)]
        x["page"] = ", ".join(sorted({c.get("page", "") for c in (worst or x.get("claims", []) or []) if c.get("page")}))
        x["quote"] = " / ".join(c.get("quote", "") for c in worst)[:600]
        x["quote_found"] = None if not worst else all(c.get("quote_found") is not False for c in worst)
        x["n_claims"] = len(x.get("claims", []) or [])
        x["text"] = byid.get(x.get("id"), {}).get("text", "")
    missing = [l["id"] for l in L if l["id"] not in {x.get("id") for x in res.get("lines", [])}]
    meta = {"paper": d.name, "script": str(script or "script.json"), "model": model, "lines": len(L), "missing": missing,
            "wall_s": wall, "tokens_in": usage.get("promptTokenCount"), "tokens_out": usage.get("candidatesTokenCount"),
            "thoughts": usage.get("thoughtsTokenCount"),
            "usd_list": round((usage.get("promptTokenCount", 0) * 2 + (usage.get("candidatesTokenCount", 0) + usage.get("thoughtsTokenCount", 0)) * 12) / 1e6, 4)
            if "3.1-pro" in model else None}
    res["meta"] = meta
    stem = Path(out) if out else d / f"pdfcheck-{model}"
    stem.parent.mkdir(parents=True, exist_ok=True)
    Path(str(stem) + ".json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    Path(str(stem) + ".md").write_text(report(res))
    return res


def report(res):
    m = res["meta"]
    bad = [x for x in res["lines"] if x.get("verdict") in BAD]
    minor = [x for x in res["lines"] if x.get("verdict") == "minor"]
    L = [f"# PDF 逐句核查 · {m['paper']}（{m['model']}）", "",
         f"{m['lines']} 句 · 论断 {sum(x.get('n_claims', 0) for x in res['lines'])} 条（引文找不到 {sum(1 for x in res['lines'] for c in x.get('claims', []) or [] if c.get('quote_found') is False)}）· 要改 {len(bad)} · minor {len(minor)} · 漏判 {len(m['missing'])} {m['missing'] or ''} · "
         f"{m['wall_s']} s · 输入 {m['tokens_in']} tok · 输出 {m['tokens_out']} + 思考 {m['thoughts']} tok"
         + (f" · 约 {m['usd_list']} 美元（官方价）" if m.get("usd_list") else ""), "",
         f"总结：{res.get('summary', '')}", "", "⚠ = 引文在 paper.txt 里找不到（可能是编的，裁决时先查原文）。结论要人裁决，不自动改稿。", "",
         "| 句 | 判 | 出处 | 原文 | 问题 → 改法 |", "|---|---|---|---|---|"]
    for x in bad + minor:
        q = (x.get("quote") or "").replace("|", "\\|")
        flag = " ⚠" if x.get("quote_found") is False else ""
        L.append(f"| {x['id']} | {x['verdict']} | {x.get('page', '')} | {q[:260]}{flag} | {x.get('problem', '')} → {x.get('fix', '')} |")
    return "\n".join(L) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paper_dir")
    ap.add_argument("--script")
    ap.add_argument("--lines")
    ap.add_argument("--model", default="gemini-3.1-pro-preview")
    ap.add_argument("--out")
    ap.add_argument("--chunk", type=int, default=20, help="lines per request (each request carries the whole PDF)")
    ap.add_argument("--par", type=int, default=2, help="parallel requests")
    a = ap.parse_args()
    res = run(a.paper_dir, a.script, a.lines, a.model, a.out, a.chunk, a.par)
    print(report(res))


if __name__ == "__main__":
    main()

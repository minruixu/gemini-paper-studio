#!/usr/bin/env python3
"""Codex 当讲课稿第二评审（和 argon.py review 同一份观众提示词），再和 Argon 的结果合并成一张表。
Vertex + Codex 能力实验室 2026-11-28 采纳（对比：paper-studio/upgrade-v4/vertex/review/对比.md）。

    python3 paper-studio/tools/codex_review.py <论文目录> [--script script.json] [--lines A01-A07] \
        [--argon <argon review 的 .json>] [--out <输出 .md>]

- 提示词 = argon.py 的 REVIEW_PERSONA + 配音稿 + 同样的 JSON 输出格式（两家可比）。发送前用 argon.privacy() 查个人信息，有就拒绝。
- Codex（用户的 ChatGPT 订阅，最新的 ~/.cursor/extensions/openai.chatgpt-*/…/codex）在空的临时目录、read-only 沙箱里跑，
  `codex exec --ephemeral --skip-git-repo-check -s read-only`；约 3–4 分钟。每次调用记一行到 upgrade-v4/vertex/judge/codex-calls.jsonl。
- 输出：<out>（默认 <论文目录>/<稿名>.codex-review-<时间>.md）+ 同名 .json（Codex 原始 JSON）。
- --argon：再读 argon.py review 写的 .json，输出合并表：先列「两家都挑」和「任一家严重度 3」的句子（这些必须看），再列各自独有的。
用法约定：只当建议；改稿照旧由撰稿人裁决，改完跑 argon.py check（数字、英文术语不变）和核查。
"""
import argparse, datetime, json, subprocess, sys, tempfile, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import argon as A
from dual_judge import _codex_bin, parse_json

LOG = HERE.parent / "upgrade-v4/vertex/judge/codex-calls.jsonl"
FORMAT = ('【输出】只输出一个 JSON 对象，不要任何别的文字：{"issues":[{"id":"句 id","type":"生硬 | 听不懂 | 想划走 | AI腔 | 太长 | 数字太密 | 术语 | 接不上",'
          '"severity":1到3（3最严重）,"quote":"出问题的那几个字（原样摘）","reason":"为什么","fix":"建议改成什么样（给出改写句）"}],'
          '"swipe":[{"id":"…","why":"最可能划走的位置，≤3 个"}],"keep":[{"id":"…","why":"听着好的句子，≤5 个"}],"overall":"三句话总评"}')


def codex(prompt, tag, timeout=900):
    if A.privacy(prompt):
        sys.exit("codex_review: 提示里有个人信息，拒绝发送")
    with tempfile.TemporaryDirectory() as ws:
        last = Path(ws) / "last.txt"
        t = time.time()
        p = subprocess.run([_codex_bin(), "exec", "--ephemeral", "--skip-git-repo-check", "-s", "read-only", "-C", ws,
                            "-o", str(last), "-"], input=prompt, capture_output=True, text=True, timeout=timeout)
        txt = last.read_text() if last.exists() else p.stdout
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a") as f:
        f.write(json.dumps({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "case": f"codex_review:{tag}", "exit": p.returncode,
                            "wall_s": round(time.time() - t, 1)}, ensure_ascii=False) + "\n")
    if p.returncode:
        sys.exit(f"codex exit {p.returncode}: {p.stderr[-600:]}")
    return parse_json(txt)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dir")
    ap.add_argument("--script")
    ap.add_argument("--lines")
    ap.add_argument("--argon")
    ap.add_argument("--out")
    a = ap.parse_args()
    d, sname = A.resolve_dir(a.dir)
    sp, script = A.load_script(d, a.script or sname)
    lines = script["lines"]
    ids = A.select(lines, a.lines)
    body = "\n".join(f"[{L.get('scene')}] {L['id']} {L.get('say', '')}" for L in lines if L["id"] in ids)
    prompt = A.REVIEW_PERSONA + f"\n【配音稿】（{len(ids)} 句）\n{body}\n\n" + FORMAT
    obj = codex(prompt, d.name)
    say = {L["id"]: L.get("say", "") for L in lines}
    order = {i: k for k, i in enumerate(ids)}
    C = {x["id"]: x for x in obj.get("issues", []) if isinstance(x, dict) and x.get("id")}
    G = {}
    if a.argon:
        G = {x["id"]: x for x in json.loads(Path(a.argon).read_text()).get("issues", []) if isinstance(x, dict) and x.get("id")}
    esc = lambda s: str(s or "").replace("|", "／").replace("\n", " ")
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M")
    op = Path(a.out) if a.out else sp.with_name(f"{sp.stem}.codex-review-{stamp}.md")
    md = [f"# Codex review · {d.name}", "", f"- 稿子：`{sp.name}`（{len(ids)} 句）；同一份观众提示词（argon.py REVIEW_PERSONA）",
          "- 只当建议：改法要对原文核对（不加新事实、数字照抄），改完跑 argon.py check。", "", f"## Codex 总评\n\n{obj.get('overall', '')}", ""]
    if G:
        both = sorted(set(C) & set(G), key=lambda i: order.get(i, 1e9))
        sev3 = sorted({i for i in C if int(C[i].get("severity") or 0) >= 3} | {i for i in G if int(G[i].get("severity") or 0) >= 3},
                      key=lambda i: order.get(i, 1e9))
        must = sorted(set(both) | set(sev3), key=lambda i: order.get(i, 1e9))
        md += [f"## 必须看（两家都挑 {len(both)} 句 ∪ 任一家严重度 3）", "",
               "| id | 谁挑的 | 口播 | Codex（级 · 原因 → 改法） | Argon（级 · 原因 → 改法） |", "|---|---|---|---|---|"]
        for i in must:
            who = "两家" if i in both else ("Codex" if i in C else "Argon")
            c, g = C.get(i, {}), G.get(i, {})
            md.append(f"| {i} | {who} | {esc(say.get(i))} | {esc(c.get('severity'))} · {esc(c.get('reason'))} → {esc(c.get('fix'))} | "
                      f"{esc(g.get('severity'))} · {esc(g.get('reason'))} → {esc(g.get('fix'))} |")
        rest_c = sorted(set(C) - set(must), key=lambda i: order.get(i, 1e9))
        rest_g = sorted(set(G) - set(must), key=lambda i: order.get(i, 1e9))
        md += ["", f"## 只有 Codex 挑的（其余 {len(rest_c)}）", ""] + [f"- {i}（{esc(C[i].get('type'))} {C[i].get('severity')}）{esc(C[i].get('reason'))} → {esc(C[i].get('fix'))}" for i in rest_c]
        md += ["", f"## 只有 Argon 挑的（其余 {len(rest_g)}）", ""] + [f"- {i}（{esc(G[i].get('type'))} {G[i].get('severity')}）{esc(G[i].get('reason'))} → {esc(G[i].get('fix'))}" for i in rest_g]
    else:
        md += ["## 问题清单", "", "| id | 类型 | 级 | 原话 | 原因 | 建议改法 |", "|---|---|---|---|---|---|"]
        for i in sorted(C, key=lambda i: order.get(i, 1e9)):
            x = C[i]
            md.append(f"| {i} | {esc(x.get('type'))} | {esc(x.get('severity'))} | {esc(x.get('quote'))} | {esc(x.get('reason'))} | {esc(x.get('fix'))} |")
    md += ["", "## 最可能划走", ""] + [f"- {esc(x.get('id'))}：{esc(x.get('why'))}" for x in obj.get("swipe", []) if isinstance(x, dict)]
    op.write_text("\n".join(md) + "\n")
    op.with_suffix(".json").write_text(json.dumps(obj, ensure_ascii=False, indent=1))
    print(f"codex review: {len(C)} 条 → {op}")


if __name__ == "__main__":
    main()

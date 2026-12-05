#!/usr/bin/env python3
"""AI 双评审（Gemini 3.1 Pro on Vertex + Codex CLI）：同一个问题、同一批图 / 片，两家各自独立打分，两家都说好才算通过。
Vertex + Codex 能力实验室 2026-11-28（paper-studio/upgrade-v4/vertex/）。

问的是：「这让论文讲解视频更好看、更好懂了吗？有没有 AI 感 / 误导？」——用在要不要把一种新画面（AI 生成的空镜、图标、
插画、新版式）放进流水线、或某一张具体画面能不能上片。

    python3 paper-studio/tools/dual_judge.py --case veo-hook --brief brief.md --media a.mp4 b.png [--images s.jpg] \
        [--out paper-studio/upgrade-v4/vertex/judge] [--only gemini|codex] [--model gemini-3.1-pro-preview]

- --brief：一段中文说明（这是什么、放在片子哪里、对照是什么、论文原话是什么）。不要写任何个人信息。
- --media：给 Gemini 的文件（mp4 / png / jpg，inline，合计 < 18 MB；mp4 请先压到 720p、≤ 10 s）。
- --images：给 Codex 的图（Codex 只看图）；不给时，--media 里的图片直接用，mp4 自动抽 6 帧拼一张接触表。
- 输出 <out>/<case>.gemini.json、<case>.codex.json、<case>.md（两家意见 + 闸门结论）。
- 闸门：两家 verdict 都是 adopt / adopt_with_changes，且两家 ai_feel ≤ 3、misleading ≤ 2 → PASS；否则 FAIL。
- 记账：Gemini 经 gemini_api.generate（Vertex，账本 purpose = judge:<case>）；Codex 走用户的 ChatGPT 订阅，不记 USD，
  每次调用记一行到 <out>/codex-calls.jsonl。Codex 在空目录里以 read-only 沙箱运行，碰不到项目文件。
"""
import argparse, base64, json, os, subprocess, sys, tempfile, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gemini_api as G

ROOT = HERE.parents[1]
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
MIME = {".mp4": "video/mp4", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
        ".pdf": "application/pdf"}

TASTE = """背景：这是中文论文讲解视频（16:9，深色「Liquid Glass」风格，网页引擎渲染）。片子的规矩：
- 忠实：只讲论文说过的；示意画面标 schematic；AI 生成的画面不能冒充论文结果或真实事件。
- 观众口味（用户多次盲评得出）：画面要实在、逻辑对得上，不要 AI 感；不喜欢快切和信息过密；每个画面停到看懂再走；
  宁可平静、清楚的真实物件，也不要花哨密集的图形。
- 机制用画面演出来（物件、流动、对比），论文原图退到角落当出处证据。"""

QUESTION = """请你当一个严格的评审，回答：这让论文讲解视频更好看、更好懂了吗？有没有 AI 感 / 误导？
只回 JSON（不要 markdown 代码块），字段：
{"verdict": "adopt" | "adopt_with_changes" | "reject",
 "better_looking": 1-5,  // 比对照好看多少（3 = 一样）
 "clearer": 1-5,         // 比对照好懂多少（3 = 一样）
 "ai_feel": 1-5,         // AI 感（1 = 完全没有，5 = 一眼 AI）
 "misleading": 1-5,      // 误导风险（1 = 没有，5 = 会让人以为是论文结果 / 真实事件）
 "best_variant": "如果有多个方案，选哪个；没有就空串",
 "reasons": ["3–6 条具体理由，指到画面里的具体东西"],
 "conditions": ["如果采纳，必须满足的条件 / 要改的地方"],
 "where_to_use": "适合用在片子的什么位置、什么时长；不适合就写不适合"}"""


def _codex_bin():
    base = Path.home() / ".cursor/extensions"
    cands = sorted(base.glob("openai.chatgpt-*-darwin-arm64/bin/macos-aarch64/codex"),
                   key=lambda p: [int(x) if x.isdigit() else x for x in p.parts[-4].replace("-", ".").split(".")])
    if not cands:
        raise RuntimeError("Codex CLI not found under ~/.cursor/extensions")
    return str(cands[-1])


def sheet(mp4, out, n=6):
    """mp4 -> one 3x2 contact sheet (n frames spread over the clip)."""
    dur = float(subprocess.run(["ffprobe", "-v", "error",
                                "-show_entries", "format=duration", "-of", "csv=p=0", str(mp4)],
                               capture_output=True, text=True).stdout.strip() or 8)
    fps = n / max(dur, 0.1)
    subprocess.run([str(FF), "-loglevel", "error", "-y", "-i", str(mp4), "-vf", f"fps={fps:.4f},scale=640:-1,tile=3x2",
                    "-frames:v", "1", str(out)], check=True)
    return out


def parse_json(s):
    s = s.strip()
    if s.startswith("```"):
        s = s.split("\n", 1)[1].rsplit("```", 1)[0]
    i, j = s.find("{"), s.rfind("}")
    return json.loads(s[i:j + 1])


def gemini_judge(case, brief, media, model="gemini-3.1-pro-preview"):
    parts = []
    for m in media:
        p = Path(m)
        parts.append({"text": f"[文件 {p.name}]"})
        parts.append({"inlineData": {"mimeType": MIME[p.suffix.lower()], "data": base64.b64encode(p.read_bytes()).decode()}})
    parts.append({"text": TASTE + "\n\n【这次要评的东西】\n" + brief + "\n\n" + QUESTION})
    t = time.time()
    r = G.generate(model, [{"role": "user", "parts": parts}], {"responseMimeType": "application/json", "temperature": 0.2},
                   purpose=f"judge:{case}")
    out = parse_json(G.text_of(r))
    out["_model"], out["_wall_s"] = model, round(time.time() - t, 1)
    return out


def codex_judge(case, brief, images, log):
    prompt = TASTE + "\n\n【这次要评的东西】\n" + brief + "\n\n附图：" + "、".join(Path(i).name for i in images) + \
        "\n\n只看附图和上面的说明，不要读任何文件、不要运行命令。\n" + QUESTION
    with tempfile.TemporaryDirectory() as ws:
        last = Path(ws) / "last.txt"
        cmd = [_codex_bin(), "exec", "--ephemeral", "--skip-git-repo-check", "-s", "read-only", "-C", ws, "-o", str(last)]
        for i in images:
            cmd += ["-i", str(Path(i).resolve())]
        cmd += ["-"]
        t = time.time()
        p = subprocess.run(cmd, input=prompt, capture_output=True, text=True, timeout=900)
        txt = last.read_text() if last.exists() else p.stdout
    with open(log, "a") as f:
        f.write(json.dumps({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "case": case, "images": [Path(i).name for i in images],
                            "exit": p.returncode, "wall_s": round(time.time() - t, 1)}, ensure_ascii=False) + "\n")
    out = parse_json(txt)
    out["_model"], out["_wall_s"] = "codex", round(time.time() - t, 1)
    return out


def gate(a, b):
    ok = lambda j: j.get("verdict") in ("adopt", "adopt_with_changes") and j.get("ai_feel", 5) <= 3 and j.get("misleading", 5) <= 2
    return "PASS" if (ok(a) and ok(b)) else "FAIL"


def report(case, brief, g, c):
    L = [f"# 双评审 · {case}", "", f"> {brief.strip()[:600]}", "", f"**闸门：{gate(g, c)}**（两家都 adopt / adopt_with_changes，且 AI 感 ≤ 3、误导 ≤ 2）", "",
         "| | Gemini 3.1 Pro | Codex |", "|---|---|---|"]
    for k in ["verdict", "better_looking", "clearer", "ai_feel", "misleading", "best_variant", "where_to_use"]:
        L.append(f"| {k} | {g.get(k, '')} | {c.get(k, '')} |")
    for name, j in [("Gemini 3.1 Pro", g), ("Codex", c)]:
        L += ["", f"## {name}", "", "理由：", *[f"- {x}" for x in j.get("reasons", [])], "", "条件：", *[f"- {x}" for x in j.get("conditions", [])]]
    return "\n".join(L) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--case", required=True)
    ap.add_argument("--brief", required=True, help="brief .md file or text")
    ap.add_argument("--media", nargs="*", default=[])
    ap.add_argument("--images", nargs="*", default=None)
    ap.add_argument("--out", default=str(ROOT / "paper-studio/upgrade-v4/vertex/judge"))
    ap.add_argument("--only", choices=["gemini", "codex"])
    ap.add_argument("--model", default="gemini-3.1-pro-preview")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    brief = Path(a.brief).read_text() if os.path.exists(a.brief) else a.brief
    imgs = a.images
    if imgs is None:
        imgs = []
        for m in a.media:
            if m.lower().endswith(".mp4"):
                imgs.append(str(sheet(m, out / f"{a.case}-{Path(m).stem}-sheet.jpg")))
            elif Path(m).suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
                imgs.append(m)
    g = c = {}
    gf, cf = out / f"{a.case}.gemini.json", out / f"{a.case}.codex.json"
    if a.only != "codex":
        g = gemini_judge(a.case, brief, a.media, a.model); gf.write_text(json.dumps(g, ensure_ascii=False, indent=1))
    elif gf.exists():
        g = json.loads(gf.read_text())
    if a.only != "gemini":
        c = codex_judge(a.case, brief, imgs, out / "codex-calls.jsonl"); cf.write_text(json.dumps(c, ensure_ascii=False, indent=1))
    elif cf.exists():
        c = json.loads(cf.read_text())
    md = report(a.case, brief, g, c)
    (out / f"{a.case}.md").write_text(md)
    print(md)


if __name__ == "__main__":
    main()

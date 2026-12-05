#!/bin/zsh
# One-command CLI entrypoint for Gemini 4 Paper-to-Video (Antigravity CLI `agy` + Scientific Literature + Google AI Suite).
#
# Usage:
#   scripts/paper2video.sh "<PDF路径 | arXiv ID | DOI | PMID | 论文链接 | 论文标题>" [options]
#
# Options:
#   --short <slug>       Short project name (e.g. duodiscover)
#   --plan-only          Stop after Stage 0-1 (ingest + Dataset Curator provenance + plan.md + script.json + fact-check)
#   --audit-citations    Also run Scientific Literature Citation Checker on the manuscript references & claims
#   --auto               Run non-interactively via `agy -p` (default: interactive TUI `agy -i`)
#   --model <model>      Gemini 4 model for agy (default: gemini-4-neon-high; e.g. gemini-4-carbon-high)
#   --voice <json>       Voice config for Gemini TTS (default: local-tts/lecture-v4/voice.json)
#   --dry-run            Print the exact agy command and prompt without executing
#   -h, --help           Show this help
set -euo pipefail

ROOT=${0:A:h:h}
AGY=${PAPER2VIDEO_AGY:-${HOME}/.local/bin/agy}
MODEL=${PAPER2VIDEO_MODEL:-gemini-4-neon-high}
VOICE="local-tts/lecture-v4/voice.json"
SHORT=""
PLAN_ONLY=0
AUDIT_CITATIONS=0
AUTO=0
DRY_RUN=0
PAPER=""

usage() {
  sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --short) SHORT="$2"; shift 2 ;;
    --plan-only) PLAN_ONLY=1; shift ;;
    --audit-citations) AUDIT_CITATIONS=1; shift ;;
    --auto) AUTO=1; shift ;;
    --model) MODEL="$2"; shift 2 ;;
    --voice) VOICE="$2"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    -*)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
    *)
      if [[ -z "$PAPER" ]]; then
        PAPER="$1"
      else
        PAPER="$PAPER $1"
      fi
      shift
      ;;
  esac
done

if [[ -z "$PAPER" ]]; then
  echo "Error: missing paper input (PDF path, arXiv ID, DOI, URL, or title)." >&2
  usage >&2
  exit 2
fi

if [[ ! -x "$AGY" ]]; then
  AGY=$(command -v agy || true)
  if [[ -z "$AGY" ]]; then
    echo "Error: agy CLI not found in PATH or ~/.local/bin/agy" >&2
    exit 1
  fi
fi

SHORT_LINE=""
[[ -n "$SHORT" ]] && SHORT_LINE="- 短名（--short）：${SHORT}"

STUDIO_PORT=${GEMINICUT_STUDIO_PORT:-8765}
RUN_ID=${GEMINICUT_RUN_ID:-}
if [[ -z "$RUN_ID" ]]; then
  if [[ -n "$SHORT" ]]; then
    RUN_ID=$(print -r -- "$SHORT" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9._-]+/-/g; s/^-+//; s/-+$//')
  else
    RUN_ID=$(print -r -- "$PAPER" | grep -Eo '[0-9]{4}\.[0-9]{4,5}' | head -n 1 || true)
    [[ -n "$RUN_ID" ]] && RUN_ID="paper-${RUN_ID}" || RUN_ID="paper-$(date +%m%d-%H%M)"
  fi
fi
STUDIO_URL="http://127.0.0.1:${STUDIO_PORT}/?run=${RUN_ID}"

ensure_studio_server() {
  if ! curl --noproxy 127.0.0.1,localhost -sf "http://127.0.0.1:${STUDIO_PORT}/api/health" >/dev/null 2>&1; then
    mkdir -p "$ROOT/studio-app"
    nohup python3 "$ROOT/studio-app/server.py" --port "$STUDIO_PORT" >"$ROOT/studio-app/server.log" 2>&1 </dev/null &
    for _ in {1..15}; do
      if curl --noproxy 127.0.0.1,localhost -sf "http://127.0.0.1:${STUDIO_PORT}/api/health" >/dev/null 2>&1; then
        break
      fi
      sleep 0.2
    done
  fi
  echo "[Gemini Paper Studio] Live dashboard: ${STUDIO_URL}"
  if [[ -z "${GEMINICUT_NO_OPEN:-}" ]] && command -v open >/dev/null 2>&1; then
    open "${STUDIO_URL}" >/dev/null 2>&1 || true
  fi
}

MODE_LINE="- 执行模式：全流程（Stage 0 入库与数据溯源 → Stage 1 讲解方案与脚本核查 → Stage 2 Gemini TTS 配音与听音质检 → Stage 3 2D/3D 画面搭建与预检 → Stage 4 渲染、v4 混音、Gemini 整片验收与封面包装）。"
if [[ $PLAN_ONLY -eq 1 ]]; then
  MODE_LINE="- 执行模式：仅出讲解方案与核查后脚本（Stage 0–1 完成后停下向我汇报 plan.md、开场句候选、facts.curated.json 溯源结果和 script.json，不跑配音和渲染）。"
fi

CITE_LINE="- 引文审计：按需决定（若论文核心结论强依赖外部二手引用则提示我）。"
if [[ $AUDIT_CITATIONS -eq 1 ]]; then
  CITE_LINE="- 引文审计：开启（在 Stage 1 调用 Scientific Literature 插件的 citation-checker 审计论文参考文献与关键引文支撑度）。"
fi

PROMPT="请读取并严格遵循 \`.agents/skills/paper-video-google/SKILL.md\`，为下面这篇论文制作中文讲解方案与讲解视频（全程由 Gemini 4 + Scientific Literature 插件 + Google AI 套件驱动）：

- 论文输入：${PAPER}
${SHORT_LINE}
- Studio 实时看板 Run ID：${RUN_ID}（看板地址：${STUDIO_URL}）
${MODE_LINE}
${CITE_LINE}
- 配音音色配置：${VOICE}
- Google Flow 视频额度规则：默认不自动花 Flow 视频额度；如需 AI 动态镜头，先报价并征求我同意（Nano Banana 出图不花额度）。
- 实时进度上报：在每个阶段（\`ingest\` / \`curate\` / \`script\` / \`voice\` / \`visual\` / \`export\`）使用 \`python3 studio-app/tracker.py\` 上报状态、产物与关键日志，交付时调用 \`tracker.py complete\`。

请从 Stage 0（\`python3 paper-studio/tools/ingest_paper.py\` + \`dataset-curator\` 溯源核验）开始执行。"

cd "$ROOT"

if [[ $DRY_RUN -eq 1 ]]; then
  echo "=== Working directory: $ROOT ==="
  echo "=== Studio URL: $STUDIO_URL ==="
  if [[ $AUTO -eq 1 ]]; then
    echo "Command: $AGY --model $MODEL -p <prompt>"
  else
    echo "Command: $AGY --model $MODEL -i <prompt>"
  fi
  echo "=== Prompt ==="
  print -r -- "$PROMPT"
  exit 0
fi

ensure_studio_server

if [[ $AUTO -eq 1 ]]; then
  exec "$AGY" --model "$MODEL" -p "$PROMPT"
else
  exec "$AGY" --model "$MODEL" -i "$PROMPT"
fi

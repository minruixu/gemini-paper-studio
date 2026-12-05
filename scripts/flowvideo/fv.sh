#!/bin/bash
# Google Flow（Veo 3.1 / Omni）视频生成封装 —— 走订阅额度，不用 API key。
# 参数原样传给 gflow，这里只统一：关统计、输出目录、单次花费上限、调用日志。
#
#   scripts/flowvideo/fv.sh credits user                  # 查余额（不花额度）
#   scripts/flowvideo/fv.sh video t2v "提示词" --model omni-1.2 --duration 4 --resolution 360p --aspect 16:9
#   scripts/flowvideo/fv.sh video i2v -i 首帧.png -e 尾帧.png "运镜" --aspect 9:16 --out-file assets/flow/x.mp4
#   scripts/flowvideo/fv.sh image t2i "提示词" --aspect 16:9    # 出图不花额度，占每日配额
#
# 环境变量：
#   GFLOW_CLI_MAX_CREDITS  单次花费上限，默认 30；超过就在提交前拒绝（加 --no-max-credits 取消）
#   GFLOW_CLI_OUTPUT_DIR   默认 <工作区>/assets/flow
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
GFLOW="${GFLOW_BIN:-$HOME/.local/share/gflow-cli/venv/bin/gflow}"
[ -x "$GFLOW" ] || { echo "gflow 未安装：先运行 scripts/flowvideo/setup.sh" >&2; exit 3; }

export GFLOW_CLI_TELEMETRY=0
export GFLOW_CLI_EXIT_CODES=2            # 0 成功 1 错误 2 用法 3 登录失效 130 中断
export GFLOW_CLI_OUTPUT_DIR="${GFLOW_CLI_OUTPUT_DIR:-$ROOT/assets/flow}"
export GFLOW_CLI_MAX_CREDITS="${GFLOW_CLI_MAX_CREDITS:-30}"
mkdir -p "$GFLOW_CLI_OUTPUT_DIR"

# 只报价不生成：fv.sh quote video t2v … —— 以 --max-credits 0 运行，Flow 报价后在提交前拒绝，不扣额度
if [ "${1:-}" = "quote" ]; then
  shift
  [ "${1:-}" = "video" ] || { echo "quote 只用于 video 子命令" >&2; exit 2; }
  out=$("$GFLOW" "$@" --max-credits 0 --json 2>/dev/null)
  printf '%s' "$out" | python3 -c '
import json, sys
t = sys.stdin.read(); i = t.rfind("\n{")
try: j = json.loads(t[i + 1:] if i >= 0 else t)
except Exception: print("quote unavailable: unreadable output"); sys.exit(1)
e = j.get("error") or {}
if j.get("status") == "ok":
    print("WARNING generated (quote was 0): quoted_credits=%s" % j.get("quoted_credits")); sys.exit(4)
q = e.get("quoted")
if q is None:
    print("quote unavailable: %s charged=%s next=%s" % (e.get("title"), e.get("charged"), e.get("next_action"))); sys.exit(1)
print("quoted=%s charged=%s" % (q, e.get("charged")))'
  exit $?
fi

LOG="$GFLOW_CLI_OUTPUT_DIR/flow-log.tsv"
start=$(date '+%Y-%m-%d %H:%M:%S')
"$GFLOW" "$@"
rc=$?
case "${1:-}" in
  video|image|movie|run) printf '%s\trc=%s\t%s\n' "$start" "$rc" "$*" >> "$LOG" ;;
esac
exit $rc

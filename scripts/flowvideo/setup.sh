#!/bin/bash
# 一次性安装 gflow-cli（Google Flow 的非官方 CLI / MCP，ffroliva/gflow-cli，MIT）
# 用订阅里的 Flow 额度生成 Veo / Omni 视频，不需要 Gemini API key。
#
#   scripts/flowvideo/setup.sh            # 安装或升级到最新版
#   GFLOW_VERSION=0.110.0 scripts/flowvideo/setup.sh   # 装指定版本
#
# 装在独立虚拟环境 ~/.local/share/gflow-cli/venv，不动系统 Python。
# 用本机真 Chrome 生成 reCAPTCHA，不需要另装 Chromium。
set -euo pipefail

VENV="$HOME/.local/share/gflow-cli/venv"
PY="${PYTHON:-$(command -v python3.11 || command -v python3.12 || command -v python3.13 || true)}"
[ -n "$PY" ] || { echo "需要 Python 3.11+（本机一般在 ~/.local/bin/python3.11）" >&2; exit 2; }
[ -d "/Applications/Google Chrome.app" ] || echo "警告：没找到 Google Chrome，登录和生成都要用它" >&2

[ -x "$VENV/bin/python" ] || "$PY" -m venv "$VENV"
PIP=("$VENV/bin/pip" --timeout 60 --retries 8 -q)
"${PIP[@]}" install --upgrade pip
"${PIP[@]}" install --upgrade "gflow-cli${GFLOW_VERSION:+==$GFLOW_VERSION}"

# 关掉它的匿名使用统计上报
GFLOW_CLI_TELEMETRY=0 "$VENV/bin/gflow" telemetry off >/dev/null
"$VENV/bin/gflow" --version

if GFLOW_CLI_TELEMETRY=0 "$VENV/bin/gflow" auth status >/dev/null 2>&1; then
  echo "已登录，可以直接用 scripts/flowvideo/fv.sh"
else
  echo "下一步（只需一次）：scripts/flowvideo/fv.sh auth login --browser chrome"
  echo "  在弹出的 Chrome 里登录 Google，一直点到 Flow 编辑器出现输入框，窗口会自动关闭。"
fi

---
name: flow-video
description: >-
  用用户 Google AI Ultra 订阅里的 Google Flow 额度生成 AI 视频和图片（Veo 3.1 Lite、Omni 1.2 Flash、Nano Banana Pro），不消耗 Gemini API key。支持文生视频、图生视频（首帧 / 首尾帧）、参考图生视频、出图、1080p/4K 放大与查额度。Use when the user asks to 用 Gemini / Veo / Flow / Nano Banana 生成视频、关键帧或空镜，查 Flow 额度，或为论文/宣传片生成经授权的 AI 视觉素材。
---

# Flow 图像与视频生成（gflow-cli · Google AI Ultra）

工具是开源非官方的 [ffroliva/gflow-cli](https://github.com/ffroliva/gflow-cli)（MIT），驱动用户已登录的 `flow.google.com`，消耗 Google AI Ultra 订阅里的 Flow AI credits（出图不花额度，占每日配额）。

- 安装 / 升级：`scripts/flowvideo/setup.sh`
- 统一封装：`scripts/flowvideo/fv.sh <gflow 参数…>`（关闭统计、输出到 `assets/flow/`、默认单次上限 `GFLOW_CLI_MAX_CREDITS=30`、日志记入 `assets/flow/flow-log.tsv`）
- 仅报价不扣费：`scripts/flowvideo/fv.sh quote video <正式生成参数>`
- 接触表抽帧：`scripts/flowvideo/sheet.sh <视频> <输出.png> [帧数]`
- 参考案例：[assets/flow/example-coffee-desk/README.md](../../../assets/flow/example-coffee-desk/README.md)

## 硬性规矩

1. **花 Flow 视频额度前必须获得用户明确同意**：先查余额 `fv.sh credits user` 并用 `fv.sh quote` 报价，得到批准后再提交。查余额、看模型、Nano Banana 出图不花额度，可直接运行。
2. 每次生成都带 `--max-credits N`，先 360p 小样定动作再放大到 1080p / 4K（仅 Ultra）。
3. 慢节奏、一次一条，禁止并行高频刷接口；全机统一串行，宣传片走 `novaframe/tools/flow.sh` 共享锁 `/tmp/novaframe-flow.lock`。
4. **禁止用普通 Chrome 或 Playwright 直接打开 `~/Library/Application Support/gflow-cli/profile_*`**（会破坏 `--password-store=basic` 的 cookie 加密导致登录失效）。需要看页面时用 gflow 的 `--browser-visibility headed`。
5. 固定工作项目：`--project <YOUR_FLOW_PROJECT_ID>`，避免每次新建空项目。
6. 每个报错都带 `charged: yes|no|maybe` 字段，汇报时必须如实告知是否扣费。

## 常用命令

```bash
F=scripts/flowvideo/fv.sh
$F credits user                                   # 查 Flow 余额
$F models list                                    # 查看模型、时长与状态

# Nano Banana Pro 出图（不花额度，适合关键帧、概念视觉、封面底图）
$F image t2i "提示词, no text, no logos" --model nano-pro --aspect 16:9 \
   --project <YOUR_FLOW_PROJECT_ID> --out-file assets/flow/<proj>/key01.png

# 报价（不花额度）
$F quote video t2v "提示词" --model omni-1.2-flash --duration 4 --resolution 360p --aspect 16:9 \
   --project <YOUR_FLOW_PROJECT_ID>

# 文生视频 / 图生视频（需用户批准额度后执行；2026-12-05 起用 veo-lite 或 omni-1.2）
$F video t2v "提示词" --model omni-1.2-flash --duration 4 --resolution 360p --aspect 16:9 \
   --project <YOUR_FLOW_PROJECT_ID> --max-credits 30 --out-file assets/flow/<proj>/shot01.mp4
$F video i2v -i first.png "camera slowly pushes in" --model veo-lite --aspect 16:9 \
   --project <YOUR_FLOW_PROJECT_ID> --max-credits 30 --out-file assets/flow/<proj>/shot02.mp4

# 放大到 1080p / 4K
$F data list videos
$F video upscale <media-id> --scale 1080p
```

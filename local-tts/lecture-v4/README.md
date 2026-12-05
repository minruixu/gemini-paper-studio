# 讲课 v4 配音（paper-studio v4 默认）

- 引擎：Google Gemini **gemini-3.8-flash-tts**（云端，经 `paper-studio/tools/gemini_api.py` 走 Vertex，自动记账），预置音色 **Rasalgethi**（男声）；女声备选 Sulafat（`voice-female.json`，整篇测试里误读更多）。
- 风格：中文「导演说明」块写在正文前（全文在 `voice.json` 的 `engine.template`，`template_sha256` 是它的哈希）。3.8 Flash TTS 不支持 system instruction；普通前缀会被念出来，这种块写法实测不会。
- 用法：`paper-studio/tools/tts_v4.py`（不带 `--voice` 就用这里的 `voice.json`）。按 para 整段合成、逐字对齐切句、不变速。
- 读法表：`lexicon.json`（全局，暂时没有条目就不建）或论文目录下 `tts_lexicon.json`：`{"写法": "念法"}`，只改念法不改字幕。
- 来源与选型：`paper-studio/upgrade-v4/voice/报告.md`（四轮盲评 + 客观测量）；样音在 `samples/`（哈希写在各配置的 `sample_sha256`）。
- 选定：2026-11-28，配音实验室（用户授权实验室自己定，评委是 agy 和 Gemini 两个模型，用户没有亲自听）。
- 不克隆任何真人声音；没有参考音频。

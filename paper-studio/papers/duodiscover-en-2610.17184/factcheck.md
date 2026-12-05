# Fact-Check & Provenance Audit (`duodiscover-en-2610.17184`)

All 56 lines (`H01`–`R08`) in `script.json` have been verified against `paper.pdf` / `paper.txt` and the 14/14 provenance-verified records in `facts.curated.json`.

## Verified Key Claims & Numbers
| Line IDs | Claim in Script | Grounded Source in `paper.pdf` | Status |
|---|---|---|---|
| `H01`, `A08` | Autonomous optimization from software to chip architecture | p.1 Abstract: *"DuoDiscover enables autonomous optimization from software to chip architecture."* | Verified |
| `H02`, `A12`, `R05` | CPU microarchitecture (DPC4) evaluations up to 28h; surpasses ArchAgent v2 (+3.82%) and best human BertiGO (+3.52%) with +6.31% overall (1.65x ArchAgent v2's gain in 16.7 days vs >40 days) | p.1 Abstract; p.8 Table 2 (`facts.curated.json` F10, F11) | Verified |
| `A09` | Doubles human expert average speedup on SWE-fficiency (15.02x vs 6.90x) | p.1 Abstract; p.6 Section 3.1 (`facts.curated.json` F05) | Verified |
| `A10`, `R03` | SOL-Exec: 1st on 121/235 kernels, top-3 on 212 (79.74% mean SOL) | p.1 Abstract; p.6 Section 3.1 & Figure 5 (`facts.curated.json` F08) | Verified |
| `A11`, `R04` | vLLM 1.92x and SQLite 1.38x over base code; beats Claude Code across vLLM, FreeToken, SQLite, zstd | p.1 Abstract; p.7 Figure 3; Figures 1, 8, 9 (`facts.curated.json` F09) | Verified |
| `M01`, `G08` | vLLM multi-objective serving: 85 min per true evaluation (~12 evals in 20h); prefill batching decode-step model runs in seconds | p.2 Section 1; p.4 Section 2.2 (`facts.curated.json` F02) | Verified |
| `P01`–`P03` | Program state space `X`, initial state `x0`, true objective `f` with invalid return on correctness failure, cost `c_f`, `N` agents sharing time budget | p.3 Section 2.1 | Verified |
| `G01`–`G07` | Off-the-shelf LLM coding agents, self-selected target `T`, Amdahl ceiling `1/(1-w_T)` (20% -> 1.25x), yardstick `g_T`, ratio `r = c_f/c_g`, 4 yardstick families | p.3–4 Section 2.2; Appendix F.2 Table 15 (`facts.curated.json` F03) | Verified |
| `L01`–`L07` | Fast/slow loops, bottom-up orchestrator (`terminate`, `spawn`, `brief`), 3 spawn modes (`scratch`, `transfer`, `combine`), vLLM trace | p.2 Section 1; p.4 Section 2.3 | Verified |
| `F01`–`F06` | Kendall's `tau = (n_c - n_d)/(n_c + n_d)` over pairs `> 2 sigma_hat * mean`, >=6 distinguishable states, `tau >= 0.5` + permutation test, re-tested after every true eval, vLLM load-sweep rebuild | p.4–5 Section 2.4; Appendix A.1 Eq. (1) (`facts.curated.json` F04) | Verified |
| `R01`–`R02` | Default budget: 8 hours, 4 agents; Table 1 beats all baselines across 6 benchmarks | p.5–6 Section 3 & Table 1 (`facts.curated.json` F05, F07) | Verified |
| `R06` | Yardsticks 22x faster on repos (40s vs 15m) and 53x faster on kernels (16s vs 14m); matches Claude Code's 69.12% in 2.8 hours | p.9 Table 3, Figure 4; Figure 12 (`facts.curated.json` F06, F12) | Verified |
| `R07` | Ablations: adding components raises score, untested yardsticks lower score, removing any orchestration action lowers score | p.9–10 Tables 4–5 | Verified |
| `R08` | Backbone generalization to Antigravity/Gemini 3.8 Flash (Table 6: 12.66x SWE-fficiency, 73.26% SOL); 16-agent fleet reaches 85.96% SOL (Appendix E, Figs 10–11) | p.10 Table 6; p.30 Appendix E (`facts.curated.json` F13, F14) | Verified |

## Strict Language & Tone Compliance
- **Zero CJK characters**: Verified across `facts.curated.json`, `plan.md`, `script.json`, and `factcheck.md`.
- **No exaggerated qualifiers**: No ungrounded superlatives or claims absent from `paper.pdf`.
- **Exact structural parity**: Preserves all 56 line IDs (`H01`–`R08`) and all 10 `scene` tags (`hook`, `title`, `abs`, `mot`, `con`, `ovr`, `prob`, `tgt`, `loop`, `fid`, `res`) from `duodiscover-2610.17184/script-v3.json`.

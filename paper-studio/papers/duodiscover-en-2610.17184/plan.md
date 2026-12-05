# DuoDiscover Full-Length English Explainer Plan (`duodiscover-en-2610.17184`)

## 1. Source Paper
- **Title**: *DuoDiscover: Scaling Autonomous Discovery Beyond the Evaluation Bottleneck*
- **Identifier**: arXiv:2610.17184v1 (2026-10-12)
- **Affiliations**: Google, UC Berkeley, Stanford University
- **Verified Facts**: 14/14 provenance-verified records in `facts.curated.json` (100% pure English, verbatim PDF spans).

## 2. Production Format & Visual Strategy
- **Language**: 100% pure American English across narration, subtitles, on-screen labels, badges, chapter navigation, covers, and tracker metadata (strictly zero CJK characters).
- **Style**: `lecture-v4` (`tempo: 1.0`, `lead: 0.15`), full 12-module architecture replicating `duodiscover-2610.17184/script-v3.json` line IDs (`H01–R08`, 56 lines, 17 spoken paragraphs).
- **Visual Grammar**: Liquid Glass cards, `read()` triple-zoom paper highlights, KaTeX mathematical equations, `GGraph` vector flowcharts, three 3D "Paper as Stage" WebGL chapters (`loops3d`, `fleet`, `vllm`), and a complete 17-board result gallery (`T1..F11`).

## 3. Chapter Breakdown (12 Modules)
1. **Hook & Title (`open`: `H01–H03`)**: Crisp 2-second opening thesis ("Autonomous optimization, from software to chip architecture."), DPC4 microarchitecture headline, and paper title/affiliations.
2. **Full Abstract (`abstract`: `A01–A12`)**: Sentence-by-sentence walkthrough of the evaluation bottleneck, the three mechanisms, and headline results across SWE-fficiency, SOL-Exec, vLLM/SQLite, and CPU microarchitecture.
3. **Motivation (`motivation`: `M01–M03`)**: Concrete 85-minute vLLM evaluation bottleneck (only ~12 evaluations in 20h) and the three obstacles to proxy-guided search.
4. **Contributions (`contrib`: `K01–K03`)**: Synthesis of the three coupled mechanisms spanning software to chip architecture.
5. **Method Overview (`overview`: `O01–O03`)**: Figure 2 split — bottom-up fleet coordination (left) and single-agent fast/slow loops (right).
6. **Problem Formulation (`problem`: `P01–P03`)**: Section 2.1 formalization (`X`, `x0`, true objective `f`, evaluation cost `c_f`, shared wall-clock budget for `N` agents).
7. **Targets & Yardsticks (`targets`: `G01–G08`)**: Section 2.2 worker autonomy, Amdahl's law ceiling `1/(1-w_T)`, speedup ratio `r = c_f/c_g`, rank-sign alignment, four yardstick families, co-discovery, and vLLM prefill batching example.
8. **Fast & Slow Loops 3D (`loops3d`: `L01–L02`)**: 3D Paper-as-Stage WebGL visualization of inner fast loop (`g_T`) and outer slow loop (`f`).
9. **Fleet & Orchestrator 3D (`fleet`: `L03–L06`)**: 3D Paper-as-Stage WebGL visualization of bottom-up coordination (`terminate`, `spawn`, `brief`), three spawn modes (`scratch`, `transfer`, `combine`), and true-eval budget allocation.
10. **vLLM Orchestration Trace 3D (`vllm`: `L07`)**: 3D walkthrough of a real vLLM run showing termination, redirection, and transfer.
11. **Fidelity Test (`fidelity`: `F01–F06`)**: Section 2.4 Kendall's `tau` rank correlation (`> 2 sigma_hat` filter, `tau >= 0.5` validation threshold, reward hacking mitigation, vLLM load-sweep invalidation and rebuild).
12. **Full Results Gallery (`results`: `R01–R08`)**: 17-board visual gallery covering Table 1 (six benchmarks), SOL-Exec/FA4/TPU (Figs 5–7), real systems vLLM/FreeToken/SQLite/zstd (Figs 1, 3, 8, 9), DPC4 chip design (Table 2), yardstick speedups 22–53x & 2.8h efficiency (Table 3, Figs 4, 12), ablations (Tables 4–5), Gemini 3.8 Flash generalization (Table 6), and 16-agent scaling to 85.96% SOL (Figs 10–11).

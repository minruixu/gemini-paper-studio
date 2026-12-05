// Gemini Paper Studio — V2 Showstopper Product Launch Film (< 3 Minutes, Powered by the Google AI Suite)
// Integrates all 6 V2 acts, Lyria music bed, keynote SFX accents, and strictly < 180.0s total duration.
import act1 from './scenes-v2/act1_hook.js';
import act2 from './scenes-v2/act2_ingest_curate.js';
import act3 from './scenes-v2/act3_gemini4_swarm.js';
import act4 from './scenes-v2/act4_3d_climax.js';
import act5 from './scenes-v2/act5_studio_theater.js';
import act6 from './scenes-v2/act6_google_finale.js';

export default async function filmV2(ctx) {
  const { st, p, on, sfx, addLayer } = ctx;

  // Hard gate: strictly < 180.0s total duration (target 165–178s)
  const rawEnd = Number((ctx.duration + 1.4).toFixed(3));
  const duration = Math.min(178.8, rawEnd);

  // Mount all 6 V2 showstopper acts (overlapping crossfades, zero fade-to-black pauses)
  await act1(ctx);
  await act2(ctx);
  await act3(ctx);
  await act4(ctx);
  await act5(ctx);
  await act6(ctx);

  // Keynote SFX accents on Frame 0 & major act handoffs
  sfx(0.0, 'boom_sub', -7);
  sfx(0.04, 'reveal_shimmer', -6);
  const t2 = Math.max(0.5, st('A2_01') - 0.25);
  const t3 = Math.max(1.0, st('A3_01') - 0.25);
  const t4 = Math.max(1.5, st('A4_01') - 0.3);
  const t5 = Math.max(2.0, st('A5_01') - 0.25);
  const t6 = Math.max(2.5, st('A6_01') - 0.3);
  sfx(t2, 'whoosh_soft', -8);
  sfx(t3, 'riser_short', -8);
  sfx(t4 - 0.35, 'riser_short', -7);
  sfx(t4, 'hit_deep', -6);
  sfx(t5, 'whoosh_soft', -8);
  sfx(t6, 'reveal_shimmer', -6);

  // Clean fade-to-obsidian ONLY in the final 0.8s (Frame 0 stays 100% live & radiant)
  const fadeLayer = addLayer('kf-v2-end-fade', 990);
  fadeLayer.style.background = '#080B12';
  fadeLayer.style.pointerEvents = 'none';
  on((t) => {
    const o = p(t, duration - 0.8, duration - 0.05);
    fadeLayer.style.opacity = o.toFixed(3);
  });

  const chapters = [
    { title: 'Act 1 · From Paper to Cinema', t: 0 },
    { title: 'Act 2 · Agentic Resolve & Provenance', t: +t2.toFixed(3) },
    { title: 'Act 3 · Gemini 4 Swarm & Voice Suite', t: +t3.toFixed(3) },
    { title: 'Act 4 · Paper Figures to 3D Stage & 6-Screen Mosaic', t: +t4.toFixed(3) },
    { title: 'Act 5 · Live Studio Theater & Multimodal QC', t: +t5.toFixed(3) },
    { title: 'Act 6 · Powered by the Google AI Suite', t: +t6.toFixed(3) },
  ];

  return {
    duration,
    chapters,
    music: {
      file: 'assets/music/v4/l3_result-lift_pro.mp3',
      db: -15.5,
      fade_in: 0.15,
    },
  };
}

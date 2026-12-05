// Gemini Paper Studio — 3-Minute Product Launch Film (Powered by the Google AI Suite)
// Integrates all 6 acts, Lyria music bed, keynote chapters, and end fade-out.
import act1 from './scenes/act1_hook.js';
import act2 from './scenes/act2_ingest_curate.js';
import act3 from './scenes/act3_gemini4_swarm.js';
import act4 from './scenes/act4_3d_climax.js';
import act5 from './scenes/act5_studio_theater.js';
import act6 from './scenes/act6_google_finale.js';

export default async function film(ctx) {
  const { st, p, on, addLayer, el } = ctx;
  const duration = Number((ctx.duration + 1.4).toFixed(3));

  // Mount all 6 cinematic acts in sequence
  await act1(ctx);
  await act2(ctx);
  await act3(ctx);
  await act4(ctx);
  await act5(ctx);
  await act6(ctx);

  // Smooth fade-to-obsidian ending
  const fadeLayer = addLayer('kf-end-fade', 990);
  fadeLayer.style.background = '#080B12';
  fadeLayer.style.pointerEvents = 'none';
  on((t) => {
    const o = p(t, duration - 1.0, duration - 0.05);
    fadeLayer.style.opacity = o.toFixed(3);
  });

  const chapters = [
    { title: 'Act 1 · From Paper to Cinema', t: 0 },
    { title: 'Act 2 · Agentic Ingest & Provenance', t: +Math.max(0, st('A2_01') - 0.3).toFixed(3) },
    { title: 'Act 3 · Gemini 4 Parallel Swarm & Audio', t: +Math.max(0, st('A3_01') - 0.3).toFixed(3) },
    { title: 'Act 4 · 3D Paper-as-Stage & Results', t: +Math.max(0, st('A4_01') - 0.3).toFixed(3) },
    { title: 'Act 5 · Live Studio Theater & QC', t: +Math.max(0, st('A5_01') - 0.3).toFixed(3) },
    { title: 'Act 6 · Built with Google AI', t: +Math.max(0, st('A6_01') - 0.3).toFixed(3) },
  ];

  return {
    duration,
    chapters,
    music: {
      file: 'assets/music/v4/l3_result-lift_pro.mp3',
      db: -16,
      fade_in: 0.25,
    },
  };
}

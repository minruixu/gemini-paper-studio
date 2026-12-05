// Engine demo (not a film): DuoDiscover v3 plus the new v3 engine components at a few moments, to preview them in context.
//   nice -n 10 node paper-studio/engine/render.mjs --film engine/demo/fx-demo.js --vo ../../papers/duodiscover-2610.17184/vo3 \
//     --stills 196.4,197,206,215 --sheet --out paper-studio/previews/duodiscover-2610.17184/v3/engine/demo/d
import v3 from '../../papers/duodiscover-2610.17184/film-v3.js';
import { chapterCard } from '../glassui.js';
import { lightSweep, glassWipe, ambient } from '../transitions.js';

export default async function demo(ctx) {
  const info = await v3({ ...ctx, base: '/ps/papers/duodiscover-2610.17184' });
  chapterCard(ctx.scr, { num: '§2.2', en: 'Targets &amp; yardsticks', zh: '目标与 yardstick · p.3–4', a: 196.0, dur: 2.1 });
  lightSweep(ctx.scr, { t: 206.0 });
  lightSweep(ctx.scr, { t: 209.0, box: [1190, 160, 680, 360], r: 34, strength: 0.24 });
  glassWipe(ctx.scr, { t: 215.0 });
  ambient(ctx.stage, [[0, 'neutral'], [101.5, 'warm'], [148, 'method'], [387, 'gold']]);
  return info;
}

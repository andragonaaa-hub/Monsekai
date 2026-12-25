// Lazy texture-atlas cache for Monsekai sprites: each species renders a short
// animation loop ONCE into an offscreen strip, then every frame is a single
// textured quad on the GPU (no per-frame procedural gradients/paths).
import { renderMonsekai } from './renderer.js';

const FRAME = 260;
const FRAMES = 8;
const cache = new Map();

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function getMonStrip(species) {
  const eqKey = (species.equipment || []).map((e) => e.id || e.name).join(',');
  const key = `${species.id}|${eqKey}`;
  let rec = cache.get(key);
  if (rec) return rec;

  const canvas = makeCanvas(FRAME * FRAMES, FRAME);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let f = 0; f < FRAMES; f++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(f * FRAME, 0, FRAME, FRAME);
    ctx.clip();
    ctx.translate(f * FRAME, 0);
    renderMonsekai(ctx, species, { time: f * 0.42, width: FRAME, height: FRAME }, { scale: 1 });
    ctx.restore();
  }
  rec = { canvas, frame: FRAME, frames: FRAMES };
  // Bound cache memory (each strip ~2.1MB)
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  cache.set(key, rec);
  return rec;
}

export function monFrameRect(strip, time = 0) {
  const f = Math.floor(Math.abs(time) * 2.4) % strip.frames;
  const u0 = (f * strip.frame) / (strip.frame * strip.frames);
  const u1 = ((f + 1) * strip.frame) / (strip.frame * strip.frames);
  return { u0, v0: 0, u1, v1: 1 };
}

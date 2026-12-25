import { TS, TILE, drawTile } from '../game/tiles.js';

// Build a texture atlas for tiles (static + animation frames) and UI sprites.
// Returns { canvas, rects } where rects[key] = {u0,v0,u1,v1,w,h}
export function buildTileAtlas(tileChars, frames = 4) {
  const keys = [];
  for (const ch of tileChars) {
    const info = TILE[ch] || TILE['.'];
    const animated = ch === '~' || ch === '"' || ch === 'w' || ch === 'L';
    const nFrames = animated ? frames : 1;
    for (let f = 0; f < nFrames; f++) keys.push({ ch, f, nFrames, animated });
  }
  const cols = Math.ceil(Math.sqrt(keys.length));
  const rows = Math.ceil(keys.length / cols);
  const W = cols * TS, H = rows * TS;
  const canvas = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);

  const rects = new Map();
  keys.forEach((k, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const ox = col * TS, oy = row * TS;
    ctx.save();
    ctx.translate(ox - 0 * TS, oy - 0 * TS); // draw at (col,row) tile position
    // drawTile draws at x*TS,y*TS so call with (col,row)
    drawTile(ctx, k.ch, col, row, k.f * 0.35); // time offset per frame
    ctx.restore();
    const key = atlasKey(k.ch, k.f);
    rects.set(key, {
      u0: ox / W, v0: oy / H, u1: (ox + TS) / W, v1: (oy + TS) / H,
      w: TS, h: TS, px: ox, py: oy,
    });
  });

  // default fallback
  if (!rects.has(atlasKey('.', 0))) {
    // shouldn't happen
  }
  return { canvas, rects, width: W, height: H, frames, cols, rows };
}

export function atlasKey(ch, frame = 0) { return `${ch}@${frame}`; }

export function getTileRect(atlas, ch, time = 0) {
  const info = TILE[ch] || TILE['.'];
  const animated = ch === '~' || ch === '"' || ch === 'w' || ch === 'L';
  const frame = animated ? (Math.floor(time * 3) % (atlas.frames || 4)) : 0;
  return atlas.rects.get(atlasKey(ch, frame)) || atlas.rects.get(atlasKey(ch, 0)) || atlas.rects.get(atlasKey('.', 0));
}

// Build sprite atlas for a character (player or npc) from a draw function.
// drawFn(ctx, cx, cy, dir, walkPhaseFrame) draws centered at cx,cy.
export function buildSpriteSheet(drawFn, opts = {}) {
  const fw = opts.fw || 48, fh = opts.fh || 56;
  const dirs = ['down', 'left', 'right', 'up'];
  const walkFrames = opts.walkFrames || 4;
  const cols = walkFrames;
  const rows = dirs.length;
  const W = cols * fw, H = rows * fh;
  const canvas = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  const rects = new Map();
  dirs.forEach((dir, r) => {
    for (let f = 0; f < walkFrames; f++) {
      const ox = f * fw, oy = r * fh;
      ctx.save();
      ctx.translate(ox + fw / 2, oy + fh / 2 + 8);
      drawFn(ctx, 0, 0, dir, f, walkFrames);
      ctx.restore();
      rects.set(`${dir}@${f}`, { u0: ox / W, v0: oy / H, u1: (ox + fw) / W, v1: (oy + fh) / H, w: fw, h: fh });
    }
  });
  return { canvas, rects, width: W, height: H, fw, fh, dirs, walkFrames };
}

export function getSpriteRect(sheet, dir, moving, time) {
  const f = moving ? (Math.floor(time * 10) % sheet.walkFrames) : 0;
  return sheet.rects.get(`${dir}@${f}`) || sheet.rects.get(`down@0`);
}

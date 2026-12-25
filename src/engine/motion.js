// Gerakan sub-pixel halus, partikel eksplosif, dan timeline serangan.
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class SmoothMover {
  constructor(opts = {}) {
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.dir = 'down';
    this.maxSpeed = opts.maxSpeed || 150;
    this.accel = opts.accel || 1100;
    this.friction = opts.friction || 1400;
    this.walkPhase = 0;
    this.stepAccum = 0;
    this.lastStep = 0;
    this.moving = false;
    this.bounds = opts.bounds || { x: -120, y: -70, w: 240, h: 140 };
  }

  update(dt, input) {
    dt = Math.min(dt, 0.05);
    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const mag = Math.hypot(ix, iy);
    if (mag > 0) {
      ix /= mag;
      iy /= mag;
      this.vx += ix * this.accel * dt;
      this.vy += iy * this.accel * dt;
      // Arah dominan untuk animasi 4 arah
      if (Math.abs(ix) > Math.abs(iy)) this.dir = ix > 0 ? 'right' : 'left';
      else if (Math.abs(iy) > 0.05) this.dir = iy > 0 ? 'down' : 'up';
    } else {
      const speed = Math.hypot(this.vx, this.vy);
      const drop = this.friction * dt;
      if (speed <= drop) { this.vx = 0; this.vy = 0; }
      else { this.vx -= (this.vx / speed) * drop; this.vy -= (this.vy / speed) * drop; }
    }

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > this.maxSpeed) {
      this.vx = (this.vx / speed) * this.maxSpeed;
      this.vy = (this.vy / speed) * this.maxSpeed;
    }

    const prevX = this.x;
    const prevY = this.y;
    this.x = clamp(this.x + this.vx * dt, this.bounds.x, this.bounds.x + this.bounds.w);
    this.y = clamp(this.y + this.vy * dt, this.bounds.y, this.bounds.y + this.bounds.h);
    if (this.x !== prevX + this.vx * dt || this.y !== prevY + this.vy * dt) {
      this.vx *= 0.4; this.vy *= 0.4;
    }
    this.moving = speed > 8;

    // Fase langkah berbasis jarak tempuh (bukan waktu) -> tidak selip saat akselerasi
    const traveled = Math.hypot(this.x - prevX, this.y - prevY);
    this.walkPhase += traveled * 0.14;
    this.stepAccum += traveled;
    let stepped = false;
    if (this.stepAccum - this.lastStep > 26) {
      this.lastStep = this.stepAccum;
      stepped = true;
    }
    return { stepped, speed, x: this.x, y: this.y };
  }
}

export class ParticleSystem {
  constructor(max = 260) {
    this.items = [];
    this.max = max;
  }

  spawn(p) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({ life: 1, maxLife: 1, size: 4, drag: 0.96, gravity: 0, ...p });
  }

  burst(x, y, color, count = 34, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + Math.random() * 0.4;
      const sp = (70 + Math.random() * 230) * power;
      this.spawn({
        kind: i % 5 === 0 ? 'shard' : 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        color: i % 4 === 0 ? '#ffffff' : color,
        size: 2 + Math.random() * 5 * power,
        gravity: 180,
        drag: 0.93,
        maxLife: 0.35 + Math.random() * 0.5,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 12,
      });
    }
    this.spawn({ kind: 'ring', x, y, color, size: 10, grow: 340 * power, maxLife: 0.42 });
    this.spawn({ kind: 'ring', x, y, color: '#ffffff', size: 4, grow: 220 * power, maxLife: 0.26 });
  }

  dust(x, y, color = '#c8d4f0') {
    for (let i = 0; i < 4; i++) {
      this.spawn({
        kind: 'dust', x: x + (Math.random() - 0.5) * 18, y,
        vx: (Math.random() - 0.5) * 55, vy: -12 - Math.random() * 35,
        color, size: 2 + Math.random() * 3, gravity: 60,
        drag: 0.92, maxLife: 0.3 + Math.random() * 0.2,
      });
    }
  }

  trail(x, y, color) {
    this.spawn({ kind: 'afterimage', x, y, color, size: 28, maxLife: 0.22, drag: 1 });
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) { this.items.splice(i, 1); continue; }
      if (p.kind === 'ring') { p.size += p.grow * dt; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy *= d;
      if (p.rot !== undefined) p.rot += p.vrot * dt;
    }
  }

  draw(ctx) {
    ctx.save();
    for (const p of this.items) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a;
      if (p.kind === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 5 * a);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.52, 0, 0, TAU);
        ctx.stroke();
      } else if (p.kind === 'afterimage') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * a, p.size * a * 1.3, 0, 0, TAU);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 2.2);
        ctx.restore();
      } else {
        ctx.globalCompositeOperation = p.kind === 'spark' ? 'lighter' : 'source-over';
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.restore();
  }
}

export class AttackFX {
  constructor() { this.t = 0; this.active = false; this.fired = false; this.color = '#ffffff'; }

  trigger(color) {
    this.t = 0;
    this.active = true;
    this.fired = false;
    this.color = color;
  }

  update(dt, particles, origin) {
    if (!this.active) return this.state();
    this.t += Math.min(dt, 0.05);
    const s = this.state();
    if (s.impact > 0 && !this.fired) {
      this.fired = true;
      // Ringan agar FPS tetap stabil di perangkat menengah
      particles.burst(origin.x, origin.y - 18, this.color, 14, 0.9);
      particles.burst(origin.x, origin.y - 18, '#ffffff', 6, 0.55);
    }
    if (this.t >= 0.42) this.active = false;
    return s;
  }

  state() {
    const t = this.t;
    const charge = t < 0.09 ? t / 0.09 : t < 0.16 ? 1 - (t - 0.09) / 0.07 : 0;
    const lunge = t < 0.09 ? -0.25 * (t / 0.09) : t < 0.2 ? (t - 0.09) / 0.11 : t < 0.3 ? 1 - (t - 0.2) / 0.1 : 0;
    const impact = t >= 0.18 && t < 0.36 ? Math.sin(((t - 0.18) / 0.18) * Math.PI) : 0;
    const shake = impact * 4.5;
    return { charge: clamp(charge, 0, 1), lunge: clamp(lunge, -0.4, 1), impact, shake };
  }
}

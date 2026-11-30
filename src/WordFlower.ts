export const MEMORIES = [
  'صبح جمعه', 'نان تازه', 'خانهٔ بالشی', 'باران روی شیروانی', 'دست‌های مادر', 'برف اول',
  'دوچرخه‌سواری', 'رادیوی آشپزخانه', 'قطار شب', 'کیک لیمویی', 'نامه‌های قدیمی', 'غبار تابستان',
  'کرم شب‌تاب', 'قایم‌باشک', 'جوراب گرم', 'شیشهٔ دریا', 'چراغ ایوان', 'زمزمه',
  'شمع تولد', 'چمن خیس', 'نوار کاست', 'پیاده‌روی بلند', 'هستهٔ گیلاس', 'مادربزرگ',
  'غروب آرام', 'قایق کاغذی', 'مربای چسبناک', 'لالایی', 'شیر خنک', 'پنجرهٔ باز',
  'کارت کتابخانه', 'رعد و برق', 'بوسهٔ اول', 'سفر جاده‌ای', 'نان برشته', 'خزه',
  'گل مینا', 'شب‌نشینی', 'باغچه', 'گِل‌بازی', 'ملحفهٔ تمیز', 'عکس‌های کهنه',
  'رقص آرام', 'بخار چای', 'بادبادک', 'آغوش', 'خنده', 'آشپزی',
  'خانه', 'پتو', 'ترانه', 'ستاره', 'مهربانی', 'کرسی',
  'کودکی', 'یادگاری', 'کنار هم', 'دستور غذا', 'خانواده',
];

const WORDS = Array.from(
  new Set(MEMORIES.flatMap((m) => m.split(' ')).filter((w) => /^[؀-ۿ‌]{3,}$/.test(w))),
);

const FONT = '"Waw", Tahoma, sans-serif';
const CREAM = 'rgb(239, 233, 196)';
const LIME = 'rgb(214, 240, 107)';
const TARGET_WORD = 'رَوَند';

export interface FlowerState {
  bloom: number;
  scatter: number;
  morph: number;
}

interface Point {
  x: number;
  y: number;
}

/** A position in flower units: origin at the root, y up, 1 = the flower scale. */
interface Anchor extends Point {
  angle: number;
}

type Shape =
  | { kind: 'fixed'; x: number; y: number; angle: number }
  | { kind: 'petal'; petal: number; u: number; v: number };

interface Particle {
  text: string;
  size: number;
  alpha: number;
  user: boolean;
  shape: Shape;
  delay: number;
  phase: number;
  driftX: number;
  lift: number;
  /** Position in the morph point pool, 0 to 1, stable across resizes. */
  pick: number;
  mx: number;
  my: number;
  mDelay: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  scale: number;
}

type Curve = [Point, Point, Point, Point];

const pt = (x: number, y: number): Point => ({ x, y });

const STEM: Curve = [pt(0, 0), pt(-0.035, 0.24), pt(0.045, 0.46), pt(0.005, 0.7)];
const BUD_STALK: Curve = [pt(0.008, 0.27), pt(0.09, 0.52), pt(0.28, 0.6), pt(0.31, 0.47)];
const BLADES: { curve: Curve; width: number }[] = [
  { curve: [pt(-0.01, 0.01), pt(-0.07, 0.24), pt(-0.19, 0.4), pt(-0.39, 0.41)], width: 0.052 },
  { curve: [pt(0.01, 0.01), pt(0.08, 0.17), pt(0.2, 0.27), pt(0.36, 0.24)], width: 0.044 },
];
const HEAD = pt(0.005, 0.72);
/** Open angles in radians, clockwise from straight up. */
const PETALS = [-30, 30, -90, 90, -150, 150].map((d) => (d * Math.PI) / 180);
const PETAL_LENGTH = 0.3;
const PETAL_WIDTH = 0.095;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const choose = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** Keeps text from reading upside down. */
function upright(angle: number) {
  let a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (a > Math.PI / 2) a -= Math.PI;
  if (a < -Math.PI / 2) a += Math.PI;
  return a;
}

/** Point and screen-space angle on a cubic curve. */
function onCurve([a, b, c, d]: Curve, t: number): Anchor {
  const s = 1 - t;
  const at = (k: 'x' | 'y') =>
    s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k];
  const slope = (k: 'x' | 'y') =>
    3 * s * s * (b[k] - a[k]) + 6 * s * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
  return { x: at('x'), y: at('y'), angle: Math.atan2(-slope('y'), slope('x')) };
}

function petalAnchor(petal: number, u: number, v: number, bloom: number): Anchor {
  const open = ease(clamp(bloom));
  const angle = PETALS[petal] * lerp(0.08, 1, open);
  const along = 0.025 + u * PETAL_LENGTH * lerp(0.86, 1, open);
  const half = PETAL_WIDTH * lerp(0.38, 1, open) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.8);
  const across = v * half;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  // Seen slightly from the side once open, so the head is a touch flatter than it is wide.
  const squash = lerp(1, 0.86, open);
  return {
    x: HEAD.x + sin * along + cos * across,
    y: HEAD.y + (cos * along - sin * across) * squash,
    angle: upright(angle - Math.PI / 2 + v * 0.22),
  };
}

let made = 0;

function makeParticle(text: string, size: number, alpha: number, shape: Shape, user = false): Particle {
  const height = shape.kind === 'fixed' ? shape.y : petalAnchor(shape.petal, shape.u, shape.v, 0.5).y;
  return {
    text,
    size,
    alpha,
    user,
    shape,
    delay: clamp(height) * 1.6 + Math.random() * 0.35,
    phase: Math.random() * Math.PI * 2,
    driftX: rand(-1, 1),
    lift: rand(0.2, 1),
    // A golden-ratio sequence covers the letters evenly, without random clumps.
    pick: (++made * 0.6180339887) % 1,
    mx: 0,
    my: 0,
    mDelay: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    scale: 1,
  };
}

function build(density: number): Particle[] {
  const list: Particle[] = [];
  const n = (base: number) => Math.round(base * density);
  const fixed = (text: string, size: number, alpha: number, x: number, y: number, angle: number) =>
    list.push(makeParticle(text, size, alpha, { kind: 'fixed', x, y, angle: upright(angle) }));

  // Stem and bud stalk: single words running along the curve.
  for (const [curve, count] of [[STEM, n(70)], [BUD_STALK, n(34)]] as const) {
    for (let i = 0; i < count; i++) {
      const a = onCurve(curve, (i + Math.random() * 0.6) / count);
      fixed(choose(WORDS), choose([9, 10, 11]), rand(0.55, 0.95), a.x + rand(-0.006, 0.006), a.y, a.angle);
    }
  }

  // Blades: a bright midrib, two edges, and a loose fill.
  for (const { curve, width } of BLADES) {
    const count = n(96);
    for (let i = 0; i < count; i++) {
      const t = (i + Math.random()) / count;
      const a = onCurve(curve, t);
      const lane = i % 3 === 0 ? 0 : i % 3 === 1 ? choose([-1, 1]) : rand(-0.85, 0.85);
      const off = lane * width * Math.sin(Math.PI * clamp(t, 0.03, 0.97));
      fixed(
        choose(WORDS),
        choose([9, 10, 11]),
        lane === 0 ? rand(0.75, 1) : rand(0.4, 0.8),
        a.x + Math.sin(a.angle) * off,
        a.y + Math.cos(a.angle) * off,
        a.angle + lane * 0.18,
      );
    }
  }

  // Drooping side bud: a teardrop hanging from the end of the stalk.
  const tip = BUD_STALK[3];
  for (let i = 0, count = n(56); i < count; i++) {
    const u = Math.sqrt((i + Math.random()) / count);
    const v = rand(-1, 1);
    const half = 0.048 * Math.sin(Math.PI * clamp(u * 0.9 + 0.05));
    fixed(
      Math.random() < 0.7 ? choose(WORDS) : choose(MEMORIES),
      choose([8, 9, 10]),
      rand(0.55, 1),
      tip.x + u * 0.025 + v * half,
      tip.y + 0.012 - u * 0.125,
      Math.PI / 2 - 0.2 + v * 0.35,
    );
  }

  // Six petals: an outline that holds the shape, then a mixed fill.
  PETALS.forEach((_, petal) => {
    const count = n(78);
    const edge = Math.round(count * 0.4);
    for (let i = 0; i < count; i++) {
      const onEdge = i < edge;
      const u = onEdge ? (i + 0.5) / edge : rand(0.08, 0.94);
      const v = onEdge ? (i % 2 ? 1 : -1) * rand(0.9, 1) : rand(-0.78, 0.78);
      const phrase = !onEdge && Math.random() < 0.45;
      list.push(
        makeParticle(
          phrase ? choose(MEMORIES) : choose(WORDS),
          phrase ? choose([10, 11, 13]) : choose([9, 10, 12]),
          onEdge ? rand(0.75, 1) : rand(0.45, 0.95),
          { kind: 'petal', petal, u, v },
        ),
      );
    }
  });

  // Centre.
  for (let i = 0, count = n(58); i < count; i++) {
    const r = 0.056 * Math.sqrt((i + 0.5) / count);
    const turn = i * 2.39996;
    fixed(
      Math.random() < 0.3 ? choose(MEMORIES) : choose(WORDS),
      choose([8, 9, 11]),
      rand(0.8, 1),
      HEAD.x + Math.cos(turn) * r,
      HEAD.y + Math.sin(turn) * r * 0.85,
      rand(-0.5, 0.5),
    );
  }

  return list;
}

export class WordFlower {
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private cache = new Map<string, HTMLCanvasElement>();
  private morphPoints: Point[] = [];
  private shocks: { x: number; y: number; born: number }[] = [];
  private pointer = { x: 0, y: 0, active: false };
  private state: FlowerState = { bloom: 0.5, scatter: 0, morph: 0 };
  private width = 0;
  private height = 0;
  private dpr = 1;
  private fontScale = 1;
  private density = 0;
  private unit = 0;
  private root = pt(0, 0);
  private time = 0;
  private last = 0;
  private frame = 0;
  private isStatic = false;
  private needsDraw = true;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
  }

  get count() {
    return this.particles.length;
  }

  /** Rebuilds for a new stage size. `force` redoes it at the same size, e.g. for a late font. */
  resize(width: number, height: number, force = false) {
    if (width < 1 || height < 1) return;
    // An unchanged size must not snap memories that are still flying in.
    if (!force && width === this.width && height === this.height) return;
    const narrow = width < 700;
    this.width = width;
    this.height = height;
    const dprMax = Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 2);
    this.dpr = Math.max(1, Math.min(dprMax, Math.sqrt(4.2e6 / (width * height))));
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.root = pt((narrow ? 0.48 : 0.46) * width, 0.99 * height);
    this.unit = Math.min(height * 0.78, width * (narrow ? 1.25 : 0.95));
    this.fontScale = clamp(this.unit / 700, narrow ? 0.55 : 0.7, 1.4);
    this.cache.clear();
    this.computeMorphTargets();

    const density = narrow ? 0.6 : 1;
    if (density !== this.density) {
      this.density = density;
      this.particles = [...build(density), ...this.particles.filter((p) => p.user)];
    }
    for (const p of this.particles) {
      this.assignMorph(p);
      this.snap(p);
    }
    this.needsDraw = true;
    this.draw();
  }

  setState(state: FlowerState) {
    this.state = state;
    this.needsDraw = true;
  }

  setStatic(value: boolean) {
    this.isStatic = value;
    this.needsDraw = true;
  }

  setPointer(x: number, y: number, active: boolean) {
    this.pointer = { x, y, active };
    this.needsDraw = true;
  }

  burst(x: number, y: number) {
    this.shocks.push({ x, y, born: this.time });
    this.needsDraw = true;
  }

  /** Adds a visitor's memory to a petal. It flies there from `from`. */
  plant(text: string, from: Point) {
    const p = makeParticle(
      text.slice(0, 40),
      14,
      1,
      { kind: 'petal', petal: Math.floor(Math.random() * PETALS.length), u: rand(0.3, 0.85), v: rand(-0.6, 0.6) },
      true,
    );
    // A negative delay skips the intro fade: a planted word is visible at once.
    p.delay = -1;
    this.assignMorph(p);
    p.x = from.x;
    p.y = from.y;
    p.vy = -8;
    this.particles.push(p);
    this.needsDraw = true;
  }

  play() {
    if (this.frame) return;
    this.last = performance.now();
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      const dt = clamp((now - this.last) / 1000, 0, 0.05);
      this.last = now;
      this.time += dt;
      if (this.isStatic && !this.needsDraw) return;
      this.step(dt);
      this.draw();
    };
    this.frame = requestAnimationFrame(tick);
  }

  pause() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  dispose() {
    this.pause();
    this.cache.clear();
    this.particles = [];
  }

  private computeMorphTargets() {
    const w = Math.round(this.width);
    const h = Math.round(this.height);
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    this.morphPoints = [];
    if (!ctx) return;

    ctx.direction = 'rtl';
    ctx.font = `600 100px ${FONT}`;
    const share = w < 700 ? 0.92 : 0.8;
    const size = Math.min((100 * w * share) / ctx.measureText(TARGET_WORD).width, h * 0.5);
    ctx.font = `600 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TARGET_WORD, w / 2, h * 0.47);
    // A little extra weight so the strokes can hold whole words.
    // Narrow stages skip it: there the extra weight closes the counters.
    if (w >= 700) {
      ctx.lineWidth = size * 0.014;
      ctx.strokeText(TARGET_WORD, w / 2, h * 0.47);
    }

    const data = ctx.getImageData(0, 0, w, h).data;
    const gap = w < 700 ? 1 : 3;
    for (let y = 0; y < h; y += gap) {
      for (let x = 0; x < w; x += gap) {
        if (data[(y * w + x) * 4 + 3] > 140) this.morphPoints.push({ x, y });
      }
    }
  }

  private assignMorph(p: Particle) {
    const pool = this.morphPoints;
    const point = pool.length
      ? pool[Math.floor(p.pick * pool.length)]
      : { x: this.width / 2, y: this.height / 2 };
    p.mx = point.x;
    p.my = point.y;
    p.mDelay = (point.x / this.width) * 0.45;
  }

  /** Where a particle wants to be right now, in stage pixels. */
  private target(p: Particle) {
    const { bloom, scatter, morph } = this.state;
    const still = this.isStatic;
    const a =
      p.shape.kind === 'petal'
        ? petalAnchor(p.shape.petal, p.shape.u, p.shape.v, bloom)
        : p.shape;

    // Mirrored for the right-to-left layout: the bud leans away from the headline.
    let x = this.root.x - a.x * this.unit;
    let y = this.root.y - a.y * this.unit;
    let rot = -a.angle;

    if (!still) {
      const sway = a.y * a.y;
      x += Math.sin(this.time * 0.8 + a.y * 2.4) * sway * 7 + Math.sin(this.time * 1.3 + p.phase) * 0.8;
      y += Math.cos(this.time * 1.1 + p.phase) * 0.8;

      const s = scatter * (1 - morph);
      if (s > 0) {
        x += s * (p.driftX * this.width * 0.24 + Math.sin(this.time * 0.7 + p.phase) * 26);
        y -= s * (p.lift * this.height * 0.34 + Math.cos(this.time * 0.9 + p.phase) * 18);
        rot += s * Math.sin(this.time * 0.5 + p.phase) * 0.7;
      }
    }

    const m = still ? (morph > 0.5 ? 1 : 0) : ease(clamp((morph - p.mDelay) / 0.55));
    const shrink = still ? m : morph;
    return {
      x: lerp(x, p.mx, m),
      y: lerp(y, p.my, m),
      rot: lerp(rot, 0, m),
      scale: 1 - shrink * (p.user ? 0.25 : 0.5),
    };
  }

  private snap(p: Particle) {
    const t = this.target(p);
    p.x = t.x;
    p.y = t.y;
    p.rot = t.rot;
    p.scale = t.scale;
    p.vx = 0;
    p.vy = 0;
  }

  private step(dt: number) {
    if (this.isStatic) {
      for (const p of this.particles) this.snap(p);
      return;
    }
    const k = dt * 60;
    const damping = Math.pow(0.8, k);
    const radius = Math.max(70, Math.min(this.width, this.height) * 0.12);
    this.shocks = this.shocks.filter((s) => this.time - s.born < 1.2);

    for (const p of this.particles) {
      const t = this.target(p);
      let ax = (t.x - p.x) * 0.035;
      let ay = (t.y - p.y) * 0.035;

      if (this.pointer.active) {
        const dx = p.x - this.pointer.x;
        const dy = p.y - this.pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < radius && d > 0.01) {
          const f = (1 - d / radius) ** 2 * 4.5;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }

      for (const s of this.shocks) {
        const age = this.time - s.born;
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const d = Math.hypot(dx, dy);
        const gap = Math.abs(d - age * 900);
        if (gap < 70 && d > 0.01) {
          const f = (1 - gap / 70) * (1 - age / 1.2) * 4;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }

      p.vx = (p.vx + ax * k) * damping;
      p.vy = (p.vy + ay * k) * damping;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.rot = t.rot;
      p.scale = t.scale;
    }
  }

  private sprite(p: Particle) {
    const key = `${p.user ? 1 : 0}|${p.size}|${p.text}`;
    let bitmap = this.cache.get(key);
    if (bitmap) return bitmap;

    const px = p.size * this.fontScale * this.dpr;
    const font = `${px}px ${FONT}`;
    bitmap = document.createElement('canvas');
    const ctx = bitmap.getContext('2d');
    if (!ctx) return bitmap;
    ctx.font = font;
    bitmap.width = Math.ceil(ctx.measureText(p.text).width + px * 0.3);
    bitmap.height = Math.ceil(px * 1.4);
    // Resizing a canvas resets its context state.
    ctx.font = font;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.user ? LIME : CREAM;
    ctx.fillText(p.text, bitmap.width / 2, bitmap.height / 2);
    this.cache.set(key, bitmap);
    return bitmap;
  }

  private draw() {
    const { ctx, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Phones grow the flower faster, so the page feels ready sooner.
    const introSpeed = this.width < 700 ? 2.5 : 1;

    for (const p of this.particles) {
      const grow = this.isStatic || p.delay < 0 ? 1 : clamp((this.time * introSpeed - p.delay) / 0.9);
      if (grow <= 0) continue;
      const bitmap = this.sprite(p);
      const cos = Math.cos(p.rot) * p.scale;
      const sin = Math.sin(p.rot) * p.scale;
      ctx.globalAlpha = lerp(p.alpha, 1, this.state.morph) * grow;
      ctx.setTransform(cos, sin, -sin, cos, p.x * dpr, p.y * dpr);
      ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    }

    ctx.globalAlpha = 1;
    this.needsDraw = false;
  }
}

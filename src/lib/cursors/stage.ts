/**
 * "Transparent cursors", from ozzyx.xyz: every click was always a tiny machine. This folder is
 * that code. Its motion, timing, sizes and colours are as they were written. Added here: the page
 * says where each toy sits (resize), and a dark page (uDark in shaders.ts).
 */
import { Program, loadTexture } from "./gl";
import { type Affine, ID, type Rect, type Vec2, bounds, invert, mul, move } from "./math";
import { LOOP, type Painter, type Part, type Rig, type SandState, createRigs } from "./rigs";
import { QUAD_VS, SAND_FS, SHADOW_FS, SPRITE_FS } from "./shaders";

const FILES = ["body", "parts", "mask", "mask2", "shadow"] as const;
const BODY = 0, PARTS = 1, MASK = 2, MASK2 = 3, SHADOW = 4;
const STEP = 1 / 240;
/** Seconds everything stands still on screen before the first toy plays. */
const HOLD = 1;
const mat = (m: Affine) => [m[0], m[1], 0, m[2], m[3], 0, m[4], m[5], 1];
const EVERYWHERE: Rect = [-1e5, -1e5, 1e5, 1e5];
const RED = [1, 0, 0, 0], GREEN = [0, 1, 0, 0], BLUE = [0, 0, 1, 0];

/** Where a toy's centre sits (css px), its tap area, and css px per photo px. */
export type Box = { x: number; y: number; w: number; h: number; k: number };

/** Photo px a toy's cell is wide, shadow and all */
export const CELL = 500;

export class Stage {
  readonly rigs: Rig[] = createRigs();
  private raf = 0;
  private last = 0;
  private time = 0;
  private debt = 0;
  private boxes: (Box | null)[] = [];
  private css: Vec2 = [1, 1];
  private progs!: { shadow: Program; sprite: Program; sand: Program };
  private dead = false;
  calm = false;
  /** The page is black */
  dark = false;
  /** Fewer pixels, for a computer that can't keep up */
  private sharp = 2;
  private slow = 0;
  /** Called after each picture, while there's still something to copy */
  painted?: () => void;
  private hold = 0;

  private constructor(private canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext) {}

  static async create(canvas: HTMLCanvasElement, signal: AbortSignal, calm: boolean) {
    const gl = canvas.getContext("webgl2", {
      alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    const s = new Stage(canvas, gl);
    const uploads = await Promise.all(FILES.map((f) => loadTexture(gl, `/craft/cursors/${f}.webp`)));
    if (signal.aborted) return null;
    s.setup(uploads);
    if (!calm) s.cueUp();
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); s.stop(); }, { signal });
    canvas.addEventListener("webglcontextrestored", async () => {
      const again = await Promise.all(FILES.map((f) => loadTexture(gl, `/craft/cursors/${f}.webp`)));
      if (signal.aborted) return;
      s.setup(again);
      s.start();
    }, { signal });
    return s;
  }

  private setup(uploads: (() => WebGLTexture)[]) {
    const { gl } = this;
    uploads.forEach((up, i) => { gl.activeTexture(gl.TEXTURE0 + i); up(); });
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    this.progs = {
      shadow: new Program(gl, QUAD_VS, SHADOW_FS, { uShadow: SHADOW, uMask: MASK }),
      sprite: new Program(gl, QUAD_VS, SPRITE_FS, { uTex: BODY, uMask: MASK, uKeep: MASK2 }),
      sand: new Program(gl, QUAD_VS, SAND_FS, { uGlass: MASK2, uBody: BODY }),
    };
  }

  /** Skips ahead to the still moment of the loop, so the page opens at rest. */
  private cueUp() {
    this.advance(LOOP);
    for (let i = 0; i < LOOP / STEP && !this.rigs.every((r) => r.resting); i++) this.advance(STEP);
    this.debt = 0;
    this.hold = HOLD;
  }

  /** Where each toy sits is the page's business: null for one that isn't on show */
  resize(w: number, h: number, boxes: (Box | null)[]) {
    const dpr = Math.min(window.devicePixelRatio || 1, this.sharp);
    this.css = [w, h];
    this.boxes = boxes;
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
      this.gl.viewport(0, 0, cw, ch);
    }
    if (this.progs) this.paint();
  }

  /** css px inside cell i → photo px */
  aim(i: number, x: number, y: number) {
    const b = this.boxes[i], r = this.rigs[i];
    if (b) r.pointer = [r.centre[0] + (x - b.x) / b.k, r.centre[1] + (y - b.y) / b.k];
  }

  start() {
    if (this.raf || this.dead) return;
    this.last = 0;
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0;
      this.slow = dt > 0.045 ? this.slow + 1 : Math.max(0, this.slow - 1);
      if (this.slow > 24 && this.sharp > 0.75) {
        this.sharp = Math.max(0.75, Math.min(this.sharp, window.devicePixelRatio) / 1.4);
        this.slow = 0;
        this.resize(...this.css, this.boxes);
      }
      this.last = now;
      if (this.hold > 0) this.hold -= dt;
      else this.advance(dt);
      this.paint();
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  dispose() {
    this.dead = true;
    this.stop();
  }

  advance(dt: number) {
    this.debt += dt;
    while (this.debt >= STEP) {
      this.debt -= STEP;
      this.time += STEP;
      for (const r of this.rigs) {
        if (!this.calm) r.idle(this.time);
        r.step(STEP, this.time, this.calm);
      }
    }
  }

  private paint() {
    const { gl } = this;
    if (gl.isContextLost()) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const shown = this.rigs.flatMap((r, i) => (this.boxes[i] ? [[r, this.view(r, this.boxes[i]!)] as const] : []));
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // every shadow lands on the page, never on a neighbouring toy
    for (const [r, view] of shown) this.paintShadow(r, view);
    for (const [r, view] of shown) this.paintRig(r, view);
    this.painted?.();
  }

  private view(r: Rig, b: Box) {
    const [w, h] = this.css;
    return [
      (2 * b.k) / w, (-2 * b.k) / h,
      (2 * (b.x - r.centre[0] * b.k)) / w - 1, 1 - (2 * (b.y - r.centre[1] * b.k)) / h,
    ];
  }

  private pose(r: Rig) {
    const l = r.lift.x;
    const arc = Math.sin(Math.min(Math.PI, Math.max(0, r.spin)));
    const z = r.zoom.x;
    return { l: l + (z - 1) * 9, arc, full: z * (1 + 0.035 * l) + 0.05 * arc };
  }

  private squash(r: Rig) {
    return [1 - 0.6 * r.stretch.x, 1 + r.stretch.x];
  }

  private paintShadow(r: Rig, uView: number[]) {
    const { shadow } = this.progs, c = r.centre, { l, arc, full } = this.pose(r);
    const live = Math.min(1, arc * 2.2);
    shadow.draw({
      uView, uTilt: [0, 0, 0, 0], uStretch: [1, 1], uPose: [c[0], c[1], 1, 0], uCell: r.cell,
      uRect: [r.cell[0] - 60, r.cell[1] - 60, r.cell[2] + 60, r.cell[3] + 60],
      uCast: [r.x.x + 7 * l, r.y.x + 9 * l, r.zoom.x * (1 + 0.03 * l), Math.min(1, 1 - 0.12 * l) * (1 - live)],
      uCastTurn: r.turnBy.x + (r.spin > Math.PI / 2 ? r.spin - Math.PI : r.spin), uCastStretch: this.squash(r),
      uLive: [0, 0, 0, 0],
    });
    if (live > 0.001) {
      // the shadow quad itself must not rotate; only the silhouette inside it does
      this.liveShadow(r, uView, live, full);
    }
  }

  private paintRig(r: Rig, uView: number[]) {
    const { sprite, sand } = this.progs, c = r.centre, { l, full } = this.pose(r);
    const uTilt = [r.tiltX.x, r.tiltY.x, r.x.x - 2 * l, r.y.x - 5 * l];
    const uStretch = this.squash(r);
    const pose = (spin: number) => ({ uPose: [c[0], c[1], full, spin + r.turnBy.x], uTilt, uStretch, uView });
    const base = {
      uSoft: [0, 0, 0, 0], uSheen: [0, 0, 0, 0], uBlend: [0, 0], uMix: 0, uInvB: mat(ID), uClip: EVERYWHERE, uAlpha: 1, uDark: 0,
    };
    const painter: Painter = {
      body: (spin = 0, alpha = 1) => sprite.draw({
        ...pose(spin), ...base, uTex: BODY, uMask: MASK, uChannel: RED, uAlpha: alpha, uDark: this.dark ? 1 : 0,
        uRect: r.cell, uSrc: r.cell, uInv: mat(ID),
        uSheen: [(r.pointer[0] - c[0]) * 0.9, Math.max(0, l) * 0.55, c[0], c[1]],
      }),
      part: (p: Part, spin = 0, alpha = 1) => {
        const at = p.at ?? ID;
        let rect = bounds(p.src, at);
        if (p.to) {
          const q = bounds(p.src, p.to.at);
          rect = [Math.min(rect[0], q[0]), Math.min(rect[1], q[1]), Math.max(rect[2], q[2]), Math.max(rect[3], q[3])];
        }
        const u = {
          ...pose(spin), ...base, uTex: PARTS, uMask: p.mask === "c" ? MASK2 : MASK,
          uChannel: p.mask === "c" ? RED : p.mask === "g" ? GREEN : BLUE,
          uAlpha: alpha * (p.alpha ?? 1), uSrc: p.src, uClip: p.clip ?? EVERYWHERE,
        };
        if (p.shadow) {
          const cast = mul(move(p.shadow.x, p.shadow.y), at);
          const s = bounds(p.src, cast);
          sprite.draw({
            ...u, uRect: [s[0] - 8, s[1] - 8, s[2] + 8, s[3] + 8], uInv: mat(invert(cast)),
            uSoft: [0.08, 0.05, 0.08, p.shadow.a],
          });
        }
        sprite.draw({
          ...u, uRect: rect, uInv: mat(invert(at)),
          ...(p.fade ? { uInvB: mat(invert(p.fade.at)), uMix: p.fade.w } : null),
          ...(p.to ? { uInvB: mat(invert(p.to.at)), uBlend: p.to.y } : null),
        });
      },
      sand: (s: SandState, spin: number) => sand.draw({
        ...pose(spin), uRect: [1156, 602, 1362, 884],
        uGravity: s.gravity, uHi: s.hi, uLo: s.lo, uScroll: s.scroll, uStream: s.stream, uAlpha: s.alpha,
      }),
    };
    r.paint(painter);
  }

  private liveShadow(r: Rig, uView: number[], strength: number, scale: number) {
    const c = r.centre;
    // spin/scale travel in uLiveSpin so the quad stays put
    this.progs.shadow.draw({
      uView, uTilt: [0, 0, 0, 0], uStretch: [1, 1], uPose: [c[0], c[1], 1, 0],
      uRect: [c[0] - 300, c[1] - 300, c[0] + 300, c[1] + 300], uCell: r.cell,
      uCast: [0, 0, 1, 0], uCastStretch: [1, 1], uLive: [0.86, 0.56, 0.66, strength], uLiveSpin: [r.spin + r.turnBy.x, scale],
    });
  }
}

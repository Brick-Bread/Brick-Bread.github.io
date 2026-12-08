// The live map: one fullscreen TSL node shader on Three's WebGPURenderer
// (WebGPU where available, WebGL 2 backend otherwise). Renders only on change.
import * as THREE from "three/webgpu";
import {
  Fn, uniform, vec2, vec3, vec4, float, color, floor, fract, abs, max, dot, select, mix, exp,
  smoothstep, fwidth, screenUV, dFdx, dFdy, normalize, mod, round, sin, clamp,
} from "three/tsl";
import { MAP } from "./noise";

type Node = any;

// --- Ashima 2D simplex noise, mirrored from noise.ts ---
const mod289 = (x: Node) => x.sub(floor(x.mul(1 / 289)).mul(289));
const permute = (x: Node) => mod289(x.mul(34).add(1).mul(x));

const snoise = Fn(([v]: [Node]) => {
  const C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  const i = floor(v.add(dot(v, C.yy))).toVar();
  const x0 = v.sub(i).add(dot(i, C.xx)).toVar();
  const i1 = select(x0.x.greaterThan(x0.y), vec2(1, 0), vec2(0, 1));
  const x1 = x0.add(C.xx).sub(i1);
  const x2 = x0.add(C.zz);
  const im = mod289(i);
  const p = permute(permute(im.y.add(vec3(0, i1.y, 1))).add(im.x).add(vec3(0, i1.x, 1)));
  const m = max(float(0.5).sub(vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2))), 0).toVar();
  m.assign(m.mul(m));
  m.assign(m.mul(m));
  const x = fract(p.mul(C.www)).mul(2).sub(1);
  const h = abs(x).sub(0.5);
  const ox = floor(x.add(0.5));
  const a0 = x.sub(ox);
  m.mulAssign(float(1.79284291400159).sub(a0.mul(a0).add(h.mul(h)).mul(0.85373472095314)));
  const g = vec3(a0.x.mul(x0.x).add(h.x.mul(x0.y)), a0.y.mul(x1.x).add(h.y.mul(x1.y)), a0.z.mul(x2.x).add(h.z.mul(x2.y)));
  return dot(m, g).mul(130);
});

const field = Fn(([p, off]: [Node, Node]) => {
  const h = float(0).toVar();
  let f = 1;
  for (let o = 0; o < MAP.octaves; o++) {
    h.addAssign(snoise(p.mul(f).add(off).add(vec2(o * MAP.octShift[0], o * MAP.octShift[1]))).mul(MAP.amps[o]));
    f *= 2;
  }
  return h;
});

export type MapApi = Awaited<ReturnType<typeof createMap>>;

export async function createMap(host: HTMLElement, off: [number, number]) {
  const canvas = document.createElement("canvas");
  host.append(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false });
  await renderer.init();
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);

  const u = {
    res: uniform(new THREE.Vector2(innerWidth, innerHeight)),
    scroll: uniform(0),
    offA: uniform(new THREE.Vector2(...off)),
    offB: uniform(new THREE.Vector2(...off)),
    mix: uniform(0),
    pointer: uniform(new THREE.Vector2(-9999, -9999)),
    lift: uniform(0),
    reveal: uniform(1),
  };

  const shader = Fn(() => {
    const page = vec2(screenUV.x, screenUV.y).mul(u.res).add(vec2(0, u.scroll));
    const p = page.div(MAP.scale);
    const hA = field(p, u.offA);
    const hB = field(p, u.offB);
    const d = page.sub(u.pointer);
    const h = mix(hA, hB, u.mix).add(u.lift.mul(exp(dot(d, d).div(-MAP.liftRadius * MAP.liftRadius)))).toVar();

    const t = h.div(MAP.interval);
    const fw = max(fwidth(t), 1e-4);
    const dist = abs(fract(t.add(0.5)).sub(0.5));
    const isIdx = abs(mod(round(t), 5)).lessThan(0.5);
    const water = h.lessThan(MAP.water);
    const halfW = select(water, 0.45, select(isIdx, 0.95, 0.5));
    const line = float(1).sub(smoothstep(fw.mul(halfW), fw.mul(halfW.add(1)), dist));

    // land rises out of the sea during the reveal
    const front = mix(float(MAP.water - 0.5), float(1.4), u.reveal);
    const vis = smoothstep(front, front.sub(0.12), h);

    // shoreline
    const ds = abs(h.sub(MAP.water)).div(max(fwidth(h), 1e-5));
    const shore = float(1).sub(smoothstep(0.9, 2.0, ds)).mul(smoothstep(MAP.water - 0.5, MAP.water - 0.38, front));

    // relief shading from screen-space slope
    const k = 260;
    const n = normalize(vec3(dFdx(h).mul(-k), dFdy(h).mul(k), 1));
    const shade = clamp(dot(n, normalize(vec3(-0.6, 0.7, 0.9))), 0, 1);

    // survey grid every 240 px
    const gq = abs(fract(page.div(240).add(0.5)).sub(0.5)).mul(240);
    const grid = float(1).sub(smoothstep(0.4, 1.2, gq.x)).max(float(1).sub(smoothstep(0.4, 1.2, gq.y)));

    const paper = color(0xf3eee2);
    const sea = color(0xdde8ea);
    const base = mix(paper, sea, select(water, 1, 0)).mul(float(0.955).add(shade.mul(0.06))).toVar();
    base.assign(mix(base, color(0x8aa6b6), grid.mul(0.22)));
    const lc = select(water, color(0x7aa4bf), select(isIdx, color(0x7d4f2a), color(0x9a6a40)));
    const la = line.mul(select(water, 0.42, select(isIdx, 0.85, 0.42))).mul(select(water, 1, vis));
    base.assign(mix(base, lc, la));
    base.assign(mix(base, color(0x3f7ca6), shore));
    const grain = fract(sin(dot(page.add(vec2(0, 0)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(0.025);
    return vec4(base.add(grain), 1);
  });

  const material = new THREE.MeshBasicNodeMaterial();
  material.colorNode = shader();
  const quad = new THREE.QuadMesh(material);

  let raf = 0;
  const target = { x: -9999, y: -9999, on: 0 };
  const cur = { x: -9999, y: -9999, lift: 0 };
  let dirty = true;

  function size() {
    renderer.setSize(innerWidth, innerHeight, false);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    u.res.value.set(innerWidth, innerHeight);
    request();
  }
  function frame() {
    raf = 0;
    // pointer lift, lerp 0.07
    const L = 0.07;
    if (cur.x < -9000) { cur.x = target.x; cur.y = target.y; }
    cur.x += (target.x - cur.x) * L;
    cur.y += (target.y - cur.y) * L;
    cur.lift += (target.on * 0.09 - cur.lift) * L;
    const moving = Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.3 || Math.abs(target.on * 0.09 - cur.lift) > 0.0005;
    u.pointer.value.set(cur.x, cur.y);
    u.lift.value = cur.lift;
    u.scroll.value = scrollY;
    quad.render(renderer);
    dirty = false;
    if (moving || tweening > 0 || dirty) raf = requestAnimationFrame(frame);
  }
  let tweening = 0;
  function request() {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  size();
  addEventListener("resize", size);
  addEventListener("scroll", request, { passive: true });

  return {
    backend: (renderer.backend as any).isWebGPUBackend ? "WebGPU" : "WebGL 2",
    uniforms: u,
    request,
    pointer(x: number, y: number, on: boolean) {
      target.x = x; target.y = y + scrollY; target.on = on ? 1 : 0;
      request();
    },
    hold(on: boolean) { tweening += on ? 1 : -1; request(); },
    destroy() {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("scroll", request);
      renderer.dispose();
      canvas.remove();
    },
  };
}

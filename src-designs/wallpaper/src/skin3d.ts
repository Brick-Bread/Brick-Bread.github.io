// brick_bread's skin as a small WebGL model (no library). It is built from the 64x64
// skin texture with Minecraft's UV layout, lit with a soft key light and a purple rim,
// and turns its head (and, less, its body) toward the cursor. If WebGL is missing the
// still picture underneath stays.

type V3 = [number, number, number];
type Mat = Float32Array;

/* ---------- tiny column-major mat4 helpers ---------- */

const ident = (): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function mul(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
function tr(x: number, y: number, z: number): Mat {
  const m = ident();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}
function rot(axis: "x" | "y" | "z", deg: number): Mat {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const m = ident();
  if (axis === "x") (m[5] = c), (m[6] = s), (m[9] = -s), (m[10] = c);
  else if (axis === "y") (m[0] = c), (m[2] = -s), (m[8] = s), (m[10] = c);
  else (m[0] = c), (m[1] = s), (m[4] = -s), (m[5] = c);
  return m;
}
function persp(fovDeg: number, aspect: number, near: number, far: number): Mat {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

/* ---------- geometry: a box with Minecraft's skin UVs ---------- */

// Interleaved: position xyz, uv, normal xyz (8 floats per vertex), 6 vertices per face.
function box(tu: number, tv: number, w: number, h: number, d: number, inflate: number): number[] {
  const [x, y, z] = [(w + inflate) / 2, (h + inflate) / 2, (d + inflate) / 2];
  const e = 0.002; // keep samples off the texel edges so neighbours never bleed in
  // Each face: texture rect, then the 3D corners for the rect's top-left, top-right, bottom-left, and the normal.
  const faces: [number, number, number, number, V3, V3, V3, V3][] = [
    [tu + d, tv + d, w, h, [-x, y, z], [x, y, z], [-x, -y, z], [0, 0, 1]], // front
    [tu + 2 * d + w, tv + d, w, h, [x, y, -z], [-x, y, -z], [x, -y, -z], [0, 0, -1]], // back
    [tu, tv + d, d, h, [-x, y, -z], [-x, y, z], [-x, -y, -z], [-1, 0, 0]], // player's right
    [tu + d + w, tv + d, d, h, [x, y, z], [x, y, -z], [x, -y, z], [1, 0, 0]], // player's left
    [tu + d, tv, w, d, [-x, y, -z], [x, y, -z], [-x, y, z], [0, 1, 0]], // top
    [tu + d + w, tv, w, d, [-x, -y, z], [x, -y, z], [-x, -y, -z], [0, -1, 0]], // bottom
  ];
  const out: number[] = [];
  for (const [u0, v0, fw, fh, tl, trc, bl, n] of faces) {
    const br: V3 = [trc[0] + bl[0] - tl[0], trc[1] + bl[1] - tl[1], trc[2] + bl[2] - tl[2]];
    const [a, b] = [(u0 + e) / 64, (u0 + fw - e) / 64];
    const [c, dd] = [(v0 + e) / 64, (v0 + fh - e) / 64];
    const vert = (p: V3, u: number, v: number) => out.push(...p, u, v, ...n);
    vert(tl, a, c);
    vert(bl, a, dd);
    vert(trc, b, c);
    vert(trc, b, c);
    vert(bl, a, dd);
    vert(br, b, dd);
  }
  return out;
}

type PartName = "head" | "body" | "armR" | "armL" | "legR" | "legL";
// [name, base uv, overlay uv, size, pivot, box offset from pivot, overlay inflate]
const PARTS: [PartName, [number, number], [number, number], V3, V3, V3, number][] = [
  ["head", [0, 0], [32, 0], [8, 8, 8], [0, 8, 0], [0, 4, 0], 1],
  ["body", [16, 16], [16, 32], [8, 12, 4], [0, 2, 0], [0, 0, 0], 0.5],
  ["armR", [40, 16], [40, 32], [4, 12, 4], [-5, 6, 0], [-1, -4, 0], 0.5],
  ["armL", [32, 48], [48, 48], [4, 12, 4], [5, 6, 0], [1, -4, 0], 0.5],
  ["legR", [0, 16], [0, 32], [4, 12, 4], [-2, -4, 0], [0, -6, 0], 0.5],
  ["legL", [16, 48], [0, 48], [4, 12, 4], [2, -4, 0], [0, -6, 0], 0.5],
];

const VS = `
attribute vec3 aPos; attribute vec2 aUv; attribute vec3 aN;
uniform mat4 uP, uM;
varying vec2 vUv; varying vec3 vN;
void main() {
  vUv = aUv;
  vN = mat3(uM) * aN;
  gl_Position = uP * uM * vec4(aPos, 1.0);
}`;
const FS = `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUv; varying vec3 vN;
void main() {
  vec4 t = texture2D(uTex, vUv);
  if (t.a < 0.5) discard;
  vec3 n = normalize(vN);
  float key = max(dot(n, normalize(vec3(0.35, 0.55, 1.0))), 0.0);
  float top = max(n.y, 0.0);
  // Lift the near-black hoodie a little so its shapes read, then light it.
  vec3 base = t.rgb * 0.92 + 0.035;
  vec3 col = base * (0.62 + 0.7 * key + 0.25 * top);
  float rim = pow(1.0 - max(n.z, 0.0), 1.4);
  col += vec3(0.62, 0.27, 0.94) * rim * 0.32;
  gl_FragColor = vec4(col, 1.0);
}`;

export function startSkin(frame: HTMLElement, reduce: MediaQueryList) {
  const canvas = frame.querySelector<HTMLCanvasElement>(".sk-canvas");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return;

  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const uP = gl.getUniformLocation(prog, "uP");
  const uM = gl.getUniformLocation(prog, "uM");

  // One buffer: every part's base box, then its overlay box.
  const data: number[] = [];
  const ranges: { name: PartName; pivot: V3; off: V3; first: number; count: number }[] = [];
  for (const [name, base, over, [w, h, d], pivot, off, inf] of PARTS) {
    const first = data.length / 8;
    data.push(...box(base[0], base[1], w, h, d, 0), ...box(over[0], over[1], w, h, d, inf));
    ranges.push({ name, pivot, off, first, count: data.length / 8 - first });
  }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  const attr = (n: string, size: number, offset: number) => {
    const loc = gl.getAttribLocation(prog, n);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset * 4);
  };
  attr("aPos", 3, 0);
  attr("aUv", 2, 3);
  attr("aN", 3, 5);
  gl.enable(gl.DEPTH_TEST);

  // State: where the pointer is (-1..1, relative to the model's eyes), and the eased pose.
  let aim: { x: number; y: number } | null = null;
  const pose = { yaw: -16, hy: 0, hp: 0 };
  let visible = false;
  let ready = false;
  let raf = 0;
  let last = 0;

  const draw = (t: number) => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Ease toward the target; nobody steering (phones) = look around slowly.
    const still = reduce.matches;
    const tx = aim ? aim.x : still ? 0 : Math.sin(t / 2300) * 0.6;
    const ty = aim ? aim.y : still ? 0 : Math.sin(t / 3700) * 0.3;
    const dt = last ? Math.min(t - last, 100) : 1000;
    last = t;
    const k = still ? 1 : 1 - Math.exp(-dt / 160);
    pose.yaw += (-16 + tx * 24 - pose.yaw) * k;
    pose.hy += (tx * 30 - pose.hy) * k;
    pose.hp += (-ty * 24 - pose.hp) * k;
    const breathe = still ? 0 : Math.sin(t / 1400);
    const swing = still ? 0 : Math.sin(t / 1900) * 2.5;

    const aspect = w / h;
    const fov = 24;
    const half = Math.tan((fov * Math.PI) / 360);
    const dist = Math.max(17.5 / half, 13 / (half * aspect));
    const P = persp(fov, aspect, 1, 400);
    // Camera a little above the model, looking slightly down.
    const world = mul(mul(mul(tr(0, -0.5, -dist), rot("x", 7)), rot("y", pose.yaw)), tr(0, 0, 0));
    gl.uniformMatrix4fv(uP, false, P);
    const partRot: Record<PartName, Mat> = {
      head: mul(rot("y", pose.hy - (pose.yaw + 16) * 0.3), rot("x", pose.hp)),
      body: ident(),
      armR: mul(rot("z", -3 - breathe * 2), rot("x", swing)),
      armL: mul(rot("z", 3 + breathe * 2), rot("x", -swing)),
      legR: ident(),
      legL: ident(),
    };
    for (const r of ranges) {
      const m = mul(mul(mul(world, tr(...r.pivot)), partRot[r.name]), tr(...r.off));
      gl.uniformMatrix4fv(uM, false, m);
      gl.drawArrays(gl.TRIANGLES, r.first, r.count);
    }
    if (!ready) {
      ready = true;
      frame.classList.add("sk-ready");
    }
  };

  const loop = (t: number) => {
    draw(t);
    raf = visible && !reduce.matches ? requestAnimationFrame(loop) : 0;
  };
  const kick = () => {
    if (!raf && visible && texReady) raf = requestAnimationFrame(loop);
  };

  let texReady = false;
  const img = new Image();
  img.onload = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texReady = true;
    if (visible) draw(performance.now());
    kick();
  };
  img.src = "./w/skin.png";

  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch" && !e.isPrimary) return;
      const r = frame.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.28; // about where the eyes are
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      aim = {
        x: clamp((e.clientX - cx) / Math.max(innerWidth * 0.4, 200)),
        y: clamp((cy - e.clientY) / Math.max(innerHeight * 0.4, 200)),
      };
      if (reduce.matches && visible && texReady) draw(performance.now());
    },
    { passive: true },
  );
  // Mouse leaves the window: go back to looking around. Touch ends: same.
  document.documentElement.addEventListener("pointerleave", () => (aim = null));
  addEventListener("pointerup", (e) => e.pointerType !== "mouse" && (aim = null), { passive: true });
  addEventListener("pointercancel", () => (aim = null), { passive: true });

  new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    if (visible && texReady) draw(performance.now());
    kick();
  }).observe(frame);
  new ResizeObserver(() => visible && texReady && draw(performance.now())).observe(canvas);
  reduce.addEventListener("change", kick);
}

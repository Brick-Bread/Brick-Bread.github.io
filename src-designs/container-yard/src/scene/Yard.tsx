import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { CustomWiggle } from "gsap/CustomWiggle";
import { bus } from "../bus";
import * as T from "./textures";

gsap.registerPlugin(CustomEase, CustomWiggle);
CustomWiggle.create("swing", { wiggles: 4, type: "easeOut" });

// 20' container, metres
const L = 6.06, HC = 2.59, W = 2.44;
const BAYS = [-6.6, 0, 6.6];
const ROWS = [1.42, -1.42];
const SLOTS: [number, number, number][] = [];
for (const tier of [0, 1]) for (const z of ROWS) for (const x of BAYS) SLOTS.push([x, z, tier]);
// which slot each container (manifest order) sits in: front row first, top tier where it's visible
const ORDER = [7, 6, 2, 0, 1, 5, 9, 10, 3, 4, 8, 11];
const BAY = { x: 3.2, z: 7.4 };
const RAILS = [-4.8, 10.6];
const BEAM_Y = 11.2;
const TROLLEY_Y = BEAM_Y + 0.2;
const TRAVEL = 9.2;
const SPREAD_H = 0.3;
const CAM_DIR = new THREE.Vector3(1, 0.86, 1.12).normalize();
const TARGET = new THREE.Vector3(-0.8, 2.4, 3.6);
const HOME_X = 13.5;

const COLORS = { orange: "#c4541f", navy: "#26385a", rust: "#8c3517" } as const;
const YELLOW = "#f0b323";

function slotPos(i: number) {
  const [x, z, tier] = SLOTS[ORDER[i]];
  return new THREE.Vector3(x, HC / 2 + tier * HC, z);
}

// decal shader: samples one cell of the markings atlas per instance
const decalVert = /* glsl */ `
  attribute float cell;
  uniform vec2 grid;
  varying vec2 vUv;
  void main() {
    float c = mod(cell, grid.x);
    float r = floor(cell / grid.x);
    vUv = vec2((uv.x + c) / grid.x, 1.0 - (r + 1.0 - uv.y) / grid.y);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;
const decalFrag = /* glsl */ `
  uniform sampler2D map;
  uniform float shade;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a < 0.08) discard;
    gl_FragColor = vec4(t.rgb * shade, t.a * 0.92);
    #include <colorspace_fragment>
  }`;

type Tex = ReturnType<typeof buildTextures>;
function buildTextures() {
  return {
    corr: T.corrugation(),
    atlas: T.atlas(bus.boxes),
    doors: T.doors(),
    ground: T.ground({ w: 84, d: 64, slots: SLOTS.filter((_, i) => ORDER.slice(0, bus.boxes.length).includes(i) && SLOTS[i][2] === 0).map(([x, z]) => [x, z]), L, W, bay: [BAY.x, BAY.z], rails: RAILS }),
    sign: T.sign(),
  };
}

function Scene({ tex }: { tex: Tex }) {
  const N = bus.boxes.length;
  const invalidate = useThree((s) => s.invalidate);
  const body = useRef<THREE.InstancedMesh>(null!);
  const side = useRef<THREE.InstancedMesh>(null!);
  const roof = useRef<THREE.InstancedMesh>(null!);
  const ends = useRef<THREE.InstancedMesh>(null!);
  const gantry = useRef<THREE.Group>(null!);
  const trolley = useRef<THREE.Group>(null!);
  const spreader = useRef<THREE.Group>(null!);
  const cables = useRef<THREE.InstancedMesh>(null!);
  const active = useRef<THREE.Group>(null!);
  const activeBody = useRef<THREE.Mesh>(null!);
  const doorL = useRef<THREE.Group>(null!);
  const doorR = useRef<THREE.Group>(null!);
  const lamp = useRef<THREE.Mesh>(null!);
  const tip = useRef<HTMLDivElement | null>(null);

  const st = useMemo(
    () => ({
      H: { x: HOME_X, z: BAY.z, y: TRAVEL, swing: 0 },
      A: new THREE.Vector3(),
      carry: false,
      idx: -1,
      doors: { a: 0 },
      hover: -1,
      tl: null as gsap.core.Timeline | null,
      pending: undefined as number | undefined,
    }),
    [],
  );

  const mats = useMemo(() => {
    const bodyMat = new THREE.MeshLambertMaterial({ map: tex.corr });
    const activeMat = new THREE.MeshLambertMaterial({ map: tex.corr, color: COLORS.orange });
    const interiorMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const decal = (shade: number) =>
      new THREE.ShaderMaterial({
        uniforms: { map: { value: tex.atlas }, grid: { value: new THREE.Vector2(T.ATLAS.cols, T.ATLAS.rows) }, shade: { value: shade } },
        vertexShader: decalVert, fragmentShader: decalFrag, transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2,
      });
    const doorTex = tex.doors;
    const halfL = doorTex.clone(); halfL.repeat.set(0.5, 1); halfL.offset.set(0, 0); halfL.needsUpdate = true;
    const halfR = doorTex.clone(); halfR.repeat.set(0.5, 1); halfR.offset.set(0.5, 0); halfR.needsUpdate = true;
    return {
      bodyMat, activeMat, interiorMat,
      side: decal(0.86), roof: decal(1.0),
      ends: new THREE.MeshBasicMaterial({ map: doorTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      leafL: new THREE.MeshBasicMaterial({ map: halfL, transparent: true, depthWrite: false }),
      leafR: new THREE.MeshBasicMaterial({ map: halfR, transparent: true, depthWrite: false }),
      yellow: new THREE.MeshLambertMaterial({ color: YELLOW }),
      steel: new THREE.MeshLambertMaterial({ color: "#3a4357" }),
      glass: new THREE.MeshLambertMaterial({ color: "#9fb4c8" }),
    };
  }, [tex]);

  const geo = useMemo(() => {
    const box = new THREE.BoxGeometry(L, HC, W);
    const sideG = new THREE.PlaneGeometry(L * 0.92, HC * 0.8);
    sideG.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => 2 * i), 1));
    const roofG = new THREE.PlaneGeometry(L * 0.92, W * 0.78);
    roofG.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => 2 * i + 1), 1));
    return { box, sideG, roofG, endG: new THREE.PlaneGeometry(W * 0.96, HC * 0.94), cable: new THREE.BoxGeometry(0.05, 1, 0.05) };
  }, [N]);

  // ---------- per-frame sync from animated state ----------
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), e: new THREE.Euler(), one: new THREE.Vector3(1, 1, 1), zero: new THREE.Vector3(0, 0, 0), sideOff: new THREE.Matrix4().makeTranslation(0, -0.05, W / 2 + 0.012), roofOff: new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, HC / 2 + 0.012, 0)), endOff: new THREE.Matrix4().makeRotationY(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(L / 2 + 0.012, 0, 0)) }), []);

  function containerMatrix(i: number, out: THREE.Matrix4) {
    if (i === st.idx) {
      tmp.q.setFromEuler(tmp.e.set(0, 0, st.carry ? st.H.swing : 0));
      return out.compose(st.A, tmp.q, tmp.one);
    }
    return out.compose(slotPos(i), tmp.q.identity(), tmp.one);
  }

  function writeInstances() {
    const c = new THREE.Matrix4(), d = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = 0; i < N; i++) {
      containerMatrix(i, c);
      if (i === st.idx) body.current.setMatrixAt(i, d.makeScale(0, 0, 0));
      else body.current.setMatrixAt(i, c);
      color.set(COLORS[bus.boxes[i].color]);
      if (i === st.hover && i !== st.idx) color.offsetHSL(0, 0.04, 0.09);
      body.current.setColorAt(i, color);
      side.current.setMatrixAt(i, d.multiplyMatrices(c, tmp.sideOff));
      roof.current.setMatrixAt(i, d.multiplyMatrices(c, tmp.roofOff));
      if (i === st.idx) ends.current.setMatrixAt(i, d.makeScale(0, 0, 0));
      else ends.current.setMatrixAt(i, d.multiplyMatrices(c, tmp.endOff));
    }
    for (const m of [body.current, side.current, roof.current, ends.current]) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true;
  }

  useFrame(() => {
    const H = st.H;
    const sx = H.x + Math.sin(H.swing) * (TROLLEY_Y - H.y) * 0.5;
    gantry.current.position.x = H.x;
    trolley.current.position.z = H.z;
    spreader.current.position.set(sx, H.y, H.z);
    spreader.current.rotation.z = H.swing;
    // cables
    const top = TROLLEY_Y - 0.5, bot = H.y + SPREAD_H / 2;
    const len = Math.max(0.01, top - bot);
    let k = 0;
    for (const ox of [-1.6, 1.6]) for (const oz of [-0.45, 0.45]) {
      m4.compose(new THREE.Vector3(H.x + ox + (sx - H.x) * 0.5, bot + len / 2, H.z + oz), tmp.q.setFromEuler(tmp.e.set(0, 0, H.swing * 0.5)), new THREE.Vector3(1, len, 1));
      cables.current.setMatrixAt(k++, m4);
    }
    cables.current.instanceMatrix.needsUpdate = true;
    if (st.carry && st.idx >= 0) st.A.set(sx, H.y - SPREAD_H / 2 - HC / 2, H.z);
    if (st.idx >= 0) {
      active.current.visible = true;
      active.current.position.copy(st.A);
      active.current.rotation.z = st.carry ? H.swing : 0;
    } else active.current.visible = false;
    doorL.current.rotation.y = st.doors.a * 1.85;
    doorR.current.rotation.y = -st.doors.a * 1.85;
    writeInstances();
    // live lamp on the live container
    const li = bus.boxes.findIndex((b) => b.live);
    if (li >= 0 && bus.live !== null) {
      lamp.current.visible = true;
      containerMatrix(li, m4);
      lamp.current.position.set(L / 2 - 0.35, HC / 2 + 0.14, W / 2 - 0.3).applyMatrix4(m4);
      (lamp.current.material as THREE.MeshBasicMaterial).color.set(bus.live ? "#5bd16b" : "#6b7280");
    } else lamp.current.visible = false;
  });

  // ---------- the crane ----------
  function finishReturn() {
    st.tl?.kill();
    st.tl = null;
    st.idx = -1;
    st.carry = false;
    st.doors.a = 0;
    const p = st.pending;
    st.pending = undefined;
    if (p !== undefined && p >= 0) start(p);
    invalidate();
  }

  function start(i: number) {
    st.idx = i;
    st.carry = false;
    st.doors.a = 0;
    st.A.copy(slotPos(i));
    const b = bus.boxes[i];
    mats.activeMat.color.set(COLORS[b.color]);
    mats.interiorMat.map?.dispose();
    mats.interiorMat.map = T.interior(b);
    mats.interiorMat.needsUpdate = true;
    const s = slotPos(i);
    const grab = s.y + HC / 2 + SPREAD_H / 2;
    const set = HC + SPREAD_H / 2;
    const tl = gsap.timeline({ onUpdate: invalidate, onComplete: invalidate, onReverseComplete: finishReturn });
    tl.to(st.H, { x: s.x, z: s.z, duration: 0.9, ease: "power3.inOut" })
      .to(st.H, { y: grab, duration: 0.35, ease: "power2.in" })
      .set(st, { carry: true })
      .to(st.H, { y: TRAVEL, duration: 0.4, ease: "power2.out" })
      .to(st.H, { swing: 0.035, duration: 1.3, ease: "swing" }, "<")
      .to(st.H, { x: BAY.x, z: BAY.z, duration: 0.9, ease: "power3.inOut" }, "<0.4")
      .to(st.H, { y: set, duration: 0.4, ease: "power2.inOut" })
      .set(st, { carry: false })
      .to(st.H, { y: TRAVEL - 2.6, duration: 0.35, ease: "power2.out" })
      .to(st.doors, { a: 1, duration: 0.6, ease: "back.out(1.1)" }, "<0.05");
    st.tl = tl;
    if (bus.reduce) tl.progress(1);
    invalidate();
  }

  function select(id: string | null) {
    const i = id ? bus.boxes.findIndex((b) => b.id === id) : -1;
    if (st.tl && i === st.idx) {
      st.pending = undefined;
      st.tl.timeScale(1).play();
      return;
    }
    if (st.tl) {
      st.pending = i;
      if (bus.reduce) { st.tl.progress(0); finishReturn(); }
      else st.tl.timeScale(1.5).reverse();
      return;
    }
    if (i >= 0) start(i);
  }

  useEffect(() => {
    // intro: the gantry rolls in from the end of the rails
    if (!bus.reduce) {
      st.H.x = 34;
      gsap.to(st.H, { x: HOME_X, duration: 1.4, delay: 0.25, ease: "power3.inOut", onUpdate: invalidate });
    }
    if (bus.selected) select(bus.selected);
    const offs = [bus.on("select", () => select(bus.selected)), bus.on("live", invalidate)];
    return () => { offs.forEach((o) => o()); st.tl?.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    tip.current = document.createElement("div");
    tip.current.className = "tip";
    tip.current.hidden = true;
    document.getElementById("stage")!.append(tip.current);
    return () => tip.current?.remove();
  }, []);

  // ---------- pointer ----------
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const i = e.instanceId ?? -1;
    if (i !== st.hover) { st.hover = i; invalidate(); }
    document.body.style.cursor = "pointer";
    const t = tip.current;
    if (t && i >= 0) {
      const b = bus.boxes[i];
      const r = (e.target as unknown as HTMLElement | null) ? document.getElementById("stage")!.getBoundingClientRect() : null;
      if (r) { t.style.left = `${e.nativeEvent.clientX - r.left}px`; t.style.top = `${e.nativeEvent.clientY - r.top}px`; }
      t.innerHTML = "";
      t.append(b.label);
      if (b.sub) { const s = document.createElement("small"); s.textContent = b.sub; t.append(s); }
      t.hidden = false;
    }
  };
  const onOut = () => {
    st.hover = -1;
    document.body.style.cursor = "";
    if (tip.current) tip.current.hidden = true;
    invalidate();
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    const i = e.instanceId ?? -1;
    if (i >= 0) bus.openFromScene(bus.boxes[i].id);
  };
  const onActiveClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6 || st.idx < 0) return;
    bus.openFromScene(bus.boxes[st.idx].id);
  };

  const span = RAILS[1] - RAILS[0];
  const midZ = (RAILS[0] + RAILS[1]) / 2;

  return (
    <>
      <hemisphereLight args={["#fff6e6", "#7d8796", 1.6]} />
      <directionalLight
        position={[14, 26, 10]} intensity={2.2} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-camera-near={1} shadow-camera-far={80}
      />

      {/* ground */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[84, 64]} />
        <meshLambertMaterial map={tex.ground} transparent depthWrite={false} />
      </mesh>

      {/* the stack */}
      <instancedMesh ref={body} args={[geo.box, mats.bodyMat, N]} castShadow receiveShadow onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} />
      <instancedMesh ref={side} args={[geo.sideG, mats.side, N]} raycast={() => null} />
      <instancedMesh ref={roof} args={[geo.roofG, mats.roof, N]} raycast={() => null} />
      <instancedMesh ref={ends} args={[geo.endG, mats.ends, N]} raycast={() => null} />

      {/* the container on the hook */}
      <group ref={active} visible={false} onClick={onActiveClick}>
        <mesh ref={activeBody} castShadow receiveShadow material={[mats.interiorMat, mats.activeMat, mats.activeMat, mats.activeMat, mats.activeMat, mats.activeMat]}>
          <boxGeometry args={[L, HC, W]} />
        </mesh>
        <group ref={doorL} position={[L / 2 + 0.02, 0, -W / 2]}>
          <mesh position={[0, 0, W / 4]} castShadow material={mats.activeMat}><boxGeometry args={[0.05, HC - 0.06, W / 2 - 0.01]} /></mesh>
          <mesh position={[0.03, 0, W / 4]} rotation-y={Math.PI / 2} material={mats.leafL}><planeGeometry args={[W / 2 - 0.02, HC * 0.94]} /></mesh>
        </group>
        <group ref={doorR} position={[L / 2 + 0.02, 0, W / 2]}>
          <mesh position={[0, 0, -W / 4]} castShadow material={mats.activeMat}><boxGeometry args={[0.05, HC - 0.06, W / 2 - 0.01]} /></mesh>
          <mesh position={[0.03, 0, -W / 4]} rotation-y={Math.PI / 2} material={mats.leafR}><planeGeometry args={[W / 2 - 0.02, HC * 0.94]} /></mesh>
        </group>
      </group>

      <mesh ref={lamp} visible={false}>
        <boxGeometry args={[0.28, 0.28, 0.28]} />
        <meshBasicMaterial color="#5bd16b" toneMapped={false} />
      </mesh>

      {/* rails */}
      {RAILS.map((z) => (
        <mesh key={z} position={[0, 0.06, z]} material={mats.steel} receiveShadow><boxGeometry args={[70, 0.12, 0.22]} /></mesh>
      ))}

      {/* rail-mounted gantry crane */}
      <group ref={gantry}>
        {RAILS.map((z) => (
          <group key={z} position={[0, 0, z]}>
            {[-3.5, 3.5].map((x) => (
              <mesh key={x} position={[x, BEAM_Y / 2, 0]} castShadow material={mats.yellow}><boxGeometry args={[0.4, BEAM_Y, 0.4]} /></mesh>
            ))}
            <mesh position={[0, 0.45, 0]} castShadow material={mats.yellow}><boxGeometry args={[8.4, 0.5, 0.7]} /></mesh>
            <mesh position={[0, BEAM_Y, 0]} castShadow material={mats.yellow}><boxGeometry args={[7.8, 0.7, 0.7]} /></mesh>
            <mesh position={[0, BEAM_Y * 0.42, 0]} castShadow material={mats.yellow}><boxGeometry args={[7, 0.3, 0.3]} /></mesh>
          </group>
        ))}
        {[-1.3, 1.3].map((x) => (
          <mesh key={x} position={[x, BEAM_Y + 0.6, midZ]} castShadow material={mats.yellow}><boxGeometry args={[0.45, 0.9, span + 0.7]} /></mesh>
        ))}
        {/* operator cab */}
        <group position={[2.1, BEAM_Y - 0.8, RAILS[1] - 1.2]}>
          <mesh castShadow material={mats.steel}><boxGeometry args={[1.2, 1.3, 1.4]} /></mesh>
          <mesh position={[0.61, 0.15, 0]} material={mats.glass}><boxGeometry args={[0.02, 0.6, 1.1]} /></mesh>
        </group>
        <group ref={trolley}>
          <mesh position={[0, BEAM_Y + 1.35, 0]} castShadow material={mats.steel}><boxGeometry args={[3.8, 0.7, 1.8]} /></mesh>
          <mesh position={[0, BEAM_Y + 1.8, 0]} castShadow material={mats.yellow}><boxGeometry args={[1.6, 0.3, 1.2]} /></mesh>
        </group>
      </group>
      <instancedMesh ref={cables} args={[geo.cable, mats.steel, 4]} raycast={() => null} />
      <group ref={spreader}>
        <mesh castShadow material={mats.yellow}><boxGeometry args={[L - 0.1, SPREAD_H, 0.3]} /></mesh>
        {[-W / 2 + 0.15, W / 2 - 0.15].map((z) => (
          <mesh key={z} position={[0, 0, z]} castShadow material={mats.yellow}><boxGeometry args={[L - 0.1, SPREAD_H * 0.6, 0.18]} /></mesh>
        ))}
        {[-L / 2 + 0.2, L / 2 - 0.2].map((x) => (
          <mesh key={x} position={[x, 0, 0]} castShadow material={mats.yellow}><boxGeometry args={[0.35, SPREAD_H, W]} /></mesh>
        ))}
      </group>

      {/* yard office with the hardware sign */}
      <group position={[-13.2, 0, 8.2]}>
        <mesh position={[0, 1.4, 0]} castShadow receiveShadow><boxGeometry args={[4.2, 2.8, 2.6]} /><meshLambertMaterial color="#e9e4d8" /></mesh>
        <mesh position={[0, 2.86, 0]} castShadow><boxGeometry args={[4.5, 0.14, 2.9]} /><meshLambertMaterial color="#26385a" /></mesh>
        <mesh position={[2.11, 1.7, 0.2]} material={mats.glass}><boxGeometry args={[0.02, 0.9, 1.4]} /></mesh>
        <group position={[0.6, 0, 3.2]} rotation-y={0.72}>
          {[-2.6, 2.6].map((x) => (
            <mesh key={x} position={[x, 2.2, -0.06]} castShadow material={mats.steel}><boxGeometry args={[0.16, 4.4, 0.16]} /></mesh>
          ))}
          <mesh position={[0, 3.2, 0]} castShadow><boxGeometry args={[5.6, 3.3, 0.1]} /><meshLambertMaterial color="#1b2a46" /></mesh>
          <mesh position={[0, 3.2, 0.055]}><planeGeometry args={[5.5, 3.2]} /><meshBasicMaterial map={tex.sign} toneMapped={false} /></mesh>
        </group>
      </group>
    </>
  );
}

function Rig() {
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    cam.position.copy(TARGET).addScaledVector(CAM_DIR, 80);
    cam.near = 1; cam.far = 220;
    cam.zoom = Math.min(size.width / 29, size.height / 22);
    cam.lookAt(TARGET);
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  const az = Math.atan2(CAM_DIR.x, CAM_DIR.z);
  const pol = Math.acos(CAM_DIR.y);
  const coarse = matchMedia("(pointer: coarse)").matches;
  return (
    <OrbitControls
      target={TARGET} enableZoom={false} enablePan={false} enableDamping={false} enableRotate={!coarse}
      minAzimuthAngle={az - 0.32} maxAzimuthAngle={az + 0.32} minPolarAngle={pol - 0.12} maxPolarAngle={pol + 0.08}
      rotateSpeed={0.5}
    />
  );
}

export function Yard() {
  const tex = useMemo(buildTextures, []);
  return (
    <Canvas
      orthographic flat shadows="percentage" frameloop="demand" dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [60, 50, 70], zoom: 30 }}
      onPointerMissed={() => { document.body.style.cursor = ""; }}
    >
      <Rig />
      <Scene tex={tex} />
    </Canvas>
  );
}

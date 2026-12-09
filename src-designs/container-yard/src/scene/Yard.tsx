import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { CustomWiggle } from "gsap/CustomWiggle";
import { bus } from "../bus";
import * as T from "./textures";

gsap.registerPlugin(CustomEase, CustomWiggle);
CustomWiggle.create("swing", { wiggles: 4, type: "easeOut" });

// Same yard as the 2D plan: 30 plan px = 1 m, plan centre at the origin.
const toX = (px: number) => (px - 500) / 30;
const toZ = (py: number) => (py - 310) / 30;
const HC = 2.59, W = 2.44;
const lengthOf = (long: boolean) => (long ? 12.19 : 6.06);
const DROP = { px: 330, py: 500 };
const RAILS = [toZ(56), toZ(586)];
const BEAM_Y = 9.6, TROLLEY_Y = BEAM_Y + 0.2, TRAVEL = 6.4, SPREAD_H = 0.3;
const HOME_X = toX(894);
const CAM_DIR = new THREE.Vector3(1, 1.05, 1.15).normalize();
const TARGET = new THREE.Vector3(0, 0.6, 0.6);
const YELLOW = "#ffc20e";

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

function Scene() {
  const boxes = bus.boxes;
  const N = boxes.length;
  const invalidate = useThree((s) => s.invalidate);
  const body = useRef<THREE.InstancedMesh>(null!);
  const side = useRef<THREE.InstancedMesh>(null!);
  const roof = useRef<THREE.InstancedMesh>(null!);
  const gantry = useRef<THREE.Group>(null!);
  const trolley = useRef<THREE.Group>(null!);
  const spreader = useRef<THREE.Group>(null!);
  const cables = useRef<THREE.InstancedMesh>(null!);
  const active = useRef<THREE.Group>(null!);
  const activeBody = useRef<THREE.Mesh>(null!);
  const doorL = useRef<THREE.Group>(null!);
  const doorR = useRef<THREE.Group>(null!);

  const tex = useMemo(() => ({
    corr: T.corrugation(),
    atlas: T.atlas(boxes),
    doors: T.doors(),
    ground: T.ground(boxes, { x: DROP.px, y: DROP.py }),
  }), [boxes]);

  const home = (i: number) => new THREE.Vector3(toX(boxes[i].x), HC / 2, toZ(boxes[i].y));
  const st = useMemo(() => ({
    H: { x: HOME_X, z: toZ(DROP.py), y: TRAVEL, swing: 0 },
    A: new THREE.Vector3(), carry: false, idx: -1, doors: { a: 0 },
    tl: null as gsap.core.Timeline | null, pending: undefined as number | undefined,
  }), []);

  const mats = useMemo(() => {
    const decal = (shade: number) => new THREE.ShaderMaterial({
      uniforms: { map: { value: tex.atlas }, grid: { value: new THREE.Vector2(T.ATLAS.cols, T.ATLAS.rows) }, shade: { value: shade } },
      vertexShader: decalVert, fragmentShader: decalFrag, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
    const halfL = tex.doors.clone(); halfL.repeat.set(0.5, 1); halfL.needsUpdate = true;
    const halfR = tex.doors.clone(); halfR.repeat.set(0.5, 1); halfR.offset.set(0.5, 0); halfR.needsUpdate = true;
    return {
      body: new THREE.MeshLambertMaterial({ map: tex.corr }),
      active: new THREE.MeshLambertMaterial({ map: tex.corr }),
      interior: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      side: decal(0.86), roof: decal(1),
      leafL: new THREE.MeshBasicMaterial({ map: halfL, transparent: true, depthWrite: false }),
      leafR: new THREE.MeshBasicMaterial({ map: halfR, transparent: true, depthWrite: false }),
      yellow: new THREE.MeshLambertMaterial({ color: YELLOW }),
      steel: new THREE.MeshLambertMaterial({ color: "#5d6267" }),
    };
  }, [tex]);

  const geo = useMemo(() => {
    const sideG = new THREE.PlaneGeometry(5.6, HC * 0.78);
    sideG.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => 2 * i), 1));
    const roofG = new THREE.PlaneGeometry(5.6, W * 0.8);
    roofG.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => 2 * i + 1), 1));
    return { unit: new THREE.BoxGeometry(1, 1, 1), sideG, roofG, cable: new THREE.BoxGeometry(0.05, 1, 0.05) };
  }, [N]);

  const tmp = useMemo(() => ({
    q: new THREE.Quaternion(), e: new THREE.Euler(), one: new THREE.Vector3(1, 1, 1),
    sideOff: new THREE.Matrix4().makeTranslation(0, -0.05, W / 2 + 0.012),
    roofOff: new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, HC / 2 + 0.012, 0)),
  }), []);

  function placement(i: number, out: THREE.Matrix4) {
    if (i === st.idx) return out.compose(st.A, tmp.q.setFromEuler(tmp.e.set(0, 0, st.carry ? st.H.swing : 0)), tmp.one);
    return out.compose(home(i), tmp.q.identity(), tmp.one);
  }

  useFrame(() => {
    const H = st.H;
    const sx = H.x + Math.sin(H.swing) * (TROLLEY_Y - H.y) * 0.5;
    gantry.current.position.x = H.x;
    trolley.current.position.z = H.z;
    spreader.current.position.set(sx, H.y, H.z);
    spreader.current.rotation.z = H.swing;
    const top = TROLLEY_Y - 0.5, bot = H.y + SPREAD_H / 2, len = Math.max(0.01, top - bot);
    const m = new THREE.Matrix4();
    let k = 0;
    for (const ox of [-1.6, 1.6]) for (const oz of [-0.45, 0.45]) {
      m.compose(new THREE.Vector3(H.x + ox + (sx - H.x) * 0.5, bot + len / 2, H.z + oz), tmp.q.identity(), new THREE.Vector3(1, len, 1));
      cables.current.setMatrixAt(k++, m);
    }
    cables.current.instanceMatrix.needsUpdate = true;
    if (st.carry && st.idx >= 0) st.A.set(sx, H.y - SPREAD_H / 2 - HC / 2, H.z);
    active.current.visible = st.idx >= 0;
    if (st.idx >= 0) {
      active.current.position.copy(st.A);
      active.current.rotation.z = st.carry ? H.swing : 0;
    }
    doorL.current.rotation.y = st.doors.a * 1.85;
    doorR.current.rotation.y = -st.doors.a * 1.85;
    const p = new THREE.Matrix4(), d = new THREE.Matrix4(), color = new THREE.Color();
    for (let i = 0; i < N; i++) {
      placement(i, p);
      const L = lengthOf(boxes[i].long);
      if (i === st.idx) body.current.setMatrixAt(i, d.makeScale(0, 0, 0));
      else body.current.setMatrixAt(i, d.copy(p).multiply(new THREE.Matrix4().makeScale(L, HC, W)));
      body.current.setColorAt(i, color.set(boxes[i].color));
      side.current.setMatrixAt(i, d.multiplyMatrices(p, tmp.sideOff));
      roof.current.setMatrixAt(i, d.multiplyMatrices(p, tmp.roofOff));
    }
    for (const mesh of [body.current, side.current, roof.current]) { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); }
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true;
  });

  function finish() {
    st.tl?.kill(); st.tl = null; st.idx = -1; st.carry = false; st.doors.a = 0;
    const p = st.pending; st.pending = undefined;
    if (p !== undefined && p >= 0) start(p);
    invalidate();
  }

  function start(i: number) {
    const b = boxes[i];
    const L = lengthOf(b.long);
    st.idx = i; st.carry = false; st.doors.a = 0; st.A.copy(home(i));
    mats.active.color.set(b.color);
    mats.interior.map?.dispose();
    mats.interior.map = T.interior(b);
    mats.interior.needsUpdate = true;
    activeBody.current.scale.set(L, HC, W);
    doorL.current.position.x = doorR.current.position.x = L / 2 + 0.02;
    const s = home(i);
    const grab = s.y + HC / 2 + SPREAD_H / 2, set = HC + SPREAD_H / 2;
    const dx = toX(DROP.px), dz = toZ(DROP.py);
    const tl = gsap.timeline({ onUpdate: invalidate, onComplete: invalidate, onReverseComplete: finish });
    tl.to(st.H, { x: s.x, z: s.z, duration: 0.9, ease: "power3.inOut" })
      .to(st.H, { y: grab, duration: 0.35, ease: "power2.in" })
      .set(st, { carry: true })
      .to(st.H, { y: TRAVEL, duration: 0.4, ease: "power2.out" })
      .to(st.H, { swing: 0.035, duration: 1.3, ease: "swing" }, "<")
      .to(st.H, { x: dx, z: dz, duration: 0.9, ease: "power3.inOut" }, "<0.4")
      .to(st.H, { y: set, duration: 0.4, ease: "power2.inOut" })
      .set(st, { carry: false })
      .set(st.A, { x: dx, y: HC / 2, z: dz })
      .to(st.H, { y: TRAVEL - 1.6, duration: 0.35, ease: "power2.out" })
      .to(st.doors, { a: 1, duration: 0.6, ease: "back.out(1.1)" }, "<0.05");
    st.tl = tl;
    if (bus.reduce) tl.progress(1);
    invalidate();
  }

  function select(id: string | null) {
    const i = id ? boxes.findIndex((b) => b.id === id) : -1;
    if (st.tl && i === st.idx) { st.pending = undefined; st.tl.timeScale(1).play(); return; }
    if (st.tl) {
      st.pending = i;
      if (bus.reduce) { st.tl.progress(0); finish(); } else st.tl.timeScale(1.5).reverse();
      return;
    }
    if (i >= 0) start(i);
  }

  useEffect(() => {
    select(bus.selected);
    const off = bus.on("select", () => select(bus.selected));
    return () => { off(); st.tl?.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const span = RAILS[1] - RAILS[0], midZ = (RAILS[0] + RAILS[1]) / 2;
  return (
    <>
      <hemisphereLight args={["#ffffff", "#5a5f66", 1.5]} />
      <directionalLight position={[12, 26, 10]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={24} shadow-camera-bottom={-24} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[1000 / 30, 620 / 30]} />
        <meshLambertMaterial map={tex.ground} />
      </mesh>
      <instancedMesh ref={body} args={[geo.unit, mats.body, N]} castShadow receiveShadow
        onClick={(e) => { e.stopPropagation(); if (e.delta < 6 && e.instanceId !== undefined) bus.pick(boxes[e.instanceId].id); }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }} />
      <instancedMesh ref={side} args={[geo.sideG, mats.side, N]} raycast={() => null} />
      <instancedMesh ref={roof} args={[geo.roofG, mats.roof, N]} raycast={() => null} />
      <group ref={active} visible={false}>
        <mesh ref={activeBody} castShadow receiveShadow geometry={geo.unit}
          material={[mats.interior, mats.active, mats.active, mats.active, mats.active, mats.active]} />
        <group ref={doorL} position={[3.05, 0, -W / 2]}>
          <mesh position={[0, 0, W / 4]} castShadow material={mats.active}><boxGeometry args={[0.05, HC - 0.06, W / 2 - 0.01]} /></mesh>
          <mesh position={[0.03, 0, W / 4]} rotation-y={Math.PI / 2} material={mats.leafL}><planeGeometry args={[W / 2 - 0.02, HC * 0.94]} /></mesh>
        </group>
        <group ref={doorR} position={[3.05, 0, W / 2]}>
          <mesh position={[0, 0, -W / 4]} castShadow material={mats.active}><boxGeometry args={[0.05, HC - 0.06, W / 2 - 0.01]} /></mesh>
          <mesh position={[0.03, 0, -W / 4]} rotation-y={Math.PI / 2} material={mats.leafR}><planeGeometry args={[W / 2 - 0.02, HC * 0.94]} /></mesh>
        </group>
      </group>
      {RAILS.map((z) => <mesh key={z} position={[0, 0.06, z]} material={mats.steel}><boxGeometry args={[31, 0.12, 0.22]} /></mesh>)}
      <group ref={gantry}>
        {RAILS.map((z) => (
          <group key={z} position={[0, 0, z]}>
            {[-3.6, 3.6].map((x) => <mesh key={x} position={[x, BEAM_Y / 2, 0]} castShadow material={mats.yellow}><boxGeometry args={[0.4, BEAM_Y, 0.4]} /></mesh>)}
            <mesh position={[0, 0.45, 0]} castShadow material={mats.yellow}><boxGeometry args={[8.6, 0.5, 0.7]} /></mesh>
            <mesh position={[0, BEAM_Y, 0]} castShadow material={mats.yellow}><boxGeometry args={[8, 0.7, 0.7]} /></mesh>
          </group>
        ))}
        {[-1.3, 1.3].map((x) => <mesh key={x} position={[x, BEAM_Y + 0.6, midZ]} castShadow material={mats.yellow}><boxGeometry args={[0.45, 0.9, span + 0.7]} /></mesh>)}
        <group ref={trolley}>
          <mesh position={[0, BEAM_Y + 1.35, 0]} castShadow material={mats.steel}><boxGeometry args={[3.8, 0.7, 1.8]} /></mesh>
        </group>
      </group>
      <instancedMesh ref={cables} args={[geo.cable, mats.steel, 4]} raycast={() => null} />
      <group ref={spreader}>
        <mesh castShadow material={mats.yellow}><boxGeometry args={[5.96, SPREAD_H, 0.3]} /></mesh>
        {[-W / 2 + 0.15, W / 2 - 0.15].map((z) => <mesh key={z} position={[0, 0, z]} castShadow material={mats.yellow}><boxGeometry args={[5.96, SPREAD_H * 0.6, 0.18]} /></mesh>)}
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
    cam.zoom = Math.min(size.width / 36, size.height / 26);
    cam.lookAt(TARGET);
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  const az = Math.atan2(CAM_DIR.x, CAM_DIR.z), pol = Math.acos(CAM_DIR.y);
  const coarse = matchMedia("(pointer: coarse)").matches;
  return <OrbitControls target={TARGET} enableZoom={false} enablePan={false} enableDamping={false} enableRotate={!coarse}
    minAzimuthAngle={az - 0.3} maxAzimuthAngle={az + 0.3} minPolarAngle={pol - 0.12} maxPolarAngle={pol + 0.08} rotateSpeed={0.5} />;
}

export function Yard() {
  return (
    <Canvas orthographic flat shadows="percentage" frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ position: [60, 60, 60], zoom: 30 }}>
      <Rig />
      <Scene />
    </Canvas>
  );
}

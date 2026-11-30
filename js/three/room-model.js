/**
 * Procedural architectural room cutaway — two walls + slab — that can be built
 * stage by stage: Demolition → Framing → Insulation → Drywall → Taping → Paint → Flooring.
 *
 * update(t) takes t in [0, 7]; each integer step is one stage. No external
 * assets are loaded: everything is generated, so there is nothing to compress
 * or host. To use a real GLTF instead, see README → "Swapping 3D assets".
 */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, easeOutCubic, easeInOutCubic } from '../utils.js';

const C = CONFIG.colors;
const W = 5.6;          // back wall length (x)
const D = 5.6;          // side wall length (z)
const H = 2.9;          // wall height
const STUD_GAP = 0.406; // 16" on centre
const STUD_W = 0.045, STUD_D = 0.092;
const BOARD_T = 0.0127, SHEET_W = 1.22;

export const ROOM = { W, D, H };

/* ---- helpers ------------------------------------------------------------ */

/** Stagger: item i of n starts later; `spread` = share of the stage used for the offsets. */
const stag = (local, i, n, spread = 0.6) =>
  clamp((local - spread * (n > 1 ? i / (n - 1) : 0)) / (1 - spread));

function noiseTexture(size = 256, base = 128, amp = 60, repeat = 4) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = base + (Math.random() - 0.5) * amp;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#a47548'; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${60 + Math.random() * 40},${35 + Math.random() * 25},15,${0.08 + Math.random() * 0.14})`;
    g.lineWidth = 0.6 + Math.random() * 1.6;
    g.beginPath();
    const y = Math.random() * 64;
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.5);
    g.stroke();
  }
  g.fillStyle = 'rgba(40,24,10,.55)'; // plank joints
  g.fillRect(170, 0, 2, 64); g.fillRect(400, 0, 2, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Deterministic PRNG so the debris layout is identical on every load. */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- builder ------------------------------------------------------------- */

export function createRoom({ shadows = true } = {}) {
  const root = new THREE.Group();
  root.name = 'room';
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitBoxBottom = track(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)); // origin at base
  const unitBoxTop = track(new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0));   // origin at top

  const concreteNoise = track(noiseTexture(256, 120, 70, 6));
  const fluffNoise = track(noiseTexture(128, 128, 160, 10));
  const boardNoise = track(noiseTexture(128, 128, 22, 3));
  const wood = track(woodTexture());

  const M = {
    slab: track(new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.92, metalness: 0, roughnessMap: concreteNoise, bumpMap: concreteNoise, bumpScale: 0.6 })),
    steel: track(new THREE.MeshStandardMaterial({ color: C.steel, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.1 })),
    insulation: track(new THREE.MeshStandardMaterial({ color: C.insulation, roughness: 1, metalness: 0, bumpMap: fluffNoise, bumpScale: 2.5 })),
    boardBack: track(new THREE.MeshStandardMaterial({ color: C.drywall, roughness: 0.85, bumpMap: boardNoise, bumpScale: 0.25 })),
    boardSide: track(new THREE.MeshStandardMaterial({ color: C.drywall, roughness: 0.85, bumpMap: boardNoise, bumpScale: 0.25 })),
    tapeBack: track(new THREE.MeshStandardMaterial({ color: C.tape, roughness: 0.95 })),
    tapeSide: track(new THREE.MeshStandardMaterial({ color: C.tape, roughness: 0.95 })),
    floor: track(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0 })),
    trim: track(new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.5 })),
    debrisBoard: track(new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.95 })),
    debrisWood: track(new THREE.MeshStandardMaterial({ color: 0x7d6246, roughness: 0.9 })),
    debrisDark: track(new THREE.MeshStandardMaterial({ color: C.debris, roughness: 0.9 })),
    led: track(new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: new THREE.Color(0xffc58a), emissiveIntensity: 0, roughness: 0.4 })),
    dim: track(new THREE.LineBasicMaterial({ color: C.gold, transparent: true, opacity: 0 })),
  };

  const mesh = (geo, mat, { cast = true, receive = true } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadows && cast;
    m.receiveShadow = shadows && receive;
    return m;
  };

  /* Slab */
  const slab = mesh(unitBox, M.slab, { cast: false });
  slab.scale.set(W + 0.6, 0.16, D + 0.6);
  slab.position.set(W / 2 - 0.1, -0.08, D / 2 - 0.1);
  root.add(slab);

  /* ---- Debris (demolition) ---- */
  const debris = [];
  const rand = mulberry32(7);
  for (let i = 0; i < 46; i++) {
    const type = rand();
    const mat = type < 0.5 ? M.debrisBoard : type < 0.8 ? M.debrisWood : M.debrisDark;
    const m = mesh(unitBox, mat);
    if (mat === M.debrisBoard) m.scale.set(0.3 + rand() * 0.7, 0.014, 0.25 + rand() * 0.5);
    else if (mat === M.debrisWood) m.scale.set(0.05, 0.09, 0.4 + rand() * 1.2);
    else m.scale.set(0.08 + rand() * 0.18, 0.06 + rand() * 0.14, 0.08 + rand() * 0.18);
    m.position.set(0.4 + rand() * (W - 0.8), m.scale.y / 2 + rand() * 0.18, 0.4 + rand() * (D - 0.8));
    m.rotation.set((rand() - 0.5) * 0.6, rand() * Math.PI, (rand() - 0.5) * 0.5);
    m.userData.base = { p: m.position.clone(), s: m.scale.clone(), r: m.rotation.clone() };
    root.add(m); debris.push(m);
  }
  for (let i = 0; i < 5; i++) { // old boards leaning on the back wall
    const m = mesh(unitBox, M.debrisBoard);
    m.scale.set(0.9 + rand() * 0.4, 1.6 + rand() * 0.8, BOARD_T);
    m.position.set(0.8 + i * 1.0, m.scale.y / 2 - 0.05, 0.35);
    m.rotation.set(-0.22, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.15);
    m.userData.base = { p: m.position.clone(), s: m.scale.clone(), r: m.rotation.clone() };
    root.add(m); debris.push(m);
  }

  /* ---- Framing ---- */
  const studs = [];
  const plates = [];
  const backCount = Math.floor((W - 0.1) / STUD_GAP) + 1;
  for (let i = 0; i < backCount; i++) {
    const s = mesh(unitBoxBottom, M.steel);
    s.scale.set(STUD_W, H - 0.07, STUD_D);
    s.position.set(0.06 + i * STUD_GAP, 0.035, STUD_D / 2);
    root.add(s); studs.push(s);
  }
  const sideCount = Math.floor((D - 0.2) / STUD_GAP) + 1;
  for (let i = 0; i < sideCount; i++) {
    const s = mesh(unitBoxBottom, M.steel);
    s.scale.set(STUD_D, H - 0.07, STUD_W);
    s.position.set(STUD_D / 2, 0.035, 0.16 + i * STUD_GAP);
    root.add(s); studs.push(s);
  }
  const plateDefs = [
    { s: [W, 0.035, STUD_D], p: [W / 2, 0.0175, STUD_D / 2] },
    { s: [W, 0.035, STUD_D], p: [W / 2, H - 0.0175, STUD_D / 2] },
    { s: [STUD_D, 0.035, D], p: [STUD_D / 2, 0.0175, D / 2] },
    { s: [STUD_D, 0.035, D], p: [STUD_D / 2, H - 0.0175, D / 2] },
  ];
  for (const d of plateDefs) {
    const m = mesh(unitBox, M.steel);
    m.scale.set(...d.s); m.position.set(...d.p);
    m.userData.base = { s: m.scale.clone() };
    root.add(m); plates.push(m);
  }

  /* Dimension lines (blueprint annotations) */
  const dimPts = [];
  const addDim = (a, b, tickDir) => {
    dimPts.push(a.clone(), b.clone());
    for (const p of [a, b]) dimPts.push(p.clone().addScaledVector(tickDir, -0.12), p.clone().addScaledVector(tickDir, 0.12));
  };
  addDim(new THREE.Vector3(0, 0.01, D + 0.35), new THREE.Vector3(W, 0.01, D + 0.35), new THREE.Vector3(0, 0, 1));
  addDim(new THREE.Vector3(W + 0.35, 0.01, 0), new THREE.Vector3(W + 0.35, 0.01, D), new THREE.Vector3(1, 0, 0));
  addDim(new THREE.Vector3(W + 0.2, 0, -0.05), new THREE.Vector3(W + 0.2, H, -0.05), new THREE.Vector3(1, 0, 0));
  const dimGeo = track(new THREE.BufferGeometry().setFromPoints(dimPts));
  root.add(new THREE.LineSegments(dimGeo, M.dim));

  /* ---- Insulation ---- */
  const batts = [];
  for (let i = 0; i < backCount - 1; i++) {
    const m = mesh(unitBoxBottom, M.insulation, { cast: false });
    m.scale.set(STUD_GAP - STUD_W - 0.01, H - 0.08, STUD_D * 0.9);
    m.position.set(0.06 + (i + 0.5) * STUD_GAP, 0.04, STUD_D / 2);
    root.add(m); batts.push(m);
  }
  for (let i = 0; i < sideCount - 1; i++) {
    const m = mesh(unitBoxBottom, M.insulation, { cast: false });
    m.scale.set(STUD_D * 0.9, H - 0.08, STUD_GAP - STUD_W - 0.01);
    m.position.set(STUD_D / 2, 0.04, 0.16 + (i + 0.5) * STUD_GAP);
    root.add(m); batts.push(m);
  }

  /* ---- Drywall sheets ---- */
  const sheets = [];
  const seamsBack = [], seamsSide = [];
  for (let x = 0; x < W - 0.01; x += SHEET_W) {
    const w = Math.min(SHEET_W, W - x);
    const m = mesh(unitBox, M.boardBack);
    m.scale.set(w - 0.003, H, BOARD_T);
    m.position.set(x + w / 2, H / 2, STUD_D + BOARD_T / 2);
    m.userData.base = { p: m.position.clone() };
    m.userData.normal = new THREE.Vector3(0, 0, 1);
    root.add(m); sheets.push(m);
    if (x + w < W - 0.01) seamsBack.push(x + w);
  }
  for (let z = STUD_D + BOARD_T; z < D - 0.01; z += SHEET_W) {
    const w = Math.min(SHEET_W, D - z);
    const m = mesh(unitBox, M.boardSide);
    m.scale.set(BOARD_T, H, w - 0.003);
    m.position.set(STUD_D + BOARD_T / 2, H / 2, z + w / 2);
    m.userData.base = { p: m.position.clone() };
    m.userData.normal = new THREE.Vector3(1, 0, 0);
    root.add(m); sheets.push(m);
    if (z + w < D - 0.01) seamsSide.push(z + w);
  }

  /* ---- Tape / mud strips ---- */
  const tapes = [];
  const TAPE_Z = STUD_D + BOARD_T + 0.0015;
  for (const x of seamsBack) {
    const m = mesh(unitBoxTop, M.tapeBack, { cast: false });
    m.scale.set(0.12, H, 0.003); m.position.set(x, H, TAPE_Z);
    root.add(m); tapes.push(m);
  }
  for (const z of seamsSide) {
    const m = mesh(unitBoxTop, M.tapeSide, { cast: false });
    m.scale.set(0.003, H, 0.12); m.position.set(TAPE_Z, H, z);
    root.add(m); tapes.push(m);
  }
  {
    const m = mesh(unitBoxTop, M.tapeBack, { cast: false }); // inside corner
    m.scale.set(0.07, H, 0.003); m.position.set(TAPE_Z + 0.035, H, TAPE_Z);
    root.add(m); tapes.push(m);
  }

  /* ---- LED cove (paint stage accent, picked up by bloom) ---- */
  const led = mesh(unitBox, M.led, { cast: false, receive: false });
  led.scale.set(W - 0.3, 0.02, 0.02);
  led.position.set(W / 2 + 0.1, H - 0.12, TAPE_Z + 0.03);
  root.add(led);

  /* ---- Feature wall: warm-oak acoustic slats on black felt (side wall, paint stage) ---- */
  M.oak = track(new THREE.MeshStandardMaterial({ color: 0xb8875a, roughness: 0.55, metalness: 0 }));
  M.felt = track(new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 1 }));
  M.uplight = track(new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: new THREE.Color(0xffc58a), emissiveIntensity: 0, roughness: 0.4 }));
  const SL = { z0: 1.0, z1: D - 0.55, y0: 0.16, h: H - 0.42, pitch: 0.16, w: 0.09, d: 0.035 };
  const felt = mesh(unitBoxBottom, M.felt, { cast: false });
  felt.scale.set(0.012, SL.h, SL.z1 - SL.z0);
  felt.position.set(TAPE_Z + 0.006, SL.y0, (SL.z0 + SL.z1) / 2);
  root.add(felt);
  const slatCount = Math.floor((SL.z1 - SL.z0) / SL.pitch);
  const slats = track(new THREE.InstancedMesh(unitBoxBottom, M.oak, slatCount));
  slats.castShadow = slats.receiveShadow = shadows;
  slats.frustumCulled = false; // instance bounds differ from the unit box geometry
  root.add(slats);
  const uplight = mesh(unitBox, M.uplight, { cast: false, receive: false }); // glow line above the slats
  uplight.scale.set(0.015, 0.015, SL.z1 - SL.z0);
  uplight.position.set(TAPE_Z + 0.04, SL.y0 + SL.h + 0.05, (SL.z0 + SL.z1) / 2);
  root.add(uplight);
  const dummy = new THREE.Object3D();

  /* ---- Flooring rows ---- */
  const rows = [];
  const PLANK = 0.19;
  const rowCount = Math.floor((D - TAPE_Z) / PLANK);
  for (let i = 0; i < rowCount; i++) {
    const geo = track(new THREE.BoxGeometry(1, 1, 1));
    const uv = geo.attributes.uv; // offset UVs per row so plank joints stagger
    const off = (i * 0.37) % 1;
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 1.6 + off);
    const m = mesh(geo, M.floor, { cast: false });
    m.scale.set(W - TAPE_Z, 0.012, PLANK - 0.004);
    m.position.set(TAPE_Z + (W - TAPE_Z) / 2, 0.006, TAPE_Z + PLANK / 2 + i * PLANK);
    m.userData.base = { p: m.position.clone() };
    root.add(m); rows.push(m);
  }
  const baseboards = [];
  {
    const a = mesh(unitBox, M.trim); a.scale.set(W - TAPE_Z, 0.09, 0.014); a.position.set(TAPE_Z + (W - TAPE_Z) / 2, 0.057, TAPE_Z + 0.007);
    const b = mesh(unitBox, M.trim); b.scale.set(0.014, 0.09, D - TAPE_Z); b.position.set(TAPE_Z + 0.007, 0.057, TAPE_Z + (D - TAPE_Z) / 2);
    for (const m of [a, b]) { m.userData.base = { p: m.position.clone() }; root.add(m); baseboards.push(m); }
  }

  const col = {
    board: new THREE.Color(C.drywall), tape: new THREE.Color(C.tape),
    back: new THREE.Color(C.paintBack), side: new THREE.Color(C.paintSide),
  };

  /* ---- Progress ---- */
  let lastT = -1;
  function update(t) {
    t = clamp(t, 0, 7);
    if (Math.abs(t - lastT) < 1e-4) return;
    lastT = t;
    const L = (s) => clamp(t - s);
    const L0 = L(0), L1 = L(1), L2 = L(2), L3 = L(3), L4 = L(4), L5 = L(5), L6 = L(6);

    // 0 — Demolition: debris lifts & shrinks away
    debris.forEach((m, i) => {
      const k = easeInOutCubic(stag(L0, i, debris.length, 0.55));
      const s = 1 - k;
      m.visible = s > 0.002;
      if (!m.visible) return;
      const b = m.userData.base;
      m.scale.set(b.s.x * s, b.s.y * s, b.s.z * s);
      m.position.set(b.p.x, b.p.y + k * 0.6, b.p.z);
      m.rotation.set(b.r.x + k * 1.2, b.r.y + k * 0.8, b.r.z);
    });

    // 1 — Framing: tracks extend, studs rise
    const kp = easeOutCubic(clamp(L1 * 2.2));
    plates.forEach((m) => {
      m.visible = kp > 0.001;
      const b = m.userData.base.s;
      m.scale.set(b.x > 1 ? b.x * kp : b.x, b.y, b.z > 1 ? b.z * kp : b.z);
    });
    plates[0].position.x = plates[1].position.x = plates[0].scale.x / 2;
    plates[2].position.z = plates[3].position.z = plates[2].scale.z / 2;
    studs.forEach((m, i) => {
      const k = easeOutCubic(stag(L1, i, studs.length, 0.7));
      m.visible = k > 0.001;
      m.scale.y = Math.max(0.0001, (H - 0.07) * k);
    });
    M.dim.opacity = clamp(L1 * 2) * (1 - clamp(L5 * 1.5)) * 0.9;

    // 2 — Insulation: batts grow up from the bottom track
    batts.forEach((m, i) => {
      const k = easeOutCubic(stag(L2, i, batts.length, 0.65));
      m.visible = k > 0.001;
      m.scale.y = Math.max(0.0001, (H - 0.08) * k);
    });

    // 3 — Drywall: sheets slide in from the room side
    sheets.forEach((m, i) => {
      const k = easeOutCubic(stag(L3, i, sheets.length, 0.6));
      m.visible = k > 0.001;
      const b = m.userData.base.p, n = m.userData.normal;
      const off = (1 - k) * 1.6;
      m.position.set(b.x + n.x * off, b.y + (1 - k) * 0.25, b.z + n.z * off);
    });

    // 4 — Taping: strips run down each seam
    tapes.forEach((m, i) => {
      const k = easeOutCubic(stag(L4, i, tapes.length, 0.5));
      m.visible = k > 0.001;
      m.scale.y = Math.max(0.0001, H * k);
    });

    // 5 — Paint: board + tape blend into one finished colour (seams disappear)
    const p = easeInOutCubic(L5);
    M.boardBack.color.copy(col.board).lerp(col.back, p);
    M.boardSide.color.copy(col.board).lerp(col.side, p);
    M.tapeBack.color.copy(col.tape).lerp(col.back, p);
    M.tapeSide.color.copy(col.tape).lerp(col.side, p);
    M.boardBack.roughness = M.boardSide.roughness = 0.85 - p * 0.25;
    M.boardBack.bumpScale = M.boardSide.bumpScale = 0.25 * (1 - p);
    M.led.emissiveIntensity = easeInOutCubic(clamp((L5 - 0.4) / 0.6)) * 3.2;

    // 5b — Feature wall: felt backing grows up, then oak slats rise one after another
    const kf = easeOutCubic(clamp((L5 - 0.3) / 0.3));
    felt.visible = kf > 0.001;
    felt.scale.y = Math.max(0.0001, SL.h * kf);
    const ls = clamp((L5 - 0.45) / 0.55);
    slats.visible = ls > 0.001;
    if (slats.visible) {
      for (let i = 0; i < slatCount; i++) {
        const k = easeOutCubic(stag(ls, i, slatCount, 0.6));
        dummy.position.set(TAPE_Z + 0.012 + SL.d / 2, SL.y0, SL.z0 + SL.pitch / 2 + i * SL.pitch);
        dummy.scale.set(SL.d, Math.max(0.0001, SL.h * k), SL.w);
        dummy.updateMatrix();
        slats.setMatrixAt(i, dummy.matrix);
      }
      slats.instanceMatrix.needsUpdate = true;
    }
    M.uplight.emissiveIntensity = easeInOutCubic(clamp((L5 - 0.75) / 0.25)) * 2.6;

    // 6 — Flooring: rows slide in, then baseboards drop on
    rows.forEach((m, i) => {
      const k = easeOutCubic(stag(L6, i, rows.length, 0.7));
      m.visible = k > 0.001;
      m.position.x = m.userData.base.p.x + (1 - k) * 4;
    });
    baseboards.forEach((m) => {
      const k = easeOutCubic(clamp((L6 - 0.65) / 0.35));
      m.visible = k > 0.001;
      m.position.y = m.userData.base.p.y + (1 - k) * 0.5;
    });
  }

  function dispose() { disposables.forEach((d) => d.dispose && d.dispose()); }

  update(0);
  return { root, update, dispose, materials: M, size: { W, D, H } };
}

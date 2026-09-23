// Personagens: Gaudí, as criaturas da Poluição e os chefes.
import * as THREE from 'three';
import { mesh, boxG, lathe } from './landmarks.js';
import { mat } from './eco.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, flatShading: true, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1 });
const basic = (color) => new THREE.MeshBasicMaterial({ color });

function pivot(parent, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

// ---------- Antoni Gaudí ----------
export function buildGaudi() {
  const root = new THREE.Group();
  const spin = pivot(root, 0, 0.85, 0); // pivô do rolamento
  const body = pivot(spin, 0, -0.85, 0);
  const coat = std(0x3b342d), pants = std(0x2e2924), skin = std(0xd8b49a), hair = std(0xefebe3, { rough: 1 });
  const shoe = std(0x141210), iron = std(0x3c3c42, { metal: 0.6, rough: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x9be36a, emissive: 0x6fd13a, emissiveIntensity: 1.4, flatShading: true });

  const legs = [];
  for (const s of [-1, 1]) {
    const p = pivot(body, s * 0.13, 0.95, 0);
    p.add(mesh(boxG(0.17, 0.9, 0.2), pants, 0, -0.45, 0));
    p.add(mesh(boxG(0.2, 0.1, 0.32), shoe, 0, -0.9, 0.05));
    legs.push(p);
  }
  body.add(mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.45, 8), coat, 0, 0.95, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.72, 8), coat, 0, 1.32, 0));
  body.add(mesh(boxG(0.64, 0.14, 0.3), coat, 0, 1.66, 0));
  body.add(mesh(boxG(0.14, 0.26, 0.04), hair, 0, 1.55, 0.26)); // colarinho branco

  const head = pivot(body, 0, 1.84, 0);
  head.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), skin, 0, 0, 0));
  head.add(mesh(new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.01, -0.02));
  const beard = mesh(new THREE.ConeGeometry(0.13, 0.34, 7), hair, 0, -0.16, 0.07);
  beard.rotation.x = Math.PI + 0.25;
  head.add(beard);
  head.add(mesh(boxG(0.2, 0.05, 0.05), hair, 0, -0.035, 0.13)); // bigode
  head.add(mesh(new THREE.ConeGeometry(0.03, 0.07, 4), skin, 0, 0.0, 0.16).rotateX(Math.PI / 2));
  for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.018, 4, 3), basic(0x1a1512), s * 0.055, 0.035, 0.135));

  const arms = [];
  for (const s of [-1, 1]) {
    const sh = pivot(body, s * 0.34, 1.62, 0);
    const arm = pivot(sh, 0, 0, 0);
    arm.add(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.62, 6), coat, 0, -0.31, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.065, 6, 5), skin, 0, -0.66, 0));
    arms.push({ sh, arm });
  }
  // Bastão de ferro forjado com espiral e cristal verde
  // arms[0] fica em -x: o braço direito de quem olha para +z
  const staff = pivot(arms[0].arm, 0, -0.66, 0.02);
  staff.add(mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.2, 6), iron, 0, -0.5, 0));
  staff.add(mesh(new THREE.TorusGeometry(0.07, 0.018, 4, 10), iron, 0, -1.0, 0));
  staff.add(mesh(new THREE.TorusGeometry(0.05, 0.016, 4, 10), iron, 0, -0.94, 0).rotateY(Math.PI / 2));
  staff.add(mesh(new THREE.OctahedronGeometry(0.075, 0), glow, 0, -1.14, 0));
  const tip = pivot(staff, 0, -1.14, 0);

  return { root, spin, body, legL: legs[1], legR: legs[0], armL: arms[1].arm, armR: arms[0].arm, shR: arms[0].sh, shL: arms[1].sh, head, tip, glow };
}

// ---------- Casca de Fuligem ----------
export function buildHusk() {
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  const skin = std(0x3a3633, { rough: 1, emissive: 0x000000 });
  const crack = basic(0xff6a2a);
  const legs = [];
  for (const s of [-1, 1]) {
    const p = pivot(body, s * 0.15, 0.85, 0);
    p.add(mesh(boxG(0.17, 0.85, 0.19), skin, 0, -0.42, 0));
    legs.push(p);
  }
  const torso = pivot(body, 0, 0.9, 0);
  torso.rotation.x = 0.35;
  torso.add(mesh(boxG(0.58, 0.8, 0.36), skin, 0, 0.4, 0));
  torso.add(mesh(boxG(0.05, 0.5, 0.02), crack, 0.1, 0.45, 0.19, { cast: false }));
  torso.add(mesh(boxG(0.25, 0.04, 0.02), crack, -0.05, 0.3, 0.19, { cast: false }));
  const head = pivot(torso, 0, 0.92, 0.08);
  head.add(mesh(new THREE.DodecahedronGeometry(0.21, 0), skin, 0, 0, 0));
  for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.035, 4, 3), crack, s * 0.08, 0.02, 0.18, { cast: false }));
  const arms = [];
  for (const s of [-1, 1]) {
    const p = pivot(torso, s * 0.36, 0.72, 0.05);
    p.add(mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.98, 5), skin, 0, -0.49, 0));
    const claw = mesh(new THREE.ConeGeometry(0.08, 0.28, 4), crack, 0, -1.08, 0);
    claw.rotation.x = Math.PI;
    p.add(claw);
    arms.push(p);
  }
  return { root, body, torso, head, legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1], flash: [skin] };
}

// ---------- Névoa Ácida ----------
export function buildWisp() {
  const root = new THREE.Group();
  const coreM = std(0xc9c22a, { emissive: 0xa89a10, ei: 1.3 });
  const core = mesh(new THREE.IcosahedronGeometry(0.34, 1), coreM, 0, 0, 0);
  root.add(core);
  const puffM = new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: 1, transparent: true, opacity: 0.85, flatShading: true });
  const puffs = [];
  for (let i = 0; i < 7; i++) {
    const p = mesh(new THREE.IcosahedronGeometry(0.28 + (i % 3) * 0.08, 0), puffM, 0, 0, 0, { cast: false });
    root.add(p);
    puffs.push(p);
  }
  return { root, core, coreM, puffs, flash: [puffM] };
}

// ---------- Guerreiro-Chaminé (La Pedrera) ----------
export function buildChimneyWarrior(M, isStatic = false) {
  const group = new THREE.Group();
  const body = pivot(group, 0, 0, 0);
  const tm = isStatic ? M.t('chimney', 1, 1) : mat(0xffffff, { map: M.T.chimney, rough: 0.7 });
  body.add(mesh(lathe([[0.75, 0], [0.8, 0.35], [0.55, 1.1], [0.62, 1.7], [0.5, 2.2], [0.68, 2.45], [0, 2.5]], 9), tm, 0, 0, 0));
  const head = pivot(body, 0, 2.5, 0);
  head.add(mesh(lathe([[0.62, 0], [0.66, 0.3], [0.5, 0.7], [0.22, 0.98], [0, 1.02]], 9), isStatic ? M.cream : mat(0xe2d6bb, { rough: 0.8 }), 0, 0, 0));
  const visorM = isStatic ? M.dark : new THREE.MeshBasicMaterial({ color: 0xff6a2a });
  head.add(mesh(boxG(0.5, 0.1, 0.12), visorM, 0, 0.45, 0.55, { cast: false }));
  head.add(mesh(boxG(0.1, 0.42, 0.12), visorM, 0, 0.42, 0.56, { cast: false }));
  const out = { group, root: group, body, head, visorM, flash: [tm] };
  if (!isStatic) {
    const stoneM = mat(0xcfc4ad, { rough: 0.9 });
    out.flash.push(stoneM);
    for (const s of [-1, 1]) {
      const p = pivot(body, s * 0.78, 1.85, 0);
      p.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 6), stoneM, 0, -0.55, 0));
      p.add(mesh(new THREE.DodecahedronGeometry(0.3, 0), stoneM, 0, -1.2, 0));
      out[s < 0 ? 'armL' : 'armR'] = p;
    }
  }
  return out;
}

// ---------- El Drac de Cinza (a salamandra do Park Güell) ----------
export function buildDrac(M) {
  const root = new THREE.Group();
  const skin = mat(0xffffff, { map: M.T.drac, rough: 0.35, metal: 0.1 });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff3a1a });
  const segDefs = [
    [2.7, 0.72], [1.4, 1.12], [0.0, 1.2], [-1.35, 1.0], [-2.5, 0.72], [-3.45, 0.55], [-4.25, 0.4], [-4.95, 0.28], [-5.5, 0.18],
  ];
  const segs = segDefs.map(([z, r]) => {
    const g = pivot(root, 0, 1.3 - (z < -2 ? (-(z + 2)) * 0.12 : 0), z);
    g.add(mesh(new THREE.SphereGeometry(r, 10, 7).scale(1, 0.72, 1.35), skin, 0, 0, 0));
    if (r > 0.3) {
      const sp = mesh(new THREE.ConeGeometry(r * 0.22, r * 0.55, 4), skin, 0, r * 0.72, 0);
      g.add(sp);
    }
    return { g, z };
  });
  const head = pivot(segs[0].g, 0, 0.15, 0.9);
  head.add(mesh(new THREE.SphereGeometry(0.72, 10, 7).scale(0.95, 0.55, 1.35), skin, 0, 0.05, 0.3));
  const jaw = pivot(head, 0, -0.18, -0.1);
  jaw.add(mesh(boxG(0.95, 0.2, 1.3), skin, 0, -0.05, 0.65));
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.13, 6, 5), eyeM, s * 0.42, 0.28, 0.35, { cast: false }));
    for (let i = 0; i < 3; i++) jaw.add(mesh(new THREE.ConeGeometry(0.05, 0.18, 4), mat(0xf2efe6), s * 0.3, 0.12, 0.6 + i * 0.28));
  }
  const legs = [];
  for (const [x, z] of [[-1, 1.4], [1, 1.4], [-0.95, -1.3], [0.95, -1.3]]) {
    const p = pivot(root, x * 1.0, 1.15, z);
    const up = mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.2, 6), skin, x * 0.35, -0.35, 0);
    up.rotation.z = x * 0.9;
    p.add(up);
    p.add(mesh(new THREE.SphereGeometry(0.3, 6, 4).scale(1.2, 0.5, 1.4), skin, x * 0.75, -1.05, 0.15));
    legs.push(p);
  }
  return { root, segs, head, jaw, legs, eyeM, skin, flash: [skin] };
}

// ---------- O Colosso de Fuligem ----------
export function buildColosso(M) {
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  const soot = std(0x2a2522, { rough: 1 });
  const brickM = mat(0x6b3a2a, { map: M.T.brick, rough: 1 });
  const ironM = std(0x1e1e22, { metal: 0.5, rough: 0.5 });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff5a1a });
  const legs = [];
  for (const s of [-1, 1]) {
    const p = pivot(body, s * 1.2, 2.7, 0);
    p.add(mesh(new THREE.CylinderGeometry(0.55, 0.7, 2.7, 8), soot, 0, -1.35, 0));
    p.add(mesh(boxG(1.2, 0.5, 1.6), ironM, 0, -2.6, 0.2));
    legs.push(p);
  }
  const torso = pivot(body, 0, 2.6, 0);
  torso.add(mesh(new THREE.CylinderGeometry(1.55, 1.85, 3.8, 10), brickM, 0, 1.9, 0));
  for (const y of [0.4, 1.9, 3.4]) torso.add(mesh(new THREE.TorusGeometry(1.75 - y * 0.07, 0.1, 5, 16), ironM, 0, y, 0).rotateX(Math.PI / 2));
  const core = mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xff7a2a }), 0, 2.0, 1.75, { cast: false });
  torso.add(core);
  const head = pivot(torso, 0, 4.2, 0);
  head.add(mesh(new THREE.CylinderGeometry(0.95, 1.1, 1.4, 10), soot, 0, 0.5, 0));
  head.add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.25, 10), ironM, 0, 1.25, 0));
  for (const s of [-1, 1]) head.add(mesh(boxG(0.32, 0.14, 0.1), eyeM, s * 0.38, 0.55, 1.02, { cast: false }));
  const stackTops = [pivot(head, 0, 1.4, 0)];
  for (const s of [-1, 1]) {
    const st = pivot(torso, s * 1.35, 3.6, -0.5);
    st.add(mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.2, 8), brickM, 0, 1.1, 0));
    stackTops.push(pivot(st, 0, 2.3, 0));
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = pivot(torso, s * 2.1, 3.2, 0);
    sh.add(mesh(new THREE.SphereGeometry(0.7, 8, 6), soot, 0, 0, 0));
    sh.add(mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.6, 7), soot, 0, -1.4, 0));
    sh.add(mesh(boxG(1.2, 1.2, 1.3), ironM, 0, -3.0, 0));
    arms.push(sh);
  }
  return { root, body, torso, head, armL: arms[0], armR: arms[1], legL: legs[0], legR: legs[1], stackTops, eyeM, core, flash: [soot, brickM] };
}

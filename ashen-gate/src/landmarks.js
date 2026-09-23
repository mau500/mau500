// Obras de Gaudí e o cenário de Barcelona, modeladas com primitivas low-poly.
import * as THREE from 'three';
import { mat } from './eco.js';
import { trencadis, PAL, brick, stone, facade, noise, rng } from './textures.js';

const V2 = THREE.Vector2;
const V3 = THREE.Vector3;

// ---------- utilitários ----------
export function mesh(geo, material, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
export const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const lathe = (profile, seg = 16) => new THREE.LatheGeometry(profile.map(([r, y]) => new V2(Math.max(0, r), y)), seg);

// ---------- materiais ----------
export function createMaterials() {
  const T = {
    guell: trencadis(PAL.guell, { seed: 3 }),
    pavilion: trencadis(PAL.pavilion, { seed: 5, cell: 16 }),
    checker: trencadis(PAL.checker, { seed: 8, cell: 26 }),
    batllo: trencadis(PAL.batllo, { seed: 12, cell: 14 }),
    sagrada: trencadis(PAL.sagrada, { seed: 15 }),
    drac: trencadis(PAL.drac, { seed: 19, cell: 16 }),
    fountain: trencadis(PAL.fountain, { seed: 23 }),
    chimney: trencadis(PAL.chimney, { seed: 29, cell: 22 }),
    brick: brick({}),
    brickPav: brick({ color: '#b07a4a' }),
    stone: stone({}),
    sand: stone({ color: '#b9a07c', seed: 31 }),
    facade: facade({}),
    facade2: facade({ seed: 8, color: '#b7a58a' }),
    noise: noise({ base: 150, spread: 90 }),
  };
  const cache = new Map();
  const M = {
    T,
    // material com textura repetida (cacheado por nome+repetição)
    t(name, rx = 1, ry = rx, opts = {}) {
      const key = `${name}:${rx}:${ry}:${opts.color || ''}`;
      if (cache.has(key)) return cache.get(key);
      const tx = T[name].clone();
      tx.repeat.set(rx, ry);
      tx.needsUpdate = true;
      const m = mat(opts.color || 0xffffff, { map: tx, rough: opts.rough ?? 0.6, metal: opts.metal ?? 0 });
      cache.set(key, m);
      return m;
    },
    iron: mat(0x2c2c31, { rough: 0.45, metal: 0.6 }),
    ironGreen: mat(0x23332c, { rough: 0.5, metal: 0.5 }),
    dark: mat(0x161413, { rough: 1 }),
    white: mat(0xefe9dc, { rough: 0.7 }),
    cream: mat(0xe2d6bb, { rough: 0.8 }),
    gold: mat(0xd8b04a, { rough: 0.35, metal: 0.55 }),
    bronze: mat(0x6f5b36, { rough: 0.5, metal: 0.5 }),
    red: mat(0xb8342b, { rough: 0.6 }),
    leaf: mat(0x4f8f36, { rough: 0.9 }),
    leaf2: mat(0x6fae45, { rough: 0.9 }),
    bark: mat(0x5a4636, { rough: 1 }),
    deadwood: mat(0x3d3631, { rough: 1 }, ),
    yellow: mat(0xd9a92a, { rough: 0.6, metal: 0.2 }),
    cypress: mat(0x2f5a32, { rough: 0.9 }),
    stoneFlat: mat(0xd8cbb0, { rough: 0.9 }),
    sandFlat: mat(0xb39a78, { rough: 0.9 }),
    soil: mat(0x3b2a1e, { rough: 1 }),
    water: new THREE.MeshStandardMaterial({ color: 0x4fb6c9, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.8, emissive: 0x0f4a44, emissiveIntensity: 0.6 }),
    ember: new THREE.MeshBasicMaterial({ color: 0xff6a2a }),
    greenGlow: new THREE.MeshBasicMaterial({ color: 0xa6f07a }),
    roof: mat(0x4d4640, { rough: 1 }),
  };
  for (const [key, name] of [['facadeA', 'facade'], ['facadeB', 'facade2']]) {
    const tx = T[name].clone();
    tx.repeat.set(0.1, 0.1);
    tx.needsUpdate = true;
    M[key] = mat(0xffffff, { map: tx, rough: 0.9 });
  }
  return M;
}

// Cruz de quatro braços (seis pontas) de Gaudí.
export function gaudiCross(material, s = 1) {
  const g = new THREE.Group();
  g.add(mesh(boxG(0.3 * s, 1.4 * s, 0.3 * s), material));
  g.add(mesh(boxG(1.4 * s, 0.3 * s, 0.3 * s), material));
  g.add(mesh(boxG(0.3 * s, 0.3 * s, 1.4 * s), material));
  return g;
}

// ---------- Portão do Dragão (Pavellons Güell) ----------
export function buildDragonGate(M) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    g.add(mesh(boxG(2.2, 7.6, 2.2), M.t('brick', 1, 3), sx * 5.6, 3.8, 0));
    g.add(mesh(boxG(2.7, 0.5, 2.7), M.stoneFlat, sx * 5.6, 7.85, 0));
  }
  // Laranjeira de bronze no pilar (o jardim das Hespérides)
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 6), M.bronze, 0, 0.7, 0));
  tree.add(mesh(new THREE.IcosahedronGeometry(1.1, 0), M.bronze, 0, 1.9, 0));
  const r = rng(4);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, e = (r() - 0.3) * 1.2;
    tree.add(mesh(new THREE.SphereGeometry(0.16, 6, 4), M.gold, Math.cos(a) * 1.0, 1.9 + e * 0.8, Math.sin(a) * 1.0));
  }
  tree.position.set(-5.6, 8.1, 0);
  g.add(tree);

  // Folha do portão, articulada no pilar esquerdo
  const leaf = new THREE.Group();
  leaf.position.set(-4.5, 0, 0);
  const iron = M.iron;
  leaf.add(mesh(boxG(9, 0.22, 0.22), iron, 4.5, 0.3, 0));
  leaf.add(mesh(boxG(9, 0.22, 0.22), iron, 4.5, 6.3, 0));
  leaf.add(mesh(boxG(0.22, 6.2, 0.22), iron, 0.1, 3.3, 0));
  leaf.add(mesh(boxG(0.22, 6.2, 0.22), iron, 8.9, 3.3, 0));
  const bar = boxG(0.06, 5.9, 0.06);
  for (let x = 0.55; x < 8.9; x += 0.5) leaf.add(mesh(bar, iron, x, 3.3, 0, { cast: true }));
  const ring = new THREE.TorusGeometry(0.34, 0.045, 5, 14);
  for (let x = 0.8; x < 8.6; x += 0.8) for (let y = 0.9; y < 2.2; y += 0.75) leaf.add(mesh(ring, iron, x, y, 0.02));
  // O dragão: corpo em tubo com espinhos
  const curve = new THREE.CatmullRomCurve3([
    new V3(1.0, 1.4, 0.18), new V3(2.6, 2.8, 0.2), new V3(4.4, 2.3, 0.22), new V3(6.2, 3.3, 0.2),
    new V3(7.4, 4.7, 0.2), new V3(6.5, 5.7, 0.22), new V3(4.9, 5.3, 0.25),
  ]);
  leaf.add(mesh(new THREE.TubeGeometry(curve, 90, 0.24, 7), iron));
  const spike = new THREE.ConeGeometry(0.1, 0.55, 4);
  for (let t = 0.04; t < 0.93; t += 0.045) {
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const n = new V3(-tan.y, tan.x, 0).normalize();
    const s = mesh(spike, iron, p.x + n.x * 0.3, p.y + n.y * 0.3, p.z);
    s.quaternion.setFromUnitVectors(new V3(0, 1, 0), n);
    leaf.add(s);
  }
  // cabeça com mandíbula aberta
  const head = new THREE.Group();
  head.position.set(4.6, 5.25, 0.25);
  head.add(mesh(boxG(1.1, 0.5, 0.5), iron, -0.3, 0.1, 0));
  const jaw = mesh(boxG(1.0, 0.18, 0.42), iron, -0.35, -0.35, 0);
  jaw.rotation.z = 0.45;
  head.add(jaw);
  for (let i = 0; i < 4; i++) head.add(mesh(new THREE.ConeGeometry(0.05, 0.22, 4), M.white, -0.7 + i * 0.16, -0.12, 0.12));
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff3a1a });
  head.add(mesh(new THREE.SphereGeometry(0.08, 6, 4), eyeM, -0.1, 0.25, 0.26));
  head.add(mesh(new THREE.SphereGeometry(0.08, 6, 4), eyeM, -0.1, 0.25, -0.26));
  leaf.add(head);
  // asa de morcego: leque de varetas
  for (let i = 0; i < 7; i++) {
    const a = 1.9 + i * 0.22, len = 1.6 + Math.sin(i * 0.9) * 0.4 + i * 0.12;
    const rib = mesh(boxG(0.07, len, 0.07), iron, 0, 0, 0.1);
    rib.position.set(3.6 + Math.cos(a) * len * 0.5, 3.1 + Math.sin(a) * len * 0.5, 0.1);
    rib.rotation.z = a - Math.PI / 2;
    leaf.add(rib);
  }
  g.add(leaf);
  return { group: g, leaf, eyes: eyeM };
}

// ---------- Pavilhão de Gengibre (Park Güell / Pavellons) ----------
export function buildPavilion(M, variant = 0) {
  const g = new THREE.Group();
  g.add(mesh(boxG(7, 5, 7), M.t('brickPav', 2, 1.5), 0, 2.5, 0));
  for (const [x, z, ry] of [[0, 3.51, 0], [0, -3.51, 0], [3.51, 0, Math.PI / 2], [-3.51, 0, Math.PI / 2]]) {
    const w = mesh(boxG(1.2, 1.8, 0.1), M.dark, x, 2.6, z);
    w.rotation.y = ry;
    g.add(w);
  }
  const roofProfile = [[0, 0], [4.4, 0], [4.6, 0.35], [4.1, 1.4], [3.0, 2.5], [1.8, 3.2], [0.8, 3.6], [0, 3.75]];
  g.add(mesh(lathe(roofProfile, 14), M.t('pavilion', 4, 2), 0, 5, 0));
  if (variant === 0) {
    // torre com cúpula xadrez e a cruz
    const tw = new THREE.Group();
    tw.position.set(2.4, 0, 2.4);
    tw.add(mesh(new THREE.CylinderGeometry(0.75, 0.9, 10, 10), M.t('brickPav', 1, 3), 0, 5, 0));
    tw.add(mesh(lathe([[0, 0], [1.0, 0], [1.25, 0.8], [1.0, 1.9], [0.45, 2.7], [0, 3.0]], 12), M.t('checker', 3, 2), 0, 10, 0));
    const cross = gaudiCross(M.cream, 0.9);
    cross.position.set(0, 13.7, 0);
    tw.add(cross);
    g.add(tw);
  } else {
    // cogumelo "amanita" no topo
    g.add(mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.0, 8), M.white, 0, 9.4, 0));
    g.add(mesh(lathe([[0, 0], [1.6, 0], [1.5, 0.6], [1.0, 1.1], [0, 1.3]], 12), M.red, 0, 10.3, 0));
    const r = rng(7);
    for (let i = 0; i < 10; i++) {
      const a = r() * Math.PI * 2, d = 0.4 + r() * 0.9;
      g.add(mesh(new THREE.SphereGeometry(0.12, 5, 4), M.white, Math.cos(a) * d, 10.3 + 1.2 - d * 0.6, Math.sin(a) * d));
    }
  }
  return g;
}

// ---------- Sala Hipostila ----------
export function buildHypostyle(M, cols = 5, rows = 4, sp = 4) {
  const g = new THREE.Group();
  const shaft = new THREE.CylinderGeometry(0.5, 0.58, 5.4, 14);
  const cap = boxG(1.5, 0.45, 1.5);
  const base = new THREE.CylinderGeometry(0.75, 0.8, 0.4, 10);
  const pts = [];
  const w = (cols - 1) * sp, d = (rows - 1) * sp;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = i * sp - w / 2, z = j * sp - d / 2;
    g.add(mesh(base, M.stoneFlat, x, 0.2, z));
    g.add(mesh(shaft, M.t('stone', 2, 2), x, 3.1, z));
    g.add(mesh(cap, M.stoneFlat, x, 6.0, z));
    pts.push([x, z]);
  }
  g.add(mesh(boxG(w + 5, 0.8, d + 5), M.t('stone', 6, 4), 0, 6.6, 0));
  // medalhões de trencadís no teto e a borda do "banco" em cima
  for (let i = 0; i < cols - 1; i++) for (let j = 0; j < rows - 1; j++) {
    const med = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 12), M.t('guell', 0.5), i * sp - w / 2 + sp / 2, 6.17, j * sp - d / 2 + sp / 2, { cast: false });
    g.add(med);
  }
  const edge = mesh(boxG(w + 5.2, 1.0, 0.5), M.t('guell', 8, 0.5), 0, 7.4, (d + 5) / 2);
  g.add(edge);
  const edge2 = edge.clone(); edge2.position.z = -(d + 5) / 2; g.add(edge2);
  return { group: g, columns: pts };
}

// ---------- Banco serpenteante (anel da arena) ----------
export function buildSerpentBench(M, R, gap) {
  const g = new THREE.Group();
  const N = 180;
  const pts = [];
  const r = (th) => R + 1.2 * Math.sin(th * 9);
  const t0 = gap / 2, t1 = Math.PI * 2 - gap / 2;
  for (let i = 0; i <= N; i++) {
    const th = t0 + ((t1 - t0) * i) / N;
    pts.push(new V3(Math.cos(th) * r(th), 0, Math.sin(th) * r(th)));
  }
  const seat = boxG(1, 1, 1);
  const tm = M.t('guell', 1, 0.6);
  const im1 = new THREE.InstancedMesh(seat, tm, N);
  const im2 = new THREE.InstancedMesh(seat, M.t('guell', 1, 1.2), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3();
  const colliders = [];
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b) + 0.12;
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    q.setFromAxisAngle(new V3(0, 1, 0), ang);
    const out = new V3(mid.x, 0, mid.z).normalize();
    s.set(0.9, 0.95, len); p.copy(mid).setY(0.48);
    im1.setMatrixAt(i, m4.compose(p, q, s));
    s.set(0.28, 1.7, len); p.copy(mid).addScaledVector(out, 0.55).setY(0.85);
    im2.setMatrixAt(i, m4.compose(p, q, s));
    if (i % 2 === 0) colliders.push([mid.x, mid.z]);
  }
  for (const im of [im1, im2]) { im.castShadow = true; im.receiveShadow = true; g.add(im); }
  return { group: g, colliders, radiusAt: r };
}

// ---------- Fonte (a "fogueira" deste mundo) ----------
export function buildFountain(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.9, 10), M.t('fountain', 3, 0.5), 0, 0.45, 0));
  g.add(mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.2, 10), M.dark, 0, 0.82, 0, { cast: false }));
  const water = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.1, 16), M.water, 0, 0.85, 0, { cast: false });
  water.visible = false;
  g.add(water);
  const ash = mesh(new THREE.ConeGeometry(1.7, 0.8, 9), mat(0x6a655e, { rough: 1, eco: false }), 0, 1.1, 0);
  g.add(ash);
  g.add(mesh(lathe([[0.55, 0], [0.4, 0.8], [0.3, 1.5], [0.55, 1.9], [0.9, 2.1], [0.7, 2.3], [0, 2.35]], 10), M.t('fountain', 1, 1), 0, 0.8, 0));
  // salamandrinha no pilar
  const lizard = new THREE.Group();
  lizard.add(mesh(new THREE.SphereGeometry(0.28, 8, 6).scale(1, 0.6, 2.2), M.t('drac', 0.5), 0, 0, 0));
  lizard.add(mesh(new THREE.SphereGeometry(0.18, 7, 5).scale(1, 0.7, 1.4), M.t('drac', 0.5), 0, 0.05, 0.7));
  lizard.position.set(0.45, 2.0, 0);
  lizard.rotation.set(-1.1, 0, 0);
  g.add(lizard);
  const flame = mesh(new THREE.OctahedronGeometry(0.45, 1), M.greenGlow, 0, 3.6, 0, { cast: false });
  flame.visible = false;
  g.add(flame);
  return { group: g, water, ash, flame };
}

// ---------- Casa Batlló (fachada voltada para +Z local) ----------
export function buildBatllo(M) {
  const g = new THREE.Group();
  const W = 15, H = 20, D = 14;
  g.add(mesh(boxG(W, H, D), M.t('stone', 3, 4), 0, H / 2, 0));
  // fachada de cacos de vidro e cerâmica
  g.add(mesh(boxG(W - 0.4, H - 5.5, 0.3), M.t('batllo', 5, 5), 0, 5.5 + (H - 5.5) / 2, D / 2 + 0.1));
  // térreo: janelões e colunas "ósseas"
  g.add(mesh(boxG(W - 1, 4.8, 0.2), M.dark, 0, 2.6, D / 2 + 0.05));
  const bone = lathe([[0.32, 0], [0.22, 0.6], [0.2, 1.8], [0.34, 2.4], [0.2, 3.0], [0.2, 4.2], [0.45, 4.8], [0.6, 5.2], [0, 5.25]], 8);
  for (let i = 0; i < 6; i++) g.add(mesh(bone, M.cream, -6 + i * 2.4, 0, D / 2 + 0.7));
  g.add(mesh(boxG(W, 0.6, 1.4), M.cream, 0, 5.4, D / 2 + 0.6));
  // varandas em forma de máscara
  const mask = new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.7, 0.7);
  mask.rotateX(Math.PI / 2);
  const eye = new THREE.CircleGeometry(0.22, 8);
  for (let fl = 0; fl < 4; fl++) {
    for (let c = 0; c < 3; c++) {
      const x = -4.5 + c * 4.5, y = 8 + fl * 3.2;
      const m = mesh(mask, M.white, x, y, D / 2 + 0.25);
      g.add(m);
      for (const ex of [-0.35, 0.35]) {
        const e = mesh(eye, M.dark, x + ex, y + 0.1, D / 2 + 0.95, { cast: false });
        g.add(e);
      }
      g.add(mesh(boxG(1.2, 1.9, 0.1), M.dark, x, y - 0.3, D / 2 + 0.28, { cast: false }));
    }
  }
  // telhado: o dorso do dragão
  const scale = new THREE.SphereGeometry(1, 8, 5).scale(0.9, 0.55, 1.5);
  const cols = ['#3f8f5a', '#4c9b6b', '#3b7fb8', '#2d5f93', '#6b5aa8', '#a86aa0', '#d98fb0', '#e9a0a0'];
  const N = 16;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const x = -W / 2 + 1.2 + u * (W - 2.4);
    const y = H + 0.5 + Math.sin(u * Math.PI) * 3.4;
    const col = cols[Math.floor(u * (cols.length - 0.01))];
    const sc = mesh(scale, mat(col, { rough: 0.35, metal: 0.25 }), x, y, D / 2 - 2.5);
    sc.rotation.z = (u - 0.5) * 1.6;
    g.add(sc);
    const sc2 = sc.clone(); sc2.position.z = D / 2 - 4.5; sc2.position.y -= 0.5; g.add(sc2);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 6).rotateZ(Math.PI / 2).scale(W * 1.7, 1, 1), M.cream, 0, H + 0.2, D / 2 - 3.5));
  // torre com o bulbo e a cruz
  const tw = new THREE.Group();
  tw.position.set(-W / 2 + 1.4, H, D / 2 - 1.4);
  tw.add(mesh(new THREE.CylinderGeometry(0.8, 0.95, 4.5, 10), M.t('batllo', 1, 2), 0, 2.25, 0));
  tw.add(mesh(new THREE.SphereGeometry(0.9, 10, 8), M.gold, 0, 5.0, 0));
  const cr = gaudiCross(M.gold, 1.1);
  cr.position.y = 6.5;
  tw.add(cr);
  g.add(tw);
  return g;
}

// ---------- La Pedrera / Casa Milà ----------
export function buildPedrera(M, chimneyBuilder) {
  const g = new THREE.Group();
  const shape = (scale, k, amp = 0.9) => {
    const s = new THREE.Shape();
    const n = 72;
    for (let i = 0; i <= n; i++) {
      const th = (i / n) * Math.PI * 2;
      const c = Math.abs(Math.cos(th)), si = Math.abs(Math.sin(th));
      let rr = 12.5 / Math.pow(Math.pow(c, 4) + Math.pow(si, 4), 0.25);
      rr += amp * Math.sin(th * 7 + k * 0.9) * (1 + 0.35 * Math.sin(th * 3 + k));
      rr *= scale;
      const x = Math.cos(th) * rr, y = Math.sin(th) * rr;
      i ? s.lineTo(x, y) : s.moveTo(x, y);
    }
    return s;
  };
  const ext = (sh, depth) => {
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 2, curveSegments: 4 });
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  const stoneM = M.t('stone', 0.12, 0.12);
  const floorH = 3.2;
  for (let k = 0; k < 6; k++) {
    const y = k * floorH;
    g.add(mesh(ext(shape(0.93, k, 0.6), floorH - 1.0), M.dark, 0, y, 0));
    g.add(mesh(ext(shape(1.0, k), 1.0), stoneM, 0, y + floorH - 1.0, 0));
  }
  // sótão de arcos brancos e terraço
  g.add(mesh(ext(shape(0.9, 7, 0.5), 1.8), M.white, 0, 6 * floorH, 0));
  g.add(mesh(ext(shape(0.92, 8, 0.7), 0.5), stoneM, 0, 6 * floorH + 1.8, 0));
  // varandas de ferro retorcido (algas)
  const knot = new THREE.TorusKnotGeometry(0.45, 0.07, 36, 4, 2, 5);
  const r = rng(33);
  for (let k = 1; k < 6; k++) {
    for (let i = 0; i < 10; i++) {
      const th = (i / 10) * Math.PI * 2 + k * 0.3;
      const c = Math.abs(Math.cos(th)), si = Math.abs(Math.sin(th));
      const rr = 12.5 / Math.pow(Math.pow(c, 4) + Math.pow(si, 4), 0.25) + 0.9 * Math.sin(th * 7 + k * 0.9) + 0.4;
      if (r() < 0.35) continue;
      const kn = mesh(knot, M.iron, Math.cos(th) * rr, k * floorH - 0.3, -Math.sin(th) * rr);
      kn.scale.set(1.4, 0.8, 0.6);
      kn.rotation.y = th + Math.PI / 2;
      g.add(kn);
    }
  }
  // guerreiros-chaminé decorativos no terraço
  const roofY = 6 * floorH + 2.3;
  const spots = [[-6, -5], [5, -7], [7, 4], [-3, 7], [0, 0], [-8, 3]];
  for (const [x, z] of spots) {
    const ch = chimneyBuilder(M, true);
    ch.group.position.set(x, roofY, z);
    ch.group.rotation.y = r() * Math.PI * 2;
    g.add(ch.group);
  }
  // saídas de escada com trencadís
  for (const [x, z] of [[-2, -3], [4, 2]]) {
    g.add(mesh(lathe([[1.4, 0], [1.3, 1.5], [0.9, 2.6], [0.3, 3.4], [0, 3.6]], 10), M.t('chimney', 2, 1), x, roofY, z));
  }
  return g;
}

// ---------- Sagrada Família ----------
function towerProfile(H, r0) {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    pts.push([r0 * (1 - Math.pow(u, 1.25) * 0.8) * (i === 0 ? 1.08 : 1), u * H]);
  }
  pts.push([0, H + 0.01]);
  return pts;
}
function belltower(M, H, r0) {
  const g = new THREE.Group();
  g.add(mesh(lathe(towerProfile(H, r0), 12), M.t('sand', 2, 8), 0, 0, 0));
  // anéis de janelas em espiral
  const band = new THREE.TorusGeometry(1, 0.12, 4, 14);
  for (let i = 1; i < 8; i++) {
    const u = i / 9;
    const rr = r0 * (1 - Math.pow(u, 1.25) * 0.8) + 0.05;
    const b = mesh(band, M.dark, 0, u * H, 0, { cast: false });
    b.scale.set(rr, rr, 1);
    b.rotation.x = Math.PI / 2;
    g.add(b);
  }
  // pináculo de trencadís (mitra) com esferas douradas
  const topR = r0 * 0.2;
  const fin = new THREE.Group();
  fin.position.y = H - 0.2;
  fin.add(mesh(lathe([[topR, 0], [topR * 1.9, 1.6], [topR * 2.1, 3.4], [topR * 1.4, 5.0], [0.3, 6.6], [0, 7.0]], 10), M.t('sagrada', 2, 2), 0, 0, 0));
  const ball = new THREE.SphereGeometry(0.42, 8, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    fin.add(mesh(ball, M.white, Math.cos(a) * topR * 2.2, 3.3, Math.sin(a) * topR * 2.2));
  }
  const cr = gaudiCross(M.gold, 1.0);
  cr.position.y = 7.9;
  fin.add(cr);
  g.add(fin);
  return g;
}
function pointedArch(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h * 0.55);
  s.quadraticCurveTo(-w / 2, h * 0.92, 0, h);
  s.quadraticCurveTo(w / 2, h * 0.92, w / 2, h * 0.55);
  s.lineTo(w / 2, 0);
  s.lineTo(-w / 2, 0);
  return s;
}
export function buildSagrada(M) {
  const g = new THREE.Group();
  const W = 56, H = 26, D = 34;
  g.add(mesh(boxG(W, H, D), M.t('sand', 6, 3), 0, H / 2, 0));
  // telhado de naves com empenas pontiagudas
  for (let i = -2; i <= 2; i++) {
    const roof = mesh(new THREE.ConeGeometry(5.2, 9, 4), M.t('sand', 1, 1), i * 10, H + 4.4, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 3.2);
    g.add(roof);
  }
  // Fachada da Natividade (voltada para +Z)
  const fz = D / 2;
  const portals = [[-12, 8, 15], [0, 11, 21], [12, 8, 15]];
  for (const [x, w, h] of portals) {
    const frame = new THREE.ExtrudeGeometry(pointedArch(w + 2.4, h + 2.4), { depth: 1.5, bevelEnabled: false });
    g.add(mesh(frame, M.t('sand', 0.3, 0.3), x, 0, fz));
    const hole = new THREE.ShapeGeometry(pointedArch(w, h));
    g.add(mesh(hole, M.dark, x, 0, fz + 1.55, { cast: false }));
    // "gotejamento" escultórico
    for (let i = 0; i < 14; i++) {
      const u = i / 13;
      const drip = mesh(new THREE.ConeGeometry(0.28, 1.4 + (i % 3) * 0.6, 5), M.t('sand', 0.2), x - w / 2 + u * w, h * (0.62 + Math.sin(u * Math.PI) * 0.3) + 0.9, fz + 1.4);
      drip.rotation.x = Math.PI;
      g.add(drip);
    }
  }
  // colunas-árvore do pórtico
  const colGeo = lathe([[0.7, 0], [0.55, 4], [0.5, 9], [0.9, 10.5], [0, 11]], 10);
  for (const x of [-6.2, 6.2]) g.add(mesh(colGeo, M.stoneFlat, x, 0, fz + 2.3));
  // cipreste da vida com pombas brancas
  const cy = mesh(new THREE.ConeGeometry(2.2, 12, 8), M.cypress, 0, 30, fz + 1);
  g.add(cy);
  const r = rng(5);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, yy = 25 + r() * 10, rr = 2.2 * (1 - (yy - 24) / 12) + 0.3;
    g.add(mesh(new THREE.SphereGeometry(0.25, 6, 4).scale(1, 0.7, 1.6), M.white, Math.cos(a) * rr, yy, fz + 1 + Math.sin(a) * rr));
  }
  // torres
  const towers = [];
  for (const [x, h] of [[-19, 46], [-7, 52], [7, 52], [19, 46]]) towers.push([x, fz - 2, h, 3.6, H - 6]);
  for (const [x, h] of [[-19, 42], [-7, 48], [7, 48], [19, 42]]) towers.push([x, -fz + 2, h, 3.4, H - 6]);
  for (const [x, z] of [[-8, 5], [8, 5], [-8, -7], [8, -7]]) towers.push([x, z, 44, 3.2, H]);
  towers.push([0, -9, 40, 3.6, H]);
  towers.push([0, -1, 58, 5.0, H]);
  for (const [x, z, h, rr, y0] of towers) {
    const t = belltower(M, h, rr);
    t.position.set(x, y0, z);
    g.add(t);
  }
  // estrela de Jesus no topo (acende ao restaurar)
  const star = gaudiCross(M.greenGlow, 2.4);
  star.position.set(0, H + 58 + 9, -1);
  star.visible = false;
  g.add(star);
  // a eterna obra: um guindaste
  const crane = buildCrane(M);
  crane.position.set(24, 0, -6);
  g.add(crane);
  return { group: g, star };
}

export function buildCrane(M) {
  const g = new THREE.Group();
  const H = 70;
  const bar = boxG(0.25, H, 0.25);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(mesh(bar, M.yellow, x, H / 2, z));
  const diag = boxG(0.12, 2.9, 0.12);
  for (let y = 1; y < H; y += 2.5) {
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const d = mesh(diag, M.yellow, 0, y + 1, 0, { cast: false });
      d.rotation.set(0, ry, 0.72);
      d.position.x = Math.cos(ry) * 1; d.position.z = -Math.sin(ry) * 1;
      g.add(d);
    }
  }
  g.add(mesh(boxG(40, 1.2, 1.2), M.yellow, -10, H + 0.6, 0));
  g.add(mesh(boxG(4, 3, 3), M.stoneFlat, 7, H - 1, 0));
  g.add(mesh(boxG(0.05, 20, 0.05), M.iron, -26, H - 10, 0, { cast: false }));
  return g;
}

// ---------- Poste de Gaudí (Plaça Reial) ----------
export function buildLamp(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.8, 8), M.stoneFlat, 0, 0.4, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.18, 4.6, 8), M.ironGreen, 0, 3.0, 0));
  g.add(mesh(new THREE.TorusGeometry(0.28, 0.06, 5, 10), M.gold, 0, 1.4, 0).rotateX(Math.PI / 2));
  const lampM = new THREE.MeshStandardMaterial({ color: 0x302a22, emissive: 0xffc070, emissiveIntensity: 0 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const arm = mesh(boxG(0.07, 0.07, 1.1), M.ironGreen, Math.cos(a) * 0.5, 5.1, Math.sin(a) * 0.5);
    arm.rotation.y = -a + Math.PI / 2;
    g.add(arm);
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.4, 6), lampM, Math.cos(a) * 1.0, 5.3, Math.sin(a) * 1.0));
  }
  // capacete alado de Mercúrio
  g.add(mesh(new THREE.SphereGeometry(0.35, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.ironGreen, 0, 5.4, 0));
  for (const s of [-1, 1]) {
    const w = mesh(boxG(0.04, 0.35, 0.5), M.gold, s * 0.34, 5.65, 0);
    w.rotation.z = s * 0.5;
    g.add(w);
  }
  g.userData.lampM = lampM;
  return g;
}

// ---------- Quarteirão do Eixample (esquinas chanfradas de Cerdà) ----------
export function buildBlock(M, size, h, seed) {
  const s = new THREE.Shape();
  const a = size / 2, c = size * 0.2;
  s.moveTo(-a + c, -a); s.lineTo(a - c, -a); s.lineTo(a, -a + c); s.lineTo(a, a - c);
  s.lineTo(a - c, a); s.lineTo(-a + c, a); s.lineTo(-a, a - c); s.lineTo(-a, -a + c); s.lineTo(-a + c, -a);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const fac = seed % 2 ? M.facadeA : M.facadeB;
  const g = new THREE.Group();
  g.add(mesh(geo, [M.roof, fac], 0, 0, 0));
  const r = rng(seed);
  for (let i = 0; i < 3; i++) g.add(mesh(boxG(1.5, 1.5, 1.5), M.stoneFlat, (r() - 0.5) * size * 0.6, h + 0.75, (r() - 0.5) * size * 0.6));
  return g;
}

// ---------- Chaminé industrial (fonte de fuligem) ----------
export function buildSmokestack(M, h = 26) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.9, 1.5, h, 10), M.t('brick', 2, 6), 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.15, 1.0, 1.2, 10), M.dark, 0, h, 0));
  // trepadeiras que crescem quando a chaminé se apaga
  const vines = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const y = 1 + (i % 5) * h * 0.17;
    vines.add(mesh(new THREE.IcosahedronGeometry(0.8 + (i % 3) * 0.3, 0), M.leaf, Math.cos(a) * 1.3, y, Math.sin(a) * 1.3));
  }
  vines.scale.setScalar(0.001);
  g.add(vines);
  return { group: g, top: new V3(0, h + 0.8, 0), vines };
}

// ---------- Árvores ----------
export function buildDeadTree(M, seed) {
  const g = new THREE.Group();
  const r = rng(seed);
  const h = 3 + r() * 2.5;
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.3, h, 6), M.deadwood, 0, h / 2, 0));
  const leaves = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2, len = 1.2 + r() * 1.4;
    const b = mesh(new THREE.CylinderGeometry(0.05, 0.1, len, 5), M.deadwood, 0, 0, 0);
    b.position.set(Math.cos(a) * len * 0.35, h * (0.6 + r() * 0.35), Math.sin(a) * len * 0.35);
    b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    g.add(b);
    leaves.add(mesh(new THREE.IcosahedronGeometry(0.9 + r() * 0.5, 0), r() > 0.5 ? M.leaf : M.leaf2, Math.cos(a) * len * 0.7, h * 0.75 + len * 0.5, Math.sin(a) * len * 0.7));
  }
  leaves.add(mesh(new THREE.IcosahedronGeometry(1.4, 0), M.leaf, 0, h + 0.6, 0));
  leaves.scale.setScalar(0.001);
  g.add(leaves);
  return { group: g, leaves };
}

// Árvore-coluna gaudiniana: tronco que se ramifica como as colunas da Sagrada Família.
export function buildLifeTree(M, seed) {
  const g = new THREE.Group();
  const r = rng(seed);
  g.add(mesh(lathe([[0.45, 0], [0.3, 0.6], [0.26, 2.2], [0.34, 2.6], [0, 2.7]], 8), M.bark, 0, 0, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    const b = mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.2, 6), M.bark, Math.cos(a) * 0.55, 3.3, Math.sin(a) * 0.55);
    b.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
    g.add(b);
    g.add(mesh(new THREE.IcosahedronGeometry(1.1 + r() * 0.5, 0), i % 2 ? M.leaf : M.leaf2, Math.cos(a) * 1.3, 4.6 + r() * 0.6, Math.sin(a) * 1.3));
  }
  g.add(mesh(new THREE.IcosahedronGeometry(1.5, 0), M.leaf2, 0, 5.4, 0));
  const flowerCols = [0xf2d34a, 0xe86a8a, 0xf4f0e6, 0xd9492f];
  for (let i = 0; i < 8; i++) {
    const a = r() * Math.PI * 2, d = 0.8 + r() * 1.2;
    g.add(mesh(new THREE.SphereGeometry(0.16, 5, 4), mat(flowerCols[i % 4], { eco: false }), Math.cos(a) * d, 4.4 + r() * 2, Math.sin(a) * d));
  }
  return g;
}

// ---------- Altar do trencadís ----------
export function buildAltar(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 8), M.stoneFlat, 0, 0.25, 0));
  g.add(mesh(lathe([[0.45, 0], [0.35, 0.6], [0.5, 1.0], [0.9, 1.25], [0.7, 1.4], [0, 1.42]], 8), M.t('guell', 1, 1), 0, 0.5, 0));
  const gem = mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshStandardMaterial({ color: 0x9bd466, emissive: 0x4a8a2a, emissiveIntensity: 0.4, flatShading: true }), 0, 2.4, 0);
  g.add(gem);
  return { group: g, gem };
}

// ---------- Portal da Natividade (barreira de fuligem) ----------
export function buildPortalBarrier(M) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    g.add(mesh(lathe([[1.6, 0], [1.3, 3], [1.0, 7], [0.6, 10], [0, 11]], 10), M.t('sand', 1, 2), sx * 7, 0, 0));
  }
  const vines = new THREE.Group();
  const r = rng(51);
  const vm = mat(0x1f1b19, { rough: 1, eco: false });
  for (let i = 0; i < 46; i++) {
    const x = -6 + r() * 12, len = 4 + r() * 5;
    const v = mesh(new THREE.CylinderGeometry(0.08 + r() * 0.12, 0.05, len, 5), vm, x, 8 - len / 2 + 1, (r() - 0.5) * 0.6);
    v.rotation.z = (r() - 0.5) * 0.3;
    vines.add(v);
  }
  const smog = mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshBasicMaterial({ color: 0x151210, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }), 0, 4.5, 0, { cast: false });
  vines.add(smog);
  vines.add(mesh(boxG(14.5, 1.2, 1.2), M.t('sand', 3, 0.3), 0, 9.5, 0));
  g.add(vines);
  return { group: g, vines, smog };
}

// ---------- Muro de névoa (entrada de chefe) ----------
const FOG_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FOG_FRAG = `
uniform float uTime; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 p = vUv * vec2(6.0, 4.0);
  float v = n(p + vec2(uTime*0.3, -uTime*0.5)) * 0.6 + n(p*2.1 - vec2(uTime*0.4, uTime*0.2)) * 0.4;
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  gl_FragColor = vec4(vec3(0.85, 0.9, 0.82) * (0.7 + v * 0.5), (0.25 + v * 0.45) * edge);
}`;
export function buildFogWall(w, h) {
  const m = new THREE.ShaderMaterial({ vertexShader: FOG_VERT, fragmentShader: FOG_FRAG, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  me.position.y = h / 2;
  me.renderOrder = 4;
  return me;
}

// ---------- Muro de tijolo ----------
export function buildWall(M, len, h = 4, thick = 1) {
  return mesh(boxG(len, h, thick), M.t('brick', len / 5, h / 5), 0, h / 2, 0);
}

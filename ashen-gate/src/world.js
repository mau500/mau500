// Monta o mundo, as interações e a transição visual cinza -> verde.
import * as THREE from 'three';
import { Colliders, lerp, smooth01 } from './physics.js';
import { ECO, ecoPatch, addZone, updateZones, greenAt, zones, mat } from './eco.js';
import * as L from './landmarks.js';
import { buildChimneyWarrior } from './models.js';
import { noise, panot, glyph, rng } from './textures.js';
import { COL } from './fx.js';
import {
  BOUNDS, FOUNTAINS, SOILS, SHARDS, SEEDS, MESSAGES, ARENAS, ALTARS, CLEAR_RECTS, CLEAR_CIRCLES,
} from './layout.js';

const V3 = THREE.Vector3;
const C = (h) => new THREE.Color(h);

const ENV = {
  ash: { top: C('#3d3935'), horizon: C('#7a7268'), sun: C('#d6c2a6'), sunI: 1.9, hemiSky: C('#a39a8e'), hemiGround: C('#3d362f'), hemiI: 1.55, near: 20, far: 160 },
  green: { top: C('#3f86cf'), horizon: C('#d4e6e6'), sun: C('#fff0d0'), sunI: 2.8, hemiSky: C('#c4dcff'), hemiGround: C('#4d5a2c'), hemiI: 1.25, near: 90, far: 480 },
};

const SKY_V = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_F = `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uTop, pow(h, 0.55));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSun * (pow(s, 90.0) * 1.2 + pow(s, 8.0) * 0.18);
  if (d.y < 0.0) c = uHorizon * 0.92;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export class World {
  constructor(G) {
    this.G = G;
    this.scene = G.scene;
    this.col = new Colliders();
    this.M = L.createMaterials();
    this.inter = [];
    this.fountains = {};
    this.soils = [];
    this.pickups = [];
    this.trees = [];
    this.deadTrees = [];
    this.stacks = [];
    this.lamps = [];
    this.fogWalls = {};
    this.altars = {};
    this.works = {};
    this.time = 0;
    this.ecoVis = 0;
    this.greenTimer = 0;
    this.rng = rng(99);

    this.buildEnv();
    this.buildGround();
    this.buildCourtyard();
    this.buildPlaza();
    this.buildPark();
    this.buildPasseig();
    this.buildSagrada();
    this.buildCity();
    this.buildGrass();
    this.buildCollectibles();
    this.buildProps();
  }

  add(obj, x = 0, y = 0, z = 0, ry = 0) {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    this.scene.add(obj);
    return obj;
  }

  addInteract(o) {
    const it = { r: 2.4, enabled: true, ...o };
    this.inter.push(it);
    return it;
  }

  // ---------------- ambiente ----------------
  buildEnv() {
    const s = this.scene;
    this.sunDir = new V3(-0.38, 0.7, 0.5).normalize();
    this.skyU = { uTop: { value: ENV.ash.top.clone() }, uHorizon: { value: ENV.ash.horizon.clone() }, uSun: { value: ENV.ash.sun.clone() }, uSunDir: { value: this.sunDir } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false }));
    sky.renderOrder = -1;
    this.sky = sky;
    s.add(sky);
    s.fog = new THREE.Fog(ENV.ash.horizon.clone(), ENV.ash.near, ENV.ash.far);

    this.hemi = new THREE.HemisphereLight(ENV.ash.hemiSky.clone(), ENV.ash.hemiGround.clone(), ENV.ash.hemiI);
    s.add(this.hemi);
    const sun = new THREE.DirectionalLight(ENV.ash.sun.clone(), ENV.ash.sunI);
    sun.castShadow = true;
    const small = matchMedia('(pointer: coarse)').matches;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    const sc = sun.shadow.camera;
    sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 260;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    s.add(sun);
    s.add(sun.target);
    this.sun = sun;

    // luzes das fontes: criadas desde já para não recompilar shaders depois
    this.fLights = FOUNTAINS.map((f) => {
      const l = new THREE.PointLight(0x9be36a, 0, 26, 1.6);
      l.position.set(f.x, 3.4, f.z);
      s.add(l);
      return l;
    });
  }

  buildGround() {
    const tx = noise({ base: 140, spread: 110, blobs: 1600, seed: 12 });
    tx.repeat.set(90, 90);
    tx.colorSpace = THREE.NoColorSpace;
    const gm = new THREE.MeshStandardMaterial({ map: tx, roughness: 1 });
    ecoPatch(gm, 'ground');
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), gm);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const pt = panot({});
    const paths = [
      [0, 30, 8, 80],     // pátio -> praça -> norte
      [0, -30, 8, 64],
      [-36, 0, 56, 7, 0], // estrada oeste
      [34, 8, 44, 7],     // estrada leste
      [70, 3, 16, 146],   // Passeig de Gràcia
      [0, -118, 70, 56],  // praça da Sagrada Família
    ];
    for (const [x, z, w, d] of paths) {
      const t = pt.clone();
      t.repeat.set(w / 2.5, d / 2.5);
      t.needsUpdate = true;
      const m = mat(0xffffff, { map: t, rough: 0.95 });
      m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.02, z);
      p.receiveShadow = true;
      this.scene.add(p);
    }
    const t2 = pt.clone(); t2.repeat.set(14, 14); t2.needsUpdate = true;
    const pm = mat(0xffffff, { map: t2, rough: 0.95 });
    pm.polygonOffset = true; pm.polygonOffsetFactor = -1; pm.polygonOffsetUnits = -1;
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(18, 40), pm);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.025, 22);
    plaza.receiveShadow = true;
    this.scene.add(plaza);
  }

  wall(x, z, len, rot = 0, h = 4.5, material = null) {
    const w = L.mesh(L.boxG(len, h, 1.2), material || this.M.t('brick', len / 5, h / 5), x, h / 2, z);
    w.rotation.y = rot;
    this.scene.add(w);
    this.col.box(x, z, len / 2, 0.6, rot, 'wall');
  }

  // ---------------- Pátio dos Pavilhões e o Portão do Dragão ----------------
  buildCourtyard() {
    const M = this.M;
    this.wall(-23.35, 68, 33.3);
    this.wall(23.35, 68, 33.3);
    this.wall(-40, 90, 44, Math.PI / 2);
    this.wall(40, 90, 44, Math.PI / 2);
    this.wall(0, 112, 81);
    const gate = L.buildDragonGate(M);
    this.add(gate.group, 0, 0, 68);
    this.gate = gate;
    this.col.box(-5.6, 68, 1.1, 1.1);
    this.col.box(5.6, 68, 1.1, 1.1);
    this.gateCol = this.col.box(0, 68, 4.6, 0.4, 0, 'gate');
    this.gateOpen = 0;
    this.gateTarget = 0;
    this.gateInter = this.addInteract({
      x: 0, z: 70.5, r: 3.2,
      label: () => (this.gateTarget ? null : 'Abrir o Portão do Dragão'),
      act: () => this.G.game.openDragonGate(),
    });
    for (const [x, v] of [[-17, 0], [17, 1]]) {
      const p = L.buildPavilion(M, v);
      this.add(p, x, 0, 80, v ? -0.2 : 0.2);
      this.col.box(x, 80, 3.7, 3.7, v ? -0.2 : 0.2);
    }
    for (const x of [-30, 30]) for (const z of [76, 102]) {
      const lamp = L.buildLamp(M);
      this.add(lamp, x, 0, z);
      this.lamps.push(lamp);
      this.col.circle(x, z, 0.6);
    }
  }

  buildPlaza() {
    for (const [x, z] of [[-13, 9], [13, 9], [-13, 35], [13, 35], [-8, 58], [8, 58]]) {
      const lamp = L.buildLamp(this.M);
      this.add(lamp, x, 0, z);
      this.lamps.push(lamp);
      this.col.circle(x, z, 0.6);
    }
  }

  // ---------------- Park Güell ----------------
  buildPark() {
    const M = this.M;
    for (const [z, v] of [[-14, 1], [14, 0]]) {
      const p = L.buildPavilion(M, v);
      this.add(p, -58, 0, z, Math.PI / 2);
      this.col.box(-58, z, 3.7, 3.7);
    }
    const hyp = L.buildHypostyle(M);
    this.add(hyp.group, -88, 0, 0);
    for (const [x, z] of hyp.columns) this.col.circle(-88 + x, z, 0.62);

    const A = ARENAS.drac;
    const bench = L.buildSerpentBench(M, A.R, 0.46);
    this.add(bench.group, A.cx, 0, A.cz);
    for (const [x, z] of bench.colliders) this.col.circle(A.cx + x, A.cz + z, 0.95, 'low');
    const sandT = noise({ base: 200, spread: 40, seed: 44 });
    sandT.repeat.set(8, 8);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(A.R + 2.2, 48), mat(0xc9b48e, { map: sandT, rough: 1 }));
    floor.material.polygonOffset = true; floor.material.polygonOffsetFactor = -1;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(A.cx, 0.03, A.cz);
    floor.receiveShadow = true;
    this.scene.add(floor);
    // pedestal da salamandra
    const ped = new THREE.Group();
    ped.add(L.mesh(L.boxG(6, 1.0, 9), M.t('stone', 2, 2), 0, 0.5, 0));
    ped.add(L.mesh(L.boxG(4.4, 0.8, 7.5), M.t('guell', 2, 2), 0, 1.4, 0));
    this.add(ped, -144, 0, 0);
    this.col.box(-144, 0, 3, 4.5);
    this.dracPedestal = new V3(-144, 1.8, 0);
    this.buildFog('drac', A.fog);

    // árvores secas do parque
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const x = A.cx + Math.cos(a) * (A.R + 8 + (i % 3) * 3);
      const z = A.cz + Math.sin(a) * (A.R + 8 + (i % 3) * 3);
      if (x > -104 && Math.abs(z) < 10) continue;
      this.deadTree(x, z);
    }
  }

  buildFog(id, f) {
    const m = L.buildFogWall(f.w, 7);
    m.position.set(f.x, 3.5, f.z);
    m.rotation.y = f.rot;
    this.scene.add(m);
    const c = this.col.box(f.x, f.z, f.w / 2, 0.4, f.rot, 'fog');
    const it = this.addInteract({
      x: f.x, z: f.z, r: 3.4,
      label: () => (this.G.enemies.activeBoss ? null : 'Atravessar a névoa'),
      act: () => this.G.game.enterFog(id),
    });
    this.fogWalls[id] = { mesh: m, col: c, it, removed: false };
  }

  removeFog(id) {
    const f = this.fogWalls[id];
    if (!f || f.removed) return;
    f.removed = true;
    f.mesh.visible = false;
    f.col.on = false;
    f.it.enabled = false;
  }

  // ---------------- Passeig de Gràcia ----------------
  buildPasseig() {
    const M = this.M;
    const batllo = L.buildBatllo(M);
    this.add(batllo, 92, 0, -25, -Math.PI / 2);
    this.col.box(92, -25, 7.5, 7.8, -Math.PI / 2);
    const ped = L.buildPedrera(M, buildChimneyWarrior);
    this.add(ped, 98, 0, 42);
    this.col.circle(98, 42, 13.2);
    // vizinhos da "Manzana de la Discordia"
    for (const [z, h, f] of [[-42, 17, 'facadeA'], [-8, 19, 'facadeB'], [8, 16, 'facadeA']]) {
      const b = L.mesh(L.boxG(16, h, 16), [M[f], M[f], M.roof, M.roof, M[f], M[f]], 94, h / 2, z);
      this.scene.add(b);
      this.col.box(94, z, 8, 8);
    }
    for (let z = -60; z <= 70; z += 20) {
      for (const x of [62.5, 77.5]) {
        const lamp = L.buildLamp(M);
        this.add(lamp, x, 0, z);
        this.lamps.push(lamp);
        this.col.circle(x, z, 0.6);
      }
    }
    for (const [id, a] of Object.entries(ALTARS)) {
      const alt = L.buildAltar(M);
      this.add(alt.group, a.x, 0, a.z);
      this.col.circle(a.x, a.z, 1.2);
      this.altars[id] = { ...alt, def: a };
      this.addInteract({
        x: a.x, z: a.z, r: 3.0,
        label: () => {
          const S = this.G.state;
          if (S.restored.includes(id)) return null;
          return S.shards >= a.need ? `Restaurar ${a.name} (${a.need} trencadís)` : `Altar de ${a.name}: ${S.shards}/${a.need} trencadís`;
        },
        act: () => this.G.game.restoreAltar(id),
      });
    }
  }

  // ---------------- Sagrada Família ----------------
  buildSagrada() {
    const M = this.M;
    const sm = M.t('sand', 6, 1);
    this.wall(-45, -131, 138, Math.PI / 2, 6, sm);
    this.wall(45, -131, 138, Math.PI / 2, 6, sm);
    this.wall(0, -200, 91, 0, 6, sm);
    this.wall(-26, -62, 38, 0, 6, sm);
    this.wall(26, -62, 38, 0, 6, sm);
    this.wall(-25.5, -92, 39, 0, 3.2, sm);
    this.wall(25.5, -92, 39, 0, 3.2, sm);
    const portal = L.buildPortalBarrier(M);
    this.add(portal.group, 0, 0, -62);
    this.portal = portal;
    this.portalOpen = 0;
    this.portalTarget = 0;
    this.col.circle(-7, -62, 1.7);
    this.col.circle(7, -62, 1.7);
    this.portalCol = this.col.box(0, -62, 5.4, 0.6, 0, 'portal');
    this.portalInter = this.addInteract({
      x: 0, z: -59.5, r: 3.4,
      label: () => (this.portalTarget ? null : 'Examinar o Portal da Natividade'),
      act: () => this.G.game.tryPortal(),
    });
    this.buildFog('colosso', ARENAS.colosso.fog);
    const sag = L.buildSagrada(M);
    this.add(sag.group, 0, 0, -168);
    this.sagrada = sag;
    this.col.box(0, -168, 28, 17);
    this.col.circle(24, -174, 2);
  }

  // ---------------- Eixample ----------------
  buildCity() {
    const M = this.M;
    const free = (x0, z0, x1, z1) => {
      for (const [a, b, c, d] of CLEAR_RECTS) if (x1 > a && x0 < c && z1 > b && z0 < d) return false;
      for (const [cx, cz, r] of CLEAR_CIRCLES) {
        const nx = Math.max(x0, Math.min(cx, x1)), nz = Math.max(z0, Math.min(cz, z1));
        if (Math.hypot(nx - cx, nz - cz) < r) return false;
      }
      return true;
    };
    const size = 22;
    let seed = 1;
    for (let x = -176; x <= 176; x += 32) {
      for (let z = -216; z <= 136; z += 32) {
        const h = size / 2;
        if (!free(x - h, z - h, x + h, z + h)) continue;
        const r = this.rng;
        const height = 12 + r() * 10;
        const b = L.buildBlock(M, size, height, seed++);
        this.add(b, x, 0, z);
        this.col.box(x, z, h, h);
      }
    }
    // chaminés industriais: somem quando a natureza passa do limiar
    const stacks = [[130, -46, 0.2], [128, 30, 0.35], [-160, 40, 0.3], [-128, -70, 0.5], [60, -108, 0.6], [-64, -110, 0.7], [118, 96, 0.45], [-96, 84, 0.55], [-30, 128, 0.25], [160, -140, 0.8]];
    for (const [x, z, th] of stacks) {
      const st = L.buildSmokestack(M, 24 + (x % 7));
      this.add(st.group, x, 0, z);
      this.col.circle(x, z, 1.7);
      this.stacks.push({ ...st, x, z, th, grow: 0 });
    }
  }

  deadTree(x, z) {
    if (this.col.overlaps(x, z, 1.6)) return;
    for (const p of [...this.soils, ...this.pickups, ...MESSAGES]) if (Math.hypot(p.x - x, p.z - z) < 3) return;
    const t = L.buildDeadTree(this.M, Math.floor(x * 13 + z * 7));
    this.add(t.group, x, 0, z, x + z);
    this.col.circle(x, z, 0.35);
    this.deadTrees.push({ ...t, x, z, g: 0 });
  }

  buildProps() {
    for (const [x, z] of [[-33, 106], [34, 104], [-34, 74], [33, 88]]) this.deadTree(x, z);
    const r = rng(5);
    const areas = [[-30, -8, 30, 58], [-70, -18, -40, 18], [40, -60, 60, 70], [-14, -60, 14, 0], [-40, -148, 40, -96], [100, -70, 124, 20]];
    for (const [x0, z0, x1, z1] of areas) {
      const n = Math.round(((x1 - x0) * (z1 - z0)) / 260);
      for (let i = 0; i < n; i++) {
        const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
        if (Math.abs(x) < 6 && z > -150) continue; // não bloquear a avenida central
        if (Math.abs(z) < 6 && x < -10 && x > -70) continue;
        this.deadTree(x, z);
      }
    }
  }

  // ---------------- grama que nasce nas zonas verdes ----------------
  buildGrass() {
    const cap = 7000;
    const geo = new THREE.ConeGeometry(0.1, 0.6, 3);
    geo.translate(0, 0.3, 0);
    const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    this.grass = new THREE.InstancedMesh(geo, gm, cap);
    this.grass.count = 0;
    this.grass.frustumCulled = false;
    this.grass.receiveShadow = true;
    this.scene.add(this.grass);
    this.grassItems = [];
    this.grassDirty = [];
    this.grassCap = cap;
  }

  sproutZone(zone, count) {
    const r = rng(Math.floor(zone.x * 31 + zone.z * 17) + 3);
    const col = new THREE.Color();
    const greens = ['#4f8f2e', '#6aa63a', '#3f7a2a', '#86b64e'];
    const flowers = ['#f2d34a', '#e86a8a', '#f4f0e6', '#d9492f', '#8ab4f0'];
    const start = this.grass.count;
    const items = [];
    for (let i = 0; i < count && this.grass.count < this.grassCap; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * zone.r * 0.8;
      const x = zone.x + Math.cos(a) * d, z = zone.z + Math.sin(a) * d;
      if (this.col.overlaps(x, z, 0.3)) continue;
      const flower = r() < 0.12;
      col.set(flower ? flowers[Math.floor(r() * flowers.length)] : greens[Math.floor(r() * greens.length)]);
      const idx = this.grass.count++;
      this.grass.setColorAt(idx, col);
      items.push({ idx, x, z, s: (flower ? 0.55 : 0.7 + r() * 0.7), rot: r() * 6, delay: d / zone.r });
    }
    if (this.grass.instanceColor) this.grass.instanceColor.needsUpdate = true;
    this.grassDirty.push({ zone, items, start });
  }

  updateGrass() {
    if (!this.grassDirty.length) return;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new V3(), s = new V3();
    const up = new V3(0, 1, 0);
    const still = [];
    for (const g of this.grassDirty) {
      for (const it of g.items) {
        const k = smooth01((g.zone.s - it.delay * 0.6) / 0.4) * it.s;
        p.set(it.x, 0, it.z);
        q.setFromAxisAngle(up, it.rot);
        s.set(k + 0.001, k + 0.001, k + 0.001);
        this.grass.setMatrixAt(it.idx, m4.compose(p, q, s));
      }
      if (g.zone.s < 0.999) still.push(g);
    }
    this.grassDirty = still;
    this.grass.instanceMatrix.needsUpdate = true;
  }

  green(x, z, r, instant = false, count = 0) {
    const zone = addZone(x, z, r, instant);
    this.sproutZone(zone, count || Math.min(520, Math.round(r * r * 1.6)));
    this.updateGrass();
    return zone;
  }

  // ---------------- itens, fontes, terra fértil, mensagens ----------------
  buildCollectibles() {
    const M = this.M;
    const halo = (color) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      return new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    };
    this.haloShard = halo('rgba(255,236,190,0.9)');
    this.haloSeed = halo('rgba(170,240,120,0.9)');

    FOUNTAINS.forEach((f, i) => {
      const parts = L.buildFountain(M);
      this.add(parts.group, f.x, 0, f.z);
      this.col.circle(f.x, f.z, 2.7);
      const obj = { def: f, ...parts, lit: false, light: this.fLights[i], zone: null };
      this.fountains[f.id] = obj;
      this.addInteract({
        x: f.x, z: f.z, r: 4.2, prio: 1,
        label: () => (obj.lit ? `Descansar: ${f.name}` : 'Purificar a fonte'),
        act: () => (obj.lit ? this.G.game.rest(f.id) : this.G.game.lightFountain(f.id)),
      });
    });

    SOILS.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.add(L.mesh(new THREE.CylinderGeometry(1.3, 1.6, 0.3, 9), M.soil, 0, 0.12, 0));
      const sprout = L.mesh(new THREE.ConeGeometry(0.12, 0.4, 4), new THREE.MeshBasicMaterial({ color: 0x8fd35a }), 0, 0.45, 0, { cast: false });
      g.add(sprout);
      this.add(g, x, 0, z);
      const soil = { i, x, z, group: g, sprout, planted: false, tree: null };
      this.soils.push(soil);
      this.addInteract({
        x, z, r: 2.4,
        label: () => (soil.planted ? null : this.G.state.seeds > 0 ? 'Plantar semente' : 'Terra fértil — você não tem sementes'),
        act: () => this.G.game.plant(i),
      });
    });

    const addPickup = (kind, id, x, z) => {
      const g = new THREE.Group();
      const core = kind === 'shard'
        ? L.mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ map: M.T.guell, emissive: 0x806030, emissiveIntensity: 0.5, flatShading: true }), 0, 0, 0, { cast: false })
        : L.mesh(new THREE.SphereGeometry(0.2, 8, 6).scale(0.8, 1.2, 0.8), new THREE.MeshBasicMaterial({ color: 0xa6f07a }), 0, 0, 0, { cast: false });
      g.add(core);
      const sp = new THREE.Sprite(kind === 'shard' ? this.haloShard : this.haloSeed);
      sp.scale.set(1.6, 1.6, 1);
      g.add(sp);
      this.add(g, x, 1.0, z);
      const p = { kind, id, x, z, group: g, core, taken: false };
      this.pickups.push(p);
      p.it = this.addInteract({
        x, z, r: 2.0, prio: 2,
        label: () => (p.taken ? null : kind === 'shard' ? 'Pegar: fragmento de trencadís' : 'Pegar: semente'),
        act: () => this.G.game.takePickup(p),
      });
      return p;
    };
    this.addPickup = addPickup;
    SHARDS.forEach(([x, z], i) => addPickup('shard', `shard${i}`, x, z));
    SEEDS.forEach(([x, z], i) => addPickup('seed', `seed${i}`, x, z));

    const gtex = glyph();
    MESSAGES.forEach((m, i) => {
      const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: gtex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      gm.rotation.x = -Math.PI / 2;
      gm.rotation.z = i;
      gm.position.set(m.x, 0.06, m.z);
      this.scene.add(gm);
      this.addInteract({ x: m.x, z: m.z, r: 1.9, label: () => 'Ler mensagem no chão', act: () => this.G.game.readMessage(m.text) });
    });

    // Marcador de seiva perdida
    const lostG = new THREE.Group();
    lostG.add(L.mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: 0x9be36a }), 0, 0, 0, { cast: false }));
    const lsp = new THREE.Sprite(this.haloSeed);
    lsp.scale.set(2.4, 2.4, 1);
    lostG.add(lsp);
    lostG.visible = false;
    this.scene.add(lostG);
    this.lost = lostG;
    this.lostInter = this.addInteract({
      x: 0, z: 0, r: 2.2, prio: 3, enabled: false,
      label: () => `Recuperar seiva (${this.G.state.lost?.amount ?? 0})`,
      act: () => this.G.game.recoverLost(),
    });
  }

  // ---------------- mudanças de estado (chamadas pelo jogo) ----------------
  setFountainLit(id, instant = false) {
    const f = this.fountains[id];
    if (f.lit) return;
    f.lit = true;
    f.ash.visible = false;
    f.water.visible = true;
    f.flame.visible = true;
    f.zone = this.green(f.def.x, f.def.z, 17, instant);
    if (!instant) this.G.fx.burst(f.def.x, 2, f.def.z, { n: 60, color: COL.green, speed: 6, life: 1.6, size: 0.3, up: 1.4, grav: -1 });
  }

  plantTree(i, instant = false) {
    const s = this.soils[i];
    if (s.planted) return;
    s.planted = true;
    s.sprout.visible = false;
    const t = L.buildLifeTree(this.M, i * 7 + 3);
    t.scale.setScalar(instant ? 1 : 0.01);
    this.add(t, s.x, 0.2, s.z, i);
    s.tree = { group: t, grow: instant ? 1 : 0 };
    this.trees.push(s.tree);
    this.col.circle(s.x, s.z, 0.5);
    s.zone = this.green(s.x, s.z, 8, instant, 110);
  }

  restoreWork(id, instant = false) {
    if (this.works[id]) return;
    const spots = { batllo: [90, -25, 26], pedrera: [96, 42, 28], guell: [-110, 0, 50], sagrada: [0, -150, 80] };
    const [x, z, r] = spots[id];
    this.works[id] = this.green(x, z, r, instant, id === 'sagrada' ? 700 : 520);
    const a = this.altars[id];
    if (a) {
      a.gem.material.emissiveIntensity = 2.2;
      a.gem.material.color.set(0xd9ff9a);
    }
    if (id === 'sagrada') this.sagrada.star.visible = true;
  }

  openDragonGate(instant = false) {
    this.gateTarget = 1;
    this.gateCol.on = false;
    if (instant) this.gateOpen = 1;
  }

  openPortal(instant = false) {
    this.portalTarget = 1;
    this.portalCol.on = false;
    if (instant) this.portalOpen = 1;
  }

  setLost(lost) {
    if (lost) {
      this.lost.position.set(lost.x, 0.9, lost.z);
      this.lost.visible = true;
      this.lostInter.x = lost.x; this.lostInter.z = lost.z;
      this.lostInter.enabled = true;
    } else {
      this.lost.visible = false;
      this.lostInter.enabled = false;
    }
  }

  clampBounds(p) {
    p.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, p.x));
    p.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, p.z));
  }

  // Interação mais próxima do jogador.
  nearestInteract(pos, facing) {
    let best = null, bestScore = Infinity;
    for (const it of this.inter) {
      if (!it.enabled) continue;
      const d = Math.hypot(pos.x - it.x, pos.z - it.z);
      if (d > it.r) continue;
      const label = it.label();
      if (!label) continue;
      const score = d - (it.prio || 0) * 0.5;
      if (score < bestScore) { bestScore = score; best = { it, label }; }
    }
    return best;
  }

  // ---------------- atualização por quadro ----------------
  update(dt, camPos, playerPos, eco) {
    this.time += dt;
    const t = this.time;
    updateZones(dt);
    this.updateGrass();

    // transição do ambiente
    this.ecoVis += (eco - this.ecoVis) * Math.min(1, dt * 0.5);
    const e = smooth01(this.ecoVis);
    const A = ENV.ash, B = ENV.green;
    this.skyU.uTop.value.copy(A.top).lerp(B.top, e);
    this.skyU.uHorizon.value.copy(A.horizon).lerp(B.horizon, e);
    this.skyU.uSun.value.copy(A.sun).lerp(B.sun, e);
    this.scene.fog.color.copy(this.skyU.uHorizon.value);
    this.scene.fog.near = lerp(A.near, B.near, e);
    this.scene.fog.far = lerp(A.far, B.far, e);
    this.sun.color.copy(A.sun).lerp(B.sun, e);
    this.sun.intensity = lerp(A.sunI, B.sunI, e);
    this.hemi.color.copy(A.hemiSky).lerp(B.hemiSky, e);
    this.hemi.groundColor.copy(A.hemiGround).lerp(B.hemiGround, e);
    this.hemi.intensity = lerp(A.hemiI, B.hemiI, e);
    ECO.uEcoBase.value = this.works.sagrada ? Math.min(1, ECO.uEcoBase.value + dt * 0.3) : this.ecoVis * 0.3;

    this.sky.position.copy(camPos);
    this.sun.position.set(playerPos.x + this.sunDir.x * 120, this.sunDir.y * 120, playerPos.z + this.sunDir.z * 120);
    this.sun.target.position.set(playerPos.x, 0, playerPos.z);

    // portões
    if (this.gateOpen < this.gateTarget) this.gateOpen = Math.min(1, this.gateOpen + dt * 0.35);
    this.gate.leaf.rotation.y = smooth01(this.gateOpen) * 1.85;
    if (this.portalOpen < this.portalTarget) this.portalOpen = Math.min(1, this.portalOpen + dt * 0.3);
    this.portal.vines.position.y = -smooth01(this.portalOpen) * 11;
    this.portal.smog.material.opacity = 0.72 * (1 - this.portalOpen);

    // fontes
    for (const id in this.fountains) {
      const f = this.fountains[id];
      if (!f.lit) {
        f.light.intensity = 0;
        if (Math.random() < dt * 2) this.G.fx.smoke(f.def.x, 1.3, f.def.z, { size: 0.6, life: 2, rise: 0.8, color: COL.smokeLight, a: 0.35 });
        continue;
      }
      f.light.intensity = 28 + Math.sin(t * 3.1) * 4;
      f.flame.rotation.y += dt * 1.2;
      f.flame.position.y = 3.6 + Math.sin(t * 2) * 0.12;
      if (Math.random() < dt * 8) this.G.fx.motes(f.def.x, 3.2, f.def.z, { r: 0.4, size: 0.2, life: 1.6, rise: 1.2 });
    }
    for (const w of Object.values(this.fogWalls)) w.mesh.material.uniforms.uTime.value = t;

    // itens
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.group.position.y = 1.0 + Math.sin(t * 2 + p.x) * 0.15;
      p.core.rotation.y += dt * 1.5;
    }
    if (this.lost.visible) {
      this.lost.position.y = 0.9 + Math.sin(t * 3) * 0.1;
      if (Math.random() < dt * 6) this.G.fx.motes(this.lost.position.x, 0.6, this.lost.position.z, { r: 0.3, life: 1.2 });
    }
    for (const s of this.soils) if (!s.planted) s.sprout.scale.setScalar(0.8 + Math.sin(t * 2.5 + s.i) * 0.2);
    for (const tr of this.trees) {
      if (tr.grow < 1) {
        tr.grow = Math.min(1, tr.grow + dt * 0.45);
        const k = tr.grow;
        const back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        tr.group.scale.setScalar(Math.max(0.01, back));
      }
    }

    // chaminés e árvores secas reagem ao verde
    this.greenTimer -= dt;
    const slow = this.greenTimer <= 0;
    if (slow) this.greenTimer = 0.4;
    for (const s of this.stacks) {
      const on = eco < s.th;
      if (on) {
        const dx = s.x - camPos.x, dz = s.z - camPos.z;
        if (dx * dx + dz * dz < 260 * 260 && Math.random() < dt * 5) {
          this.G.fx.smoke(s.x, s.top.y, s.z, { size: 2.2, life: 5, rise: 2.4, a: 0.55, spread: 1 });
        }
      } else if (s.grow < 1) {
        s.grow = Math.min(1, s.grow + dt * 0.3);
        s.vines.scale.setScalar(Math.max(0.001, s.grow));
      }
    }
    if (slow) {
      for (const d of this.deadTrees) {
        const g = greenAt(d.x, d.z);
        if (Math.abs(g - d.g) > 0.02) {
          d.g = g;
          d.leaves.scale.setScalar(Math.max(0.001, smooth01((g - 0.2) / 0.6)));
        }
      }
      const lampOn = this.ecoVis > 0.4 ? 1.6 : 0;
      for (const l of this.lamps) l.userData.lampM.emissiveIntensity = lampOn;
    }
  }

  // Sombras de árvores vivas curam; retorna true se perto de uma.
  nearLivingTree(p) {
    for (const s of this.soils) {
      if (s.planted && s.tree.grow > 0.9 && Math.hypot(p.x - s.x, p.z - s.z) < 5) return true;
    }
    return false;
  }
}

export { zones };

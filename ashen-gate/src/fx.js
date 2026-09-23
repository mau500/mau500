// Partículas: fumaça, cinza, faíscas, luzes verdes. Um sistema por modo de mistura.
import * as THREE from 'three';

const VERT = /* glsl */`
attribute float size;
attribute float alpha;
attribute vec3 pcolor;
uniform float uScale;
varying float vA;
varying vec3 vC;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
  vA = alpha; vC = pcolor;
}`;
const FRAG = /* glsl */`
varying float vA;
varying vec3 vC;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.05, length(c)) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vC, a);
  #include <colorspace_fragment>
}`;

export class Particles {
  constructor(scene, cap, additive) {
    this.cap = cap;
    this.n = 0;
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap);
    this.alpha = new Float32Array(cap);
    this.p = [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uScale: { value: 400 } };
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
    this.geo = g;
    scene.add(this.points);
  }

  // o: {x,y,z, vx,vy,vz, life, size, size1, color:THREE.Color, a, drag, grav}
  emit(o) {
    if (this.p.length >= this.cap) this.p.shift();
    this.p.push({
      x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      life: o.life || 1, t: 0, s0: o.size || 0.5, s1: o.size1 ?? o.size ?? 0.5,
      r: o.color.r, g: o.color.g, b: o.color.b, a: o.a ?? 1,
      drag: o.drag ?? 0.5, grav: o.grav ?? 0,
    });
  }

  update(dt) {
    const keep = [];
    for (const q of this.p) {
      q.t += dt;
      if (q.t >= q.life) continue;
      const k = Math.exp(-q.drag * dt);
      q.vx *= k; q.vy = q.vy * k + q.grav * dt; q.vz *= k;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      keep.push(q);
    }
    this.p = keep;
    const n = keep.length;
    for (let i = 0; i < n; i++) {
      const q = keep[i];
      const u = q.t / q.life;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 3] = q.r; this.col[i * 3 + 1] = q.g; this.col[i * 3 + 2] = q.b;
      this.size[i] = q.s0 + (q.s1 - q.s0) * u;
      this.alpha[i] = q.a * Math.min(1, u * 6) * (1 - u) * (1 - u) * 1.4;
    }
    this.geo.setDrawRange(0, n);
    for (const a of ['position', 'pcolor', 'size', 'alpha']) this.geo.attributes[a].needsUpdate = true;
  }
}

const C = (h) => new THREE.Color(h);
export const COL = {
  smoke: C('#2a2624'), smokeLight: C('#6f6a64'), ash: C('#9a948c'), ember: C('#ff7a2a'),
  green: C('#9be36a'), gold: C('#ffd27a'), spark: C('#ffe2a8'), smog: C('#6b6a2a'),
  purple: C('#8a5ab0'), water: C('#9fe0ff'), blood: C('#3a1f1a'), white: C('#f4efe2'),
};

export class FX {
  constructor(scene) {
    this.add = new Particles(scene, 1600, true);
    this.alpha = new Particles(scene, 2600, false);
  }
  resize(h, fov) {
    const s = h / (2 * Math.tan((fov * Math.PI) / 360));
    this.add.uniforms.uScale.value = s;
    this.alpha.uniforms.uScale.value = s;
  }
  update(dt) { this.add.update(dt); this.alpha.update(dt); }

  burst(x, y, z, { n = 12, color = COL.spark, speed = 4, life = 0.5, size = 0.18, additive = true, up = 1, grav = -6, spread = 1 } = {}) {
    const sys = additive ? this.add : this.alpha;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.3) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      sys.emit({ x, y, z, vx: Math.cos(a) * s, vy: (Math.random() * up + e) * s, vz: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.8), size, size1: size * 0.3, color, grav, drag: 1.5 });
    }
  }
  smoke(x, y, z, { n = 1, color = COL.smoke, size = 1.5, life = 2.5, rise = 1.5, a = 0.7, spread = 0.3 } = {}) {
    for (let i = 0; i < n; i++) {
      this.alpha.emit({ x: x + (Math.random() - 0.5) * spread, y, z: z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 0.6 + 0.4, vy: rise * (0.7 + Math.random() * 0.6), vz: (Math.random() - 0.5) * 0.6, life: life * (0.8 + Math.random() * 0.4), size, size1: size * 3, color, a, drag: 0.3 });
    }
  }
  motes(x, y, z, { n = 1, color = COL.green, r = 1, size = 0.18, life = 2, rise = 0.8 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
      this.add.emit({ x: x + Math.cos(a) * d, y: y + Math.random() * 0.5, z: z + Math.sin(a) * d, vx: (Math.random() - 0.5) * 0.3, vy: rise * (0.5 + Math.random()), vz: (Math.random() - 0.5) * 0.3, life, size, size1: size * 0.4, color, drag: 0.2 });
    }
  }
}

// Cinza caindo (ou pólen, conforme a natureza volta) ao redor da câmera.
export class Weather {
  constructor(scene, n = 1400) {
    this.n = n;
    this.box = { w: 70, h: 30 };
    const pos = new Float32Array(n * 3);
    this.seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * this.box.w;
      pos[i * 3 + 1] = Math.random() * this.box.h;
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.box.w;
      this.seed[i] = Math.random();
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const g = dot.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 15);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({ color: 0xb8b2a8, size: 0.12, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.8, depthWrite: false });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.ashCol = new THREE.Color(0xb8b2a8);
    this.pollenCol = new THREE.Color(0xf4f0a0);
    this.t = 0;
  }
  update(dt, cam, eco) {
    this.t += dt;
    const p = this.geo.attributes.position.array;
    const pollen = eco > 0.55;
    const fall = pollen ? -0.15 : 1.1 - eco * 0.6;
    const { w, h } = this.box;
    for (let i = 0; i < this.n; i++) {
      const s = this.seed[i];
      p[i * 3] += Math.sin(this.t * 0.7 + s * 20) * dt * 0.6 + dt * 0.5;
      p[i * 3 + 1] -= fall * dt * (0.6 + s);
      p[i * 3 + 2] += Math.cos(this.t * 0.5 + s * 13) * dt * 0.5;
      // manter a caixa em volta da câmera
      let dx = p[i * 3] - cam.x, dz = p[i * 3 + 2] - cam.z, dy = p[i * 3 + 1] - (cam.y - 8);
      if (dx > w / 2) p[i * 3] -= w; else if (dx < -w / 2) p[i * 3] += w;
      if (dz > w / 2) p[i * 3 + 2] -= w; else if (dz < -w / 2) p[i * 3 + 2] += w;
      if (dy < 0) p[i * 3 + 1] += h; else if (dy > h) p[i * 3 + 1] -= h;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.color.copy(this.ashCol).lerp(this.pollenCol, pollen ? 1 : 0);
    this.mat.opacity = pollen ? 0.55 : 0.85 * (1 - eco * 0.9);
    this.mat.size = pollen ? 0.07 : 0.09;
  }
}

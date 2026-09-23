// Colisão 2D (plano XZ): círculos e caixas orientadas.
export class Colliders {
  constructor() { this.list = []; }

  circle(x, z, r, tag = '') {
    const c = { type: 0, x, z, r, br: r, on: true, tag };
    this.list.push(c);
    return c;
  }

  // rot segue a convenção de mesh.rotation.y do three.js
  box(x, z, hw, hd, rot = 0, tag = '') {
    const c = { type: 1, x, z, hw, hd, rot, cos: Math.cos(rot), sin: Math.sin(rot), br: Math.hypot(hw, hd), on: true, tag };
    this.list.push(c);
    return c;
  }

  // Empurra p (Vector3) para fora dos obstáculos. Retorna true se colidiu.
  resolve(p, radius) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.list) {
        if (!c.on) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        const reach = c.br + radius;
        if (dx * dx + dz * dz > reach * reach) continue;
        if (c.type === 0) {
          const d = Math.hypot(dx, dz);
          const min = c.r + radius;
          if (d < min) {
            const k = d > 1e-5 ? (min - d) / d : 0;
            if (d > 1e-5) { p.x += dx * k; p.z += dz * k; } else { p.x += min; }
            hit = true;
          }
        } else {
          const lx = c.cos * dx - c.sin * dz;
          const lz = c.sin * dx + c.cos * dz;
          const cx = Math.max(-c.hw, Math.min(c.hw, lx));
          const cz = Math.max(-c.hd, Math.min(c.hd, lz));
          let ox = lx - cx, oz = lz - cz;
          const d = Math.hypot(ox, oz);
          let px = 0, pz = 0;
          if (d > 1e-5) {
            if (d >= radius) continue;
            px = (ox / d) * (radius - d);
            pz = (oz / d) * (radius - d);
          } else {
            // Centro dentro da caixa: sai pelo lado mais próximo.
            const ex = c.hw - Math.abs(lx), ez = c.hd - Math.abs(lz);
            if (ex < ez) px = Math.sign(lx || 1) * (ex + radius);
            else pz = Math.sign(lz || 1) * (ez + radius);
          }
          // local -> mundo (transposta)
          p.x += c.cos * px + c.sin * pz;
          p.z += -c.sin * px + c.cos * pz;
          hit = true;
        }
      }
    }
    return hit;
  }

  // camera=true ignora obstáculos baixos (banco) e névoa
  overlaps(x, z, radius, camera = false) {
    for (const c of this.list) {
      if (!c.on) continue;
      if (camera && (c.tag === 'low' || c.tag === 'fog')) continue;
      const dx = x - c.x, dz = z - c.z;
      const reach = c.br + radius;
      if (dx * dx + dz * dz > reach * reach) continue;
      if (c.type === 0) {
        if (Math.hypot(dx, dz) < c.r + radius) return true;
      } else {
        const lx = c.cos * dx - c.sin * dz;
        const lz = c.sin * dx + c.cos * dz;
        const ox = lx - Math.max(-c.hw, Math.min(c.hw, lx));
        const oz = lz - Math.max(-c.hd, Math.min(c.hd, lz));
        if (Math.hypot(ox, oz) < radius) return true;
      }
    }
    return false;
  }
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function turnToward(cur, target, maxStep) {
  const d = angleDiff(cur, target);
  return cur + clamp(d, -maxStep, maxStep);
}
export const smooth01 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

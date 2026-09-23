// A Poluição: criaturas comuns, perigos (projéteis, ondas, impactos) e chefes.
import * as THREE from 'three';
import { buildHusk, buildWisp, buildChimneyWarrior, buildDrac, buildColosso } from './models.js';
import { SPAWNS, ARENAS } from './layout.js';
import { angleDiff, turnToward, clamp, smooth01, lerp } from './physics.js';
import { COL } from './fx.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const tmp = new V3();

// ---------------------------------------------------------------- base
class Enemy {
  constructor(G, def, cfg) {
    this.G = G;
    this.def = def;
    Object.assign(this, {
      name: '', maxHp: 60, radius: 0.5, speed: 2.6, turn: 6, aggroRange: 14, seiva: 40, poiseMax: 30, lockHeight: 1.4,
      boss: false, stone: false,
    }, cfg);
    this.home = new V3(def.x, 0, def.z);
    this.pos = this.home.clone();
    this.facing = (def.x * 7 + def.z * 3) % TAU;
    this.homeFacing = this.facing;
    this.hp = this.maxHp;
    this.alive = true;
    this.hidden = false;
    this.state = 'idle';
    this.t = 0;
    this.flashT = 0;
    this.lastHit = -99;
    this.poise = this.poiseMax;
    this.cool = 1 + Math.random();
    this.phase = Math.random() * 10;
    this.atk = null;
    this.hitDone = false;
  }

  attach(m) {
    this.m = m;
    this.G.scene.add(m.root);
    this.sync();
  }

  sync() {
    this.m.root.position.copy(this.pos);
    this.m.root.rotation.y = this.facing;
  }

  reset() {
    this.pos.copy(this.home);
    this.facing = this.homeFacing;
    this.hp = this.maxHp;
    this.alive = true;
    this.hidden = false;
    this.state = 'idle';
    this.t = 0;
    this.poise = this.poiseMax;
    this.cool = 1 + Math.random();
    this.m.root.visible = true;
    this.m.root.scale.setScalar(1);
    this.m.root.position.y = 0;
    this.sync();
  }

  setState(s, atk = null) { this.state = s; this.t = 0; if (atk) this.atk = atk; this.hitDone = false; }

  get player() { return this.G.player; }
  dist() { const p = this.player.pos; return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  angleTo() { const p = this.player.pos; return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  faceDiff() { return Math.abs(angleDiff(this.facing, this.angleTo())); }

  hitPoints() { return [{ x: this.pos.x, z: this.pos.z, r: this.radius }]; }

  step(speed, dt, dir = this.facing) {
    this.pos.x += Math.sin(dir) * speed * dt;
    this.pos.z += Math.cos(dir) * speed * dt;
    this.G.world.col.resolve(this.pos, this.radius);
    this.G.world.clampBounds(this.pos);
  }

  track(dt, rate = this.turn) { this.facing = turnToward(this.facing, this.angleTo(), rate * dt); }

  // Golpe corpo a corpo: alcance a partir do centro e ângulo.
  meleeHit(range, arcCos, dmg, knock = 4) {
    const p = this.player.pos;
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d - this.player.radius > range) return false;
    const dot = (dx * Math.sin(this.facing) + dz * Math.cos(this.facing)) / (d || 1);
    if (dot < arcCos && d > this.radius + 0.6) return false;
    return this.player.receiveHit(dmg, this.pos, { knock });
  }

  hurt(dmg, poiseDmg) {
    if (!this.alive || this.state === 'dormant' || this.state === 'intro') return false;
    this.hp -= dmg;
    this.flashT = 0.14;
    this.lastHit = this.G.time;
    this.aggro = true;
    const G = this.G;
    if (this.stone) G.audio.stoneHit(); else G.audio.hit();
    const hp = this.hitPoints()[0];
    G.fx.burst(hp.x, this.lockHeight * 0.8, hp.z, { n: 10, color: this.stone ? COL.white : COL.ember, speed: 4.5, life: 0.4, size: 0.14 });
    G.fx.burst(hp.x, this.lockHeight * 0.8, hp.z, { n: 6, color: COL.smoke, speed: 2, life: 0.8, size: 0.4, additive: false, grav: 0 });
    if (this.hp <= 0) { this.hp = 0; this.die(); return true; }
    this.poise -= poiseDmg;
    if (this.poise <= 0 && !this.boss) {
      this.poise = this.poiseMax;
      this.setState('stagger');
    } else if (this.poise <= 0) {
      this.poise = this.poiseMax;
    }
    if (this.state === 'idle' || this.state === 'return') this.setState('chase');
    return true;
  }

  die() {
    this.alive = false;
    this.setState('dead');
    this.G.game.onEnemyKilled(this);
  }

  updateFlash(dt) {
    this.flashT = Math.max(0, this.flashT - dt);
    const k = this.flashT > 0 ? 1 : 0;
    for (const mt of this.m.flash || []) {
      mt.emissive?.setRGB(k * 0.9, k * 0.8, k * 0.6);
    }
  }

  // Dissolve em cinzas.
  updateDead(dt) {
    const k = this.t / 1.4;
    this.m.root.position.y = -k * 1.2;
    this.m.root.scale.setScalar(Math.max(0.01, 1 - k * 0.5));
    if (Math.random() < dt * 30 && k < 1) this.G.fx.smoke(this.pos.x, 0.5 + Math.random(), this.pos.z, { size: 0.7, life: 1.4, rise: 1.2, color: COL.ash, a: 0.5, spread: this.radius * 2 });
    if (k >= 1) { this.hidden = true; this.m.root.visible = false; }
  }

  // Perseguição / retorno ao ponto de origem (comportamento de "leash").
  leash() {
    const fromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    return fromHome > 38 || (this.dist() > 30 && fromHome > 4);
  }

  updateReturn(dt) {
    const a = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z);
    this.facing = turnToward(this.facing, a, this.turn * dt);
    this.step(this.speed * 1.2, dt);
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3 * dt);
    if (Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) < 1) { this.setState('idle'); this.aggro = false; }
    if (this.dist() < this.aggroRange * 0.6) this.setState('chase');
  }

  update(dt) {
    this.t += dt;
    this.updateFlash(dt);
    if (this.state === 'dead') { this.updateDead(dt); return; }
    this.cool -= dt;
    this.think(dt);
    this.sync();
    this.anim(dt);
  }
}

// ---------------------------------------------------------------- Casca de Fuligem
const HUSK_ATK = {
  claw: { windup: 0.62, active: 0.14, recover: 0.75, range: 2.1, arcCos: 0.35, dmg: 16, knock: 4 },
  lunge: { windup: 0.85, active: 0.25, recover: 0.95, range: 2.3, arcCos: 0.5, dmg: 22, knock: 6, lunge: 7 },
};
class Husk extends Enemy {
  constructor(G, def) {
    super(G, def, { name: 'Casca de Fuligem', maxHp: 70, radius: 0.5, speed: 2.7, seiva: 45, poiseMax: 35, lockHeight: 1.5 });
    this.attach(buildHusk());
  }
  think(dt) {
    const d = this.dist();
    switch (this.state) {
      case 'idle':
        if (d < this.aggroRange || this.aggro) this.setState('chase');
        break;
      case 'chase':
        if (this.leash()) { this.setState('return'); break; }
        this.track(dt);
        if (d < 2.4 && this.cool <= 0 && this.faceDiff() < 0.8) {
          this.setState('windup', Math.random() < 0.28 ? HUSK_ATK.lunge : HUSK_ATK.claw);
          this.G.audio.windup();
        } else if (d > 1.7) this.step(this.speed, dt);
        break;
      case 'return': this.updateReturn(dt); break;
      case 'windup':
        this.track(dt, 3.5);
        if (this.t >= this.atk.windup) this.setState('active');
        break;
      case 'active':
        if (this.atk.lunge) this.step(this.atk.lunge * (1 - this.t / this.atk.active), dt);
        if (!this.hitDone) this.hitDone = this.meleeHit(this.atk.range, this.atk.arcCos, this.atk.dmg, this.atk.knock) || this.t > this.atk.active * 0.8;
        if (this.t >= this.atk.active) this.setState('recover');
        break;
      case 'recover':
        if (this.t >= this.atk.recover) { this.cool = 0.4 + Math.random() * 1.1; this.setState('chase'); }
        break;
      case 'stagger':
        if (this.t >= 0.75) this.setState('chase');
        break;
    }
  }
  anim(dt) {
    const m = this.m;
    this.phase += dt * (this.state === 'chase' || this.state === 'return' ? 7 : 1.5);
    const s = Math.sin(this.phase);
    let armR = 0.2 + s * 0.1, armL = 0.2 - s * 0.1, torso = 0.35, legs = 0;
    if (this.state === 'chase' || this.state === 'return') { legs = s * 0.6; armL = 0.2 - s * 0.5; armR = 0.2 + s * 0.5; }
    if (this.state === 'windup') { const k = smooth01(this.t / this.atk.windup); armR = lerp(0.2, 2.5, k); armL = lerp(0.2, this.atk.lunge ? 2.5 : 0.6, k); torso = 0.35 - 0.3 * k; }
    if (this.state === 'active') { const k = smooth01(this.t / this.atk.active); armR = lerp(2.5, 5.2, k); armL = this.atk.lunge ? armR : 0.6; torso = 0.35 + 0.35 * k; }
    if (this.state === 'recover') { const k = smooth01(this.t / 0.4); armR = lerp(5.2 - TAU, 0.2, k); armL = this.atk.lunge ? armR : lerp(0.6, 0.2, k); torso = 0.7 - 0.35 * k; }
    if (this.state === 'stagger') { torso = -0.2 + smooth01(this.t / 0.75) * 0.55; armL = armR = -0.6; }
    m.armR.rotation.x = armR; m.armL.rotation.x = armL;
    m.torso.rotation.x = torso;
    m.legL.rotation.x = legs; m.legR.rotation.x = -legs;
  }
}

// ---------------------------------------------------------------- Névoa Ácida
class Wisp extends Enemy {
  constructor(G, def) {
    super(G, def, { name: 'Névoa Ácida', maxHp: 42, radius: 0.55, speed: 3.2, aggroRange: 18, seiva: 35, poiseMax: 10, lockHeight: 2.4 });
    this.attach(buildWisp());
    this.strafe = Math.random() < 0.5 ? 1 : -1;
  }
  think(dt) {
    const d = this.dist();
    switch (this.state) {
      case 'idle':
        if (d < this.aggroRange || this.aggro) { this.setState('chase'); this.cool = 1.2; }
        break;
      case 'chase': {
        if (this.leash()) { this.setState('return'); break; }
        this.track(dt, 5);
        if (d > 11) this.step(this.speed, dt);
        else if (d < 6) this.step(-this.speed * 0.8, dt);
        else this.step(this.speed * 0.5, dt, this.facing + (Math.PI / 2) * this.strafe);
        if (Math.random() < dt * 0.3) this.strafe *= -1;
        if (this.cool <= 0 && d < 17) { this.setState('windup'); this.G.audio.windup(); }
        break;
      }
      case 'return': this.updateReturn(dt); break;
      case 'windup':
        this.track(dt, 4);
        if (this.t >= 0.8) {
          const p = this.player.pos;
          const from = new V3(this.pos.x + Math.sin(this.facing) * 0.6, 2.3, this.pos.z + Math.cos(this.facing) * 0.6);
          const to = new V3(p.x, 1.1, p.z);
          this.G.enemies.shoot(from, to, 11, 14);
          this.G.audio.shoot();
          this.cool = 2.2 + Math.random() * 1.2;
          this.setState('chase');
        }
        break;
      case 'stagger':
        if (this.t > 0.5) this.setState('chase');
        break;
    }
  }
  sync() {
    this.m.root.position.set(this.pos.x, 2.3 + Math.sin(this.phase * 1.3) * 0.25, this.pos.z);
    this.m.root.rotation.y = this.facing;
  }
  anim(dt) {
    this.phase += dt * 2;
    const m = this.m;
    m.puffs.forEach((p, i) => {
      const a = this.phase * (0.8 + i * 0.1) + i;
      p.position.set(Math.cos(a) * 0.45, Math.sin(a * 1.3) * 0.3, Math.sin(a) * 0.45);
    });
    const glow = this.state === 'windup' ? 1.3 + this.t * 3 : 1.3;
    m.coreM.emissiveIntensity = glow;
    m.core.scale.setScalar(this.state === 'windup' ? 1 + this.t * 0.5 : 1);
    if (Math.random() < dt * 4) this.G.fx.smoke(this.pos.x, this.m.root.position.y, this.pos.z, { size: 0.5, life: 1.2, rise: 0.4, a: 0.4 });
  }
  updateDead(dt) {
    if (this.t < dt * 1.5) this.G.fx.burst(this.pos.x, 2.3, this.pos.z, { n: 20, color: COL.smog, speed: 3, life: 0.8, size: 0.3 });
    this.hidden = true;
    this.m.root.visible = false;
  }
}

// ---------------------------------------------------------------- Guerreiro-Chaminé
const CH_ATK = {
  swing: { windup: 0.75, active: 0.16, recover: 0.8, range: 2.7, arcCos: 0.2, dmg: 22, knock: 5 },
  slam: { windup: 1.05, active: 0.1, recover: 1.1, slam: true, dmg: 32, knock: 8 },
};
class Chimney extends Enemy {
  constructor(G, def) {
    super(G, def, { name: 'Guerreiro-Chaminé', maxHp: 190, radius: 0.8, speed: 2.1, turn: 3.5, aggroRange: 12, seiva: 140, poiseMax: 70, lockHeight: 2.4, stone: true });
    this.attach(buildChimneyWarrior(G.world.M, false));
  }
  think(dt) {
    const d = this.dist();
    switch (this.state) {
      case 'idle':
        if (d < this.aggroRange || this.aggro) this.setState('chase');
        break;
      case 'chase':
        if (this.leash()) { this.setState('return'); break; }
        this.track(dt);
        if (d < 3.0 && this.cool <= 0 && this.faceDiff() < 0.6) {
          const a = Math.random() < 0.45 ? CH_ATK.slam : CH_ATK.swing;
          this.setState('windup', a);
          this.G.audio.windup();
          if (a.slam) {
            const fx = this.pos.x + Math.sin(this.facing) * 1.8, fz = this.pos.z + Math.cos(this.facing) * 1.8;
            this.G.enemies.aoe(fx, fz, 2.4, a.windup + a.active, a.dmg, a.knock, this);
          }
        } else if (d > 2.2) this.step(this.speed, dt);
        break;
      case 'return': this.updateReturn(dt); break;
      case 'windup':
        if (!this.atk.slam) this.track(dt, 2.2);
        if (this.t >= this.atk.windup) this.setState('active');
        break;
      case 'active':
        if (!this.atk.slam && !this.hitDone) this.hitDone = this.meleeHit(this.atk.range, this.atk.arcCos, this.atk.dmg, this.atk.knock) || this.t > this.atk.active * 0.8;
        if (this.t >= this.atk.active) this.setState('recover');
        break;
      case 'recover':
        if (this.t >= this.atk.recover) { this.cool = 0.8 + Math.random() * 1.2; this.setState('chase'); }
        break;
      case 'stagger':
        if (this.t >= 0.9) this.setState('chase');
        break;
    }
  }
  anim(dt) {
    const m = this.m;
    this.phase += dt * (this.state === 'chase' ? 5 : 1.2);
    const s = Math.sin(this.phase);
    let aL = 0.1 + s * 0.2, aR = 0.1 - s * 0.2, lean = 0, hop = Math.abs(s) * (this.state === 'chase' ? 0.12 : 0);
    if (this.state === 'windup') {
      const k = smooth01(this.t / this.atk.windup);
      if (this.atk.slam) { aL = aR = lerp(0, 3.0, k); lean = -0.15 * k; } else { aR = lerp(0, 2.4, k); lean = -0.1 * k; }
    }
    if (this.state === 'active') {
      const k = smooth01(this.t / this.atk.active);
      if (this.atk.slam) { aL = aR = lerp(3.0, 5.0, k); lean = 0.3; } else { aR = lerp(2.4, 5.2, k); lean = 0.2; }
    }
    if (this.state === 'recover') {
      const k = smooth01(this.t / 0.6);
      const from = this.atk.slam ? 5.0 - TAU : 5.2 - TAU;
      aR = lerp(from, 0.1, k); aL = this.atk.slam ? aR : 0.1; lean = 0.3 * (1 - k);
    }
    if (this.state === 'stagger') lean = -0.25 * (1 - this.t / 0.9);
    m.armL.rotation.x = aL; m.armR.rotation.x = aR;
    m.body.rotation.x = lean;
    m.body.position.y = hop;
  }
}

// ---------------------------------------------------------------- El Drac de Cinza
const DRAC = {
  bite: { windup: 0.62, active: 0.18, recover: 0.7, range: 4.4, arcCos: 0.45, dmg: 30, knock: 6 },
  tail: { windup: 0.75, active: 0.6, recover: 0.8, dmg: 26, knock: 9, radius: 5.8 },
  breath: { windup: 0.9, active: 1.7, recover: 0.8, dmg: 8 },
  charge: { windup: 0.85, active: 1.1, recover: 1.1, dmg: 34, knock: 10 },
};
class Drac extends Enemy {
  constructor(G) {
    const A = ARENAS.drac;
    super(G, { id: 'drac', x: A.spawn.x, z: A.spawn.z }, { name: 'El Drac de Cinza', maxHp: 1000, radius: 1.7, speed: 3.4, turn: 2.3, seiva: 2400, poiseMax: 999, lockHeight: 2.2, boss: true });
    this.attach(buildDrac(G.world.M));
    this.homeFacing = -Math.PI / 2;
    this.toStatue();
  }
  toStatue() {
    const p = this.G.world.dracPedestal;
    this.pos.set(p.x, 0, p.z);
    this.facing = Math.PI / 2;
    this.state = 'dormant';
    this.m.root.position.set(p.x, p.y, p.z);
    this.m.root.rotation.y = this.facing;
    this.m.jaw.rotation.x = 0.25;
  }
  reset() {
    super.reset();
    if (this.G.state.bosses.includes('drac')) { this.alive = false; this.petrify(); return; }
    this.toStatue();
  }
  petrify() {
    this.toStatue();
    this.state = 'statue';
    this.m.eyeM.color.set(0x9be36a);
  }
  hitPoints() {
    const s = Math.sin(this.facing), c = Math.cos(this.facing);
    return [
      { x: this.pos.x + s * 3.2, z: this.pos.z + c * 3.2, r: 1.0 },
      { x: this.pos.x + s * 0.9, z: this.pos.z + c * 0.9, r: 1.35 },
      { x: this.pos.x - s * 1.6, z: this.pos.z - c * 1.6, r: 1.1 },
      { x: this.pos.x - s * 3.6, z: this.pos.z - c * 3.6, r: 0.6 },
    ];
  }
  mouth() { return this.m.head.getWorldPosition(tmp).clone(); }
  wake() {
    this.setState('intro');
    this.G.audio.roar();
    this.G.cam.shake(0.5);
  }
  get p2() { return this.hp < this.maxHp * 0.5; }
  think(dt) {
    const d = this.dist();
    const sp = this.p2 ? 1.25 : 1;
    const A = this.atk;
    switch (this.state) {
      case 'dormant':
      case 'statue':
        return;
      case 'intro': {
        // salta do pedestal para a arena
        const k = smooth01(this.t / 1.6);
        const P = this.G.world.dracPedestal, S = ARENAS.drac.spawn;
        this.pos.set(lerp(P.x, S.x + 4, k), 0, lerp(P.z, S.z, k));
        this.m.root.position.y = P.y * (1 - k) + Math.sin(k * Math.PI) * 2.5;
        this.facing = turnToward(this.facing, this.angleTo(), dt * 3);
        if (this.t > 1.2 && Math.random() < dt * 20) this.G.fx.smoke(this.pos.x, 1, this.pos.z, { size: 1.5, color: COL.smoke, a: 0.5 });
        if (this.t >= 1.9) { this.setState('chase'); this.cool = 0.8; }
        return;
      }
      case 'chase': {
        this.track(dt, this.turn * sp);
        const behind = this.faceDiff() > 1.8;
        if (this.cool <= 0) {
          let pick = null;
          if (behind && d < 6.5) pick = 'tail';
          else if (d > 10) pick = Math.random() < 0.7 ? 'charge' : 'breath';
          else if (d > 4.6 && d < 10 && this.faceDiff() < 0.5) pick = Math.random() < 0.55 ? 'breath' : 'charge';
          else if (d <= 4.8 && this.faceDiff() < 0.6) pick = Math.random() < 0.8 ? 'bite' : 'tail';
          if (pick) {
            this.setState('windup', { ...DRAC[pick], kind: pick });
            if (pick === 'breath') this.G.audio.windup();
            if (pick === 'charge') this.G.audio.roar();
            break;
          }
        }
        if (d > 4) this.step(this.speed * sp, dt);
        break;
      }
      case 'windup':
        if (A.kind !== 'tail') this.track(dt, (A.kind === 'charge' ? 3 : 2) * sp);
        if (this.t >= A.windup / sp) {
          this.setState('active');
          if (A.kind === 'breath') this.G.audio.breath();
          if (A.kind === 'tail') this.G.audio.swing(true);
          this.tick = 0;
          this.spinFrom = this.facing;
        }
        break;
      case 'active': {
        if (A.kind === 'bite') {
          this.step(6 * (1 - this.t / A.active), dt);
          if (!this.hitDone && this.t > 0.05) this.hitDone = this.meleeHit(A.range, A.arcCos, A.dmg, A.knock) || this.t > A.active * 0.8;
        } else if (A.kind === 'tail') {
          const k = smooth01(this.t / A.active);
          this.facing = this.spinFrom + k * TAU;
          if (!this.hitDone && k > 0.25 && d - this.player.radius < A.radius) this.hitDone = this.player.receiveHit(A.dmg, this.pos, { knock: A.knock });
        } else if (A.kind === 'breath') {
          this.track(dt, 0.7 * sp);
          const mo = this.mouth();
          for (let i = 0; i < 3; i++) {
            const a = this.facing + (Math.random() - 0.5) * 0.7;
            const s = 7 + Math.random() * 4;
            this.G.fx.alpha.emit({ x: mo.x, y: mo.y, z: mo.z, vx: Math.sin(a) * s, vy: (Math.random() - 0.4) * 1.5, vz: Math.cos(a) * s, life: 1.0, size: 0.8, size1: 3.2, color: Math.random() < 0.5 ? COL.smog : COL.purple, a: 0.6, drag: 1.3 });
          }
          this.tick -= dt;
          if (this.tick <= 0) {
            this.tick = 0.25;
            const p = this.player.pos;
            const dx = p.x - mo.x, dz = p.z - mo.z;
            const dd = Math.hypot(dx, dz);
            const dot = (dx * Math.sin(this.facing) + dz * Math.cos(this.facing)) / (dd || 1);
            if (dd < 10 && dot > Math.cos(0.42)) this.player.receiveHit(A.dmg, this.pos, { knock: 1.5 });
          }
        } else if (A.kind === 'charge') {
          this.step(16 * sp, dt);
          if (Math.random() < dt * 25) this.G.fx.smoke(this.pos.x, 0.4, this.pos.z, { size: 1.2, color: COL.ash, life: 1.5, rise: 0.5, a: 0.5 });
          if (!this.hitDone) {
            for (const hp of this.hitPoints().slice(0, 2)) {
              if (Math.hypot(this.player.pos.x - hp.x, this.player.pos.z - hp.z) < hp.r + 0.7) {
                this.hitDone = this.player.receiveHit(A.dmg, this.pos, { knock: A.knock }) || true;
                break;
              }
            }
          }
          const A2 = ARENAS.drac;
          if (Math.hypot(this.pos.x - A2.cx, this.pos.z - A2.cz) > A2.R - 3.5) { this.G.cam.shake(0.4); this.G.audio.slam(); this.setState('recover'); break; }
        }
        if (this.state === 'active' && this.t >= A.active) this.setState('recover');
        break;
      }
      case 'recover':
        if (this.t >= A.recover / sp) {
          this.cool = (0.5 + Math.random() * 0.8) / sp;
          if (this.p2 && A.kind === 'bite' && Math.random() < 0.5) { this.setState('windup', { ...DRAC.bite, kind: 'bite', windup: 0.35 }); break; }
          this.setState('chase');
        }
        break;
    }
    // mantém dentro da arena
    const A2 = ARENAS.drac;
    const dx = this.pos.x - A2.cx, dz = this.pos.z - A2.cz, dd = Math.hypot(dx, dz), max = A2.R - 3;
    if (dd > max) { this.pos.x = A2.cx + (dx / dd) * max; this.pos.z = A2.cz + (dz / dd) * max; }
  }
  sync() {
    if (this.state === 'dormant' || this.state === 'statue' || this.state === 'intro') {
      this.m.root.position.x = this.pos.x; this.m.root.position.z = this.pos.z;
      this.m.root.rotation.y = this.facing;
      return;
    }
    super.sync();
  }
  anim(dt) {
    const m = this.m;
    const moving = this.state === 'chase' || (this.state === 'active' && this.atk?.kind === 'charge');
    this.phase += dt * (moving ? (this.state === 'active' ? 16 : 6) : 1.5);
    const s = Math.sin(this.phase);
    m.legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? s : -s) * (moving ? 0.6 : 0.05); });
    m.segs.forEach((sg, i) => {
      const k = i / m.segs.length;
      sg.g.position.x = Math.sin(this.phase * 0.8 - i * 0.7) * (moving ? 0.35 : 0.12) * k;
    });
    let jaw = 0.1, headY = 0.15, headRot = 0;
    const A = this.atk;
    if (this.state === 'windup' && A.kind === 'bite') { jaw = 0.1 + smooth01(this.t / A.windup) * 0.7; headRot = -0.25; }
    if (this.state === 'active' && A.kind === 'bite') jaw = 0.8 * (1 - smooth01(this.t / 0.1));
    if (A && (A.kind === 'breath') && (this.state === 'windup' || this.state === 'active')) { jaw = 0.75; headRot = this.state === 'windup' ? -0.4 * smooth01(this.t / A.windup) : -0.05; }
    if (this.state === 'windup' && A.kind === 'charge') headRot = 0.25;
    if (this.state === 'intro') jaw = 0.8;
    m.jaw.rotation.x = jaw;
    m.head.position.y = headY;
    m.head.rotation.x = headRot;
  }
  die() {
    this.alive = false;
    this.setState('dead');
    this.G.game.onBossKilled(this);
  }
  updateDead(dt) {
    // volta a ser estátua, agora colorida
    if (this.t < 2.5) {
      if (Math.random() < dt * 40) this.G.fx.motes(this.pos.x, 0.5, this.pos.z, { r: 3, size: 0.3, life: 2, rise: 2 });
      this.m.root.position.y = Math.sin(Math.min(1, this.t / 2.5) * Math.PI) * 0.4;
      return;
    }
    if (this.state === 'dead') this.petrify();
  }
}

// ---------------------------------------------------------------- O Colosso de Fuligem
const COLO = {
  slam: { windup: 1.2, active: 0.15, recover: 1.1, dmg: 44, knock: 10 },
  sweep: { windup: 1.0, active: 0.35, recover: 0.9, range: 7.2, arcCos: 0.0, dmg: 30, knock: 8 },
  volley: { windup: 0.85, active: 0.6, recover: 0.8 },
  stomp: { windup: 1.0, active: 0.2, recover: 1.0, dmg: 26 },
};
class Colosso extends Enemy {
  constructor(G) {
    const A = ARENAS.colosso;
    super(G, { id: 'colosso', x: A.spawn.x, z: A.spawn.z }, { name: 'O Colosso de Fuligem', maxHp: 1800, radius: 2.3, speed: 2.4, turn: 1.8, seiva: 6000, poiseMax: 999, lockHeight: 5.2, boss: true });
    this.attach(buildColosso(G.world.M));
    this.homeFacing = 0;
    this.facing = 0;
    this.state = 'dormant';
    this.summoned = false;
  }
  reset() {
    super.reset();
    this.facing = 0;
    this.summoned = false;
    if (this.G.state.bosses.includes('colosso')) { this.alive = false; this.hidden = true; this.m.root.visible = false; this.state = 'gone'; return; }
    this.state = 'dormant';
  }
  wake() { this.setState('intro'); this.G.audio.roar(); this.G.cam.shake(0.6); }
  get p2() { return this.hp < this.maxHp * 0.5; }
  think(dt) {
    const d = this.dist();
    const sp = this.p2 ? 1.2 : 1;
    const A = this.atk;
    switch (this.state) {
      case 'dormant': case 'gone': return;
      case 'intro':
        this.track(dt, 1);
        if (this.t >= 2.2) { this.setState('chase'); this.cool = 0.6; }
        return;
      case 'chase': {
        this.track(dt, this.turn * sp);
        if (this.p2 && !this.summoned) {
          this.summoned = true;
          this.G.enemies.summonWisps(this.pos);
          this.G.audio.roar();
        }
        if (this.cool <= 0) {
          let pick = null;
          const fd = this.faceDiff();
          if (d < 5 && fd > 1.2) pick = 'stomp';
          else if (d < 6.5 && fd < 0.9) pick = Math.random() < 0.5 ? 'sweep' : 'slam';
          else if (d < 9 && fd < 0.5) pick = Math.random() < 0.6 ? 'slam' : 'stomp';
          else if (d >= 9) pick = Math.random() < 0.65 ? 'volley' : 'stomp';
          if (pick) {
            this.setState('windup', { ...COLO[pick], kind: pick });
            this.G.audio.windup();
            if (pick === 'slam') {
              const reach = clamp(d, 3, 5.5);
              this.slamAt = { x: this.pos.x + Math.sin(this.facing) * reach, z: this.pos.z + Math.cos(this.facing) * reach };
              this.G.enemies.aoe(this.slamAt.x, this.slamAt.z, 3.6, COLO.slam.windup / sp + 0.05, COLO.slam.dmg, COLO.slam.knock, this);
            }
            break;
          }
        }
        if (d > 5) this.step(this.speed * sp, dt);
        break;
      }
      case 'windup':
        if (A.kind !== 'slam') this.track(dt, 1.4 * sp);
        if (this.t >= A.windup / sp) {
          this.setState('active');
          this.shots = 0;
          if (A.kind === 'stomp') {
            this.G.enemies.ring(this.pos.x, this.pos.z, 9.5, 17, A.dmg);
            this.G.audio.slam();
            this.G.cam.shake(0.6);
          }
          if (A.kind === 'sweep') this.G.audio.swing(true);
          if (A.kind === 'slam') { this.G.audio.slam(); this.G.cam.shake(0.7); }
        }
        break;
      case 'active':
        if (A.kind === 'sweep' && !this.hitDone && this.t > 0.1) this.hitDone = this.meleeHit(A.range, A.arcCos, A.dmg, A.knock) || this.t > A.active * 0.8;
        if (A.kind === 'volley') {
          const n = this.p2 ? 5 : 3;
          const want = Math.floor((this.t / A.active) * n) + 1;
          while (this.shots < Math.min(n, want)) {
            const i = this.shots++;
            const spread = (i - (n - 1) / 2) * 0.22;
            const head = this.m.head.getWorldPosition(tmp).clone();
            head.y += 0.6;
            const p = this.player.pos;
            const dist = Math.hypot(p.x - head.x, p.z - head.z);
            const a = Math.atan2(p.x - head.x, p.z - head.z) + spread;
            const to = new V3(head.x + Math.sin(a) * dist, 1.0, head.z + Math.cos(a) * dist);
            this.G.enemies.shoot(head, to, 13, 16);
            this.G.audio.shoot();
          }
        }
        if (this.t >= A.active) this.setState('recover');
        break;
      case 'recover':
        if (this.t >= A.recover / sp) { this.cool = (0.4 + Math.random() * 0.8) / sp; this.setState('chase'); }
        break;
    }
    const zmin = -148, zmax = -96;
    this.pos.z = clamp(this.pos.z, zmin, zmax);
    this.pos.x = clamp(this.pos.x, -40, 40);
  }
  anim(dt) {
    const m = this.m;
    const moving = this.state === 'chase';
    this.phase += dt * (moving ? 3.2 : 1);
    const s = Math.sin(this.phase);
    let aL = 0.15 + s * 0.12, aR = 0.15 - s * 0.12, twist = 0, lift = 0, lean = 0;
    m.legL.rotation.x = moving ? s * 0.4 : 0;
    m.legR.rotation.x = moving ? -s * 0.4 : 0;
    const A = this.atk;
    if (A && (this.state === 'windup' || this.state === 'active' || this.state === 'recover')) {
      const w = this.state === 'windup' ? smooth01(this.t / (A.windup / (this.p2 ? 1.2 : 1))) : 1;
      if (A.kind === 'slam') {
        if (this.state === 'windup') { aL = aR = lerp(0.1, 3.0, w); lean = -0.15 * w; }
        else if (this.state === 'active') { aL = aR = lerp(3.0, 5.0, smooth01(this.t / A.active)); lean = 0.35; }
        else { aL = aR = lerp(5.0 - TAU, 0.15, smooth01(this.t / A.recover)); lean = 0.35 * (1 - smooth01(this.t / A.recover)); }
      } else if (A.kind === 'sweep') {
        aR = -1.4;
        if (this.state === 'windup') twist = -1.1 * w;
        else if (this.state === 'active') twist = lerp(-1.1, 1.3, smooth01(this.t / A.active));
        else { twist = 1.3 * (1 - smooth01(this.t / A.recover)); aR = lerp(-1.4, 0.15, smooth01(this.t / A.recover)); }
      } else if (A.kind === 'stomp') {
        if (this.state === 'windup') { lift = 0.9 * w; m.legL.rotation.x = -0.9 * w; }
        else lift = 0;
      } else if (A.kind === 'volley') {
        lean = this.state === 'windup' ? -0.25 * w : -0.25;
        m.core.scale.setScalar(1 + (this.state === 'windup' ? w : 1) * 0.6);
      }
    }
    if (!A || A.kind !== 'volley') m.core.scale.setScalar(1 + Math.sin(this.phase * 3) * 0.08);
    m.armL.rotation.x = aL; m.armR.rotation.x = aR;
    m.torso.rotation.y = twist;
    m.body.rotation.x = lean;
    m.body.position.y = lift;
    // fumaça das chaminés
    if (this.state !== 'dead' && this.state !== 'gone') {
      for (const top of m.stackTops) {
        if (Math.random() < dt * 6) {
          const p = top.getWorldPosition(tmp);
          this.G.fx.smoke(p.x, p.y, p.z, { size: 1.2, life: 3, rise: 2, a: 0.6 });
        }
      }
    }
  }
  die() {
    this.alive = false;
    this.setState('dead');
    this.G.game.onBossKilled(this);
  }
  updateDead(dt) {
    const k = this.t / 3;
    this.m.root.position.y = -k * 3;
    this.m.body.rotation.x = -k * 0.4;
    if (Math.random() < dt * 40 && k < 1) {
      this.G.fx.smoke(this.pos.x, 1 + Math.random() * 5, this.pos.z, { size: 2, life: 2.5, rise: 2, color: COL.ash, a: 0.5, spread: 4 });
      this.G.fx.motes(this.pos.x, 1, this.pos.z, { r: 3, size: 0.3, life: 2, rise: 3 });
    }
    if (k >= 1) { this.hidden = true; this.m.root.visible = false; this.state = 'gone'; }
  }
}

// ---------------------------------------------------------------- gerenciador
export class EnemyManager {
  constructor(G) {
    this.G = G;
    this.list = [];
    this.byId = {};
    for (const def of SPAWNS) {
      const E = def.type === 'husk' ? Husk : def.type === 'wisp' ? Wisp : Chimney;
      const e = new E(G, def);
      this.list.push(e);
      this.byId[def.id] = e;
    }
    this.drac = new Drac(G);
    this.colosso = new Colosso(G);
    this.bosses = { drac: this.drac, colosso: this.colosso };
    this.list.push(this.drac, this.colosso);
    this.summons = [];
    this.projectiles = [];
    this.rings = [];
    this.aoes = [];
    this.activeBoss = null;

    this.projGeo = new THREE.IcosahedronGeometry(0.28, 1);
    this.projMat = new THREE.MeshBasicMaterial({ color: 0xd6cf3a });
    this.ringGeo = new THREE.RingGeometry(0.92, 1, 64);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 40);
    this.discGeo.rotateX(-Math.PI / 2);
  }

  all() { return this.list.concat(this.summons); }

  update(dt) {
    for (const e of this.all()) {
      if (e.hidden) continue;
      e.update(dt);
    }
    this.separate();
    this.updateHazards(dt);
    this.summons = this.summons.filter((s) => !s.hidden);
  }

  separate() {
    const act = this.all().filter((e) => e.alive && !e.boss);
    for (let i = 0; i < act.length; i++) {
      for (let j = i + 1; j < act.length; j++) {
        const a = act[i], b = act[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (min - d) / 2;
          a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push;
          b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
        }
      }
    }
  }

  // Impede o jogador de atravessar inimigos vivos.
  pushOut(pos, r) {
    for (const e of this.all()) {
      if (!e.alive || e.hidden || e.state === 'dormant' || e.state === 'statue' || e instanceof Wisp) continue;
      for (const hp of e.hitPoints()) {
        const dx = pos.x - hp.x, dz = pos.z - hp.z;
        const d = Math.hypot(dx, dz), min = hp.r + r;
        if (d < min && d > 1e-5) { pos.x += (dx / d) * (min - d); pos.z += (dz / d) * (min - d); }
      }
    }
  }

  // Golpe do jogador em arco. Retorna quantos inimigos atingiu.
  hitArc(origin, facing, range, arcCos, dmg, poise, hitSet) {
    let n = 0;
    const fx = Math.sin(facing), fz = Math.cos(facing);
    for (const e of this.all()) {
      if (!e.alive || e.hidden || hitSet.has(e) || e.state === 'dormant' || e.state === 'statue') continue;
      let hit = false;
      for (const hp of e.hitPoints()) {
        const dx = hp.x - origin.x, dz = hp.z - origin.z;
        const d = Math.hypot(dx, dz);
        if (d - hp.r > range) continue;
        const dot = (dx * fx + dz * fz) / (d || 1);
        if (dot >= arcCos || d < hp.r + 0.6) { hit = true; break; }
      }
      if (hit) {
        hitSet.add(e);
        e.hurt(dmg, poise);
        n++;
      }
    }
    return n;
  }

  findLockTarget(pos, camYaw) {
    let best = null, bestScore = Infinity;
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    for (const e of this.all()) {
      if (!e.alive || e.hidden || e.state === 'dormant' || e.state === 'statue') continue;
      const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 22) continue;
      const dot = (dx * fx + dz * fz) / (d || 1);
      if (dot < -0.2 && d > 4) continue;
      const score = d * (1.6 - dot);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  resetAll() {
    for (const e of this.list) e.reset();
    for (const s of this.summons) { s.hidden = true; s.m.root.visible = false; this.G.scene.remove(s.m.root); }
    this.summons = [];
    for (const p of this.projectiles) this.G.scene.remove(p.mesh);
    for (const r of this.rings) this.G.scene.remove(r.mesh);
    for (const a of this.aoes) this.G.scene.remove(a.mesh);
    this.projectiles = []; this.rings = []; this.aoes = [];
    this.activeBoss = null;
    this.G.audio.setBoss(false);
  }

  startBoss(id) {
    const b = this.bosses[id];
    if (!b || !b.alive) return;
    this.activeBoss = b;
    b.wake();
    this.G.audio.setBoss(true);
  }

  summonWisps(at) {
    for (const s of [-1, 1]) {
      const w = new Wisp(this.G, { id: 'summon', x: at.x + s * 8, z: at.z + 4, type: 'wisp' });
      w.seiva = 0;
      w.aggro = true;
      w.state = 'chase';
      this.summons.push(w);
      this.G.fx.burst(w.pos.x, 2.3, w.pos.z, { n: 20, color: COL.smog, speed: 3, life: 0.8, size: 0.3 });
    }
  }

  // ---------------- perigos ----------------
  shoot(from, to, speed, dmg) {
    const dir = to.clone().sub(from);
    dir.y = to.y - from.y;
    dir.normalize();
    const mesh = new THREE.Mesh(this.projGeo, this.projMat);
    mesh.position.copy(from);
    this.G.scene.add(mesh);
    this.projectiles.push({ pos: from.clone(), vel: dir.multiplyScalar(speed), dmg, life: 3, mesh });
  }

  aoe(x, z, radius, delay, dmg, knock, owner) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0.25, depthWrite: false });
    const g = new THREE.Group();
    const disc = new THREE.Mesh(this.discGeo, mat);
    const edge = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffa060, transparent: true, opacity: 0.7, depthWrite: false }));
    g.add(disc, edge);
    g.position.set(x, 0.08, z);
    edge.scale.setScalar(radius);
    disc.scale.setScalar(0.01);
    this.G.scene.add(g);
    this.aoes.push({ x, z, radius, delay, t: 0, dmg, knock, mesh: g, disc, owner });
  }

  ring(x, z, speed, max, dmg) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, 0.3, z);
    m.scale.setScalar(0.5);
    this.G.scene.add(m);
    this.rings.push({ x, z, r: 0.5, speed, max, dmg, hit: false, mesh: m });
  }

  updateHazards(dt) {
    const G = this.G, P = G.player;
    this.projectiles = this.projectiles.filter((p) => {
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (Math.random() < dt * 30) G.fx.smoke(p.pos.x, p.pos.y, p.pos.z, { size: 0.35, life: 0.6, rise: 0.2, color: COL.smog, a: 0.6, spread: 0.1 });
      let dead = p.life <= 0 || p.pos.y < 0.1 || G.world.col.overlaps(p.pos.x, p.pos.z, 0.2, true);
      const dx = P.pos.x - p.pos.x, dz = P.pos.z - p.pos.z, dy = (P.pos.y + 1.0) - p.pos.y;
      if (!dead && dx * dx + dz * dz < 0.55 && Math.abs(dy) < 1.2) {
        const hit = P.receiveHit(p.dmg, p.pos, { knock: 3 });
        if (hit) dead = true;
      }
      if (dead) {
        G.fx.burst(p.pos.x, p.pos.y, p.pos.z, { n: 10, color: COL.smog, speed: 3, life: 0.5, size: 0.2 });
        G.scene.remove(p.mesh);
      }
      return !dead;
    });
    this.aoes = this.aoes.filter((a) => {
      a.t += dt;
      if (a.owner && !a.owner.alive) { G.scene.remove(a.mesh); return false; }
      const k = Math.min(1, a.t / a.delay);
      a.disc.scale.setScalar(Math.max(0.01, a.radius * k));
      if (a.t >= a.delay) {
        if (Math.hypot(P.pos.x - a.x, P.pos.z - a.z) < a.radius + P.radius * 0.5) P.receiveHit(a.dmg, { x: a.x, z: a.z }, { knock: a.knock });
        G.fx.burst(a.x, 0.3, a.z, { n: 30, color: COL.ash, speed: 6, life: 0.8, size: 0.4, additive: false, up: 0.8, grav: -8 });
        G.fx.burst(a.x, 0.3, a.z, { n: 14, color: COL.ember, speed: 5, life: 0.5, size: 0.18 });
        G.cam.shake(0.35);
        G.audio.slam();
        G.scene.remove(a.mesh);
        return false;
      }
      return true;
    });
    this.rings = this.rings.filter((r) => {
      r.r += r.speed * dt;
      r.mesh.scale.setScalar(r.r);
      r.mesh.material.opacity = 0.85 * (1 - r.r / r.max);
      const d = Math.hypot(P.pos.x - r.x, P.pos.z - r.z);
      if (!r.hit && Math.abs(d - r.r) < 0.75) {
        if (P.receiveHit(r.dmg, { x: r.x, z: r.z }, { knock: 7 })) r.hit = true;
        else if (P.invuln) r.hit = true;
      }
      if (Math.random() < dt * 60) {
        const a = Math.random() * TAU;
        G.fx.smoke(r.x + Math.cos(a) * r.r, 0.3, r.z + Math.sin(a) * r.r, { size: 0.8, life: 0.8, rise: 0.6, color: COL.ash, a: 0.5, spread: 0 });
      }
      if (r.r >= r.max) { G.scene.remove(r.mesh); return false; }
      return true;
    });
  }
}

// Antoni Gaudí: movimento, rolamento, combate e animação procedural.
import * as THREE from 'three';
import { buildGaudi } from './models.js';
import { clamp, damp, angleDiff, turnToward, smooth01, lerp } from './physics.js';
import { COL } from './fx.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const ARM_REST = -0.45;

const ROLL = { dur: 0.62, i0: 0.03, i1: 0.44, speed: 9.2, cost: 20 };
const BACKSTEP = { dur: 0.42, i0: 0.02, i1: 0.24, speed: 6.5, cost: 14 };
const LIGHT = [
  { dur: 0.66, a0: 0.22, a1: 0.36, cost: 17, dmg: 1.0, range: 2.8, arcCos: 0.3, chain: 0.42, poise: 20 },
  { dur: 0.6, a0: 0.18, a1: 0.32, cost: 17, dmg: 1.12, range: 2.8, arcCos: -0.05, chain: 0.4, poise: 20 },
];
const HEAVY = { dur: 1.08, a0: 0.5, a1: 0.64, cost: 30, dmg: 2.1, range: 3.2, arcCos: 0.1, poise: 55 };

export class Player {
  constructor(G) {
    this.G = G;
    this.m = buildGaudi();
    G.scene.add(this.m.root);
    this.pos = new V3();
    this.knock = new V3();
    this.facing = Math.PI;
    this.radius = 0.45;
    this.state = 'free';
    this.t = 0;
    this.hp = 100;
    this.stamina = 100;
    this.flasks = 3;
    this.stDelay = 0;
    this.invuln = false;
    this.lock = null;
    this.phase = 0;
    this.combo = 0;
    this.hitSet = new Set();
    this.speed = 0;
    this.sprinting = false;
    this.healed = false;
    this.pose = { legL: 0, legR: 0, armL: 0.1, armR: ARM_REST, shR: 0, tilt: 0, y: 0, spin: 0, spinY: 0, head: 0 };
    this.tipPos = new V3();
    this.lastStep = 0;
  }

  spawn(x, z, facing) {
    this.pos.set(x, 0, z);
    this.facing = facing;
    this.state = 'free';
    this.t = 0;
    this.knock.set(0, 0, 0);
    this.lock = null;
    this.invuln = false;
    const st = this.G.stats();
    this.hp = st.maxHp;
    this.stamina = st.maxSt;
    this.flasks = this.G.state.flasksMax;
    this.m.root.position.copy(this.pos);
    this.m.root.rotation.y = facing;
    this.m.spin.rotation.set(0, 0, 0);
    this.m.root.visible = true;
  }

  setState(s) { this.state = s; this.t = 0; this.hitSet.clear(); this.healed = false; }

  spend(cost) {
    this.stamina -= cost;
    this.stDelay = 0.65;
  }

  moveDir() {
    const mv = this.G.input.move();
    const yaw = this.G.cam.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -Math.cos(yaw), rz = Math.sin(yaw);
    let x = fx * mv.y + rx * mv.x, z = fz * mv.y + rz * mv.x;
    const mag = Math.min(1, Math.hypot(mv.x, mv.y));
    const l = Math.hypot(x, z);
    if (l > 1e-4) { x /= l; z /= l; }
    return { x, z, mag };
  }

  move(dx, dz) {
    this.pos.x += dx;
    this.pos.z += dz;
    this.G.world.col.resolve(this.pos, this.radius);
    this.G.enemies.pushOut(this.pos, this.radius);
    this.G.world.clampBounds(this.pos);
  }

  lockValid() {
    const L = this.lock;
    if (!L) return false;
    if (!L.alive || L.hidden || Math.hypot(L.pos.x - this.pos.x, L.pos.z - this.pos.z) > 30) { this.lock = null; return false; }
    return true;
  }

  faceLock(dt, rate = 14) {
    if (!this.lockValid()) return false;
    const want = Math.atan2(this.lock.pos.x - this.pos.x, this.lock.pos.z - this.pos.z);
    this.facing = turnToward(this.facing, want, rate * dt);
    return true;
  }

  startRoll(d) {
    if (this.stamina <= 0) return false;
    const back = d.mag < 0.15;
    const R = back ? BACKSTEP : ROLL;
    this.spend(R.cost);
    this.setState(back ? 'backstep' : 'roll');
    this.rollDir = back ? { x: -Math.sin(this.facing), z: -Math.cos(this.facing) } : { x: d.x, z: d.z };
    if (!back) this.facing = Math.atan2(d.x, d.z);
    this.G.audio.roll();
    return true;
  }

  startAttack(heavy, combo = 0) {
    if (this.stamina <= 0) return false;
    const A = heavy ? HEAVY : LIGHT[combo];
    this.spend(A.cost);
    this.combo = combo;
    this.setState(heavy ? 'heavy' : 'attack');
    const d = this.moveDir();
    if (!this.faceLock(1, 100) && d.mag > 0.2) this.facing = Math.atan2(d.x, d.z);
    return true;
  }

  // ---------- dano recebido ----------
  receiveHit(dmg, from, { knock = 4 } = {}) {
    const G = this.G;
    if (this.state === 'dead' || this.state === 'rest' || this.state === 'cutscene') return false;
    if (this.invuln) {
      if (!this.dodged) { this.dodged = true; G.audio.dodge(); }
      return false;
    }
    this.hp -= dmg;
    G.audio.hurt();
    G.cam.shake(0.25 + dmg / 60);
    G.hud.hurt();
    G.fx.burst(this.pos.x, 1.2, this.pos.z, { n: 14, color: COL.blood, speed: 3, additive: false, size: 0.22, life: 0.6 });
    if (this.hp <= 0) {
      this.hp = 0;
      this.setState('dead');
      this.lock = null;
      G.game.onPlayerDeath();
      return true;
    }
    const dx = this.pos.x - from.x, dz = this.pos.z - from.z;
    const l = Math.hypot(dx, dz) || 1;
    this.knock.set((dx / l) * knock, 0, (dz / l) * knock);
    this.setState('hit');
    return true;
  }

  // ---------- atualização ----------
  update(dt) {
    const G = this.G, I = G.input;
    const st = G.stats();
    this.t += dt;
    this.stamina = Math.min(this.stamina, st.maxSt);

    // fôlego
    if (this.stDelay > 0) this.stDelay -= dt;
    else if (!this.sprinting) this.stamina = Math.min(st.maxSt, this.stamina + (this.state === 'free' ? 52 : 26) * dt);

    // sombra de árvore viva cura devagar
    if (this.state !== 'dead' && this.hp < st.maxHp && G.world.nearLivingTree(this.pos)) {
      this.hp = Math.min(st.maxHp, this.hp + 4 * dt);
      if (Math.random() < dt * 4) G.fx.motes(this.pos.x, 0.4, this.pos.z, { r: 0.6, life: 1.2, size: 0.14 });
    }

    if (I.consume('lock', 400)) this.toggleLock();
    this.lockValid();

    const d = this.moveDir();
    this.sprinting = false;
    this.invuln = false;

    switch (this.state) {
      case 'free': {
        const wantSprint = I.isHeld('sprint') && d.mag > 0.2 && this.stamina > 0;
        let speed = 0;
        if (d.mag > 0.05) {
          speed = wantSprint ? 7.4 : 4.6 * d.mag;
          if (wantSprint) { this.sprinting = true; this.stamina -= 16 * dt; this.stDelay = 0.35; }
          this.move(d.x * speed * dt, d.z * speed * dt);
        }
        if (this.lock && !wantSprint) this.faceLock(dt);
        else if (d.mag > 0.05) this.facing = turnToward(this.facing, Math.atan2(d.x, d.z), 13 * dt);
        this.speed = damp(this.speed, speed, 12, dt);

        if (I.consume('roll')) { this.startRoll(d); break; }
        if (I.consume('attack')) { this.startAttack(false, 0); break; }
        if (I.consume('heavy')) { this.startAttack(true); break; }
        if (I.consume('flask')) {
          if (this.flasks > 0) { this.setState('flask'); G.audio.drink(); }
          else { G.audio.denied(); G.hud.toast('O frasco de orvalho está vazio'); }
          break;
        }
        if (I.consume('interact')) G.game.interact();
        break;
      }
      case 'roll':
      case 'backstep': {
        const R = this.state === 'roll' ? ROLL : BACKSTEP;
        this.invuln = this.t >= R.i0 && this.t <= R.i1;
        if (!this.invuln) this.dodged = false;
        const u = this.t / R.dur;
        const v = R.speed * (u < 0.66 ? 1 : Math.max(0, 1 - (u - 0.66) / 0.34));
        this.move(this.rollDir.x * v * dt, this.rollDir.z * v * dt);
        this.speed = 0;
        if (this.t >= R.dur) this.setState('free');
        else if (this.t > R.dur * 0.72) {
          if (I.peek('attack')) { I.consume('attack'); this.startAttack(false, 0); }
          else if (I.peek('roll')) { I.consume('roll'); this.startRoll(d); }
        }
        break;
      }
      case 'attack':
      case 'heavy': {
        const heavy = this.state === 'heavy';
        const A = heavy ? HEAVY : LIGHT[this.combo];
        if (this.t < A.a0 * 0.7) {
          if (!this.faceLock(dt, 10) && d.mag > 0.2) this.facing = turnToward(this.facing, Math.atan2(d.x, d.z), 8 * dt);
        }
        const lungeA = heavy ? 0.36 : 0.1, lungeB = heavy ? 0.58 : 0.32;
        if (this.t > lungeA && this.t < lungeB) {
          const sp = heavy ? 3.4 : 2.6;
          let close = false;
          if (this.lock) close = Math.hypot(this.lock.pos.x - this.pos.x, this.lock.pos.z - this.pos.z) < this.lock.radius + 1.3;
          if (!close) this.move(Math.sin(this.facing) * sp * dt, Math.cos(this.facing) * sp * dt);
        }
        if (this.t >= A.a0 && this.t <= A.a1) {
          if (!this.swung) { this.swung = true; G.audio.swing(heavy); }
          const dmg = st.dmg * A.dmg;
          const tip = this.m.tip.getWorldPosition(this.tipPos);
          G.fx.motes(tip.x, tip.y, tip.z, { n: 2, r: 0.1, life: 0.35, size: 0.22, rise: 0.1 });
          const n = G.enemies.hitArc(this.pos, this.facing, A.range, A.arcCos, dmg, A.poise, this.hitSet);
          if (n > 0 && !this.hitStop) { this.hitStop = true; G.hitStop(heavy ? 0.09 : 0.05); G.cam.shake(heavy ? 0.35 : 0.15); }
        }
        if (this.t < A.a0) { this.swung = false; this.hitStop = false; }
        if (!heavy && this.t >= A.chain && this.combo === 0 && I.peek('attack', 400) && this.stamina > 0) {
          I.consume('attack', 400);
          this.startAttack(false, 1);
          break;
        }
        if (this.t >= A.a1 + 0.12 && I.peek('roll')) { I.consume('roll'); this.startRoll(d); break; }
        if (this.t >= A.dur) {
          this.setState('free');
          if (!heavy && this.combo === 1 && I.peek('attack', 300)) { I.consume('attack'); this.startAttack(false, 0); }
        }
        break;
      }
      case 'flask': {
        if (d.mag > 0.05) this.move(d.x * 1.4 * dt, d.z * 1.4 * dt);
        this.faceLock(dt);
        if (!this.healed && this.t >= 0.55) {
          this.healed = true;
          this.flasks--;
          this.hp = Math.min(st.maxHp, this.hp + st.maxHp * 0.55);
          G.fx.motes(this.pos.x, 0.5, this.pos.z, { n: 30, r: 0.7, life: 1.4, size: 0.2, rise: 1.6 });
        }
        if (this.t >= 1.1) this.setState('free');
        break;
      }
      case 'hit': {
        this.move(this.knock.x * dt, this.knock.z * dt);
        this.knock.multiplyScalar(Math.exp(-7 * dt));
        if (this.t >= 0.4) this.setState('free');
        break;
      }
      case 'kneel':
        if (this.t >= 1.0) this.setState('free');
        break;
      case 'dead':
      case 'rest':
      case 'cutscene':
        break;
    }

    this.animate(dt);
    this.m.root.position.copy(this.pos);
    this.m.root.rotation.y = this.facing;
  }

  toggleLock() {
    if (this.lock) { this.lock = null; return; }
    this.lock = this.G.enemies.findLockTarget(this.pos, this.G.cam.yaw);
    if (!this.lock) {
      // sem alvo: recentraliza a câmera atrás de Gaudí
      this.G.cam.yaw = this.facing;
    }
  }

  // ---------- animação ----------
  animate(dt) {
    const P = this.pose, m = this.m;
    const u = this.t;
    let T = { legL: 0, legR: 0, armL: 0.08, armR: ARM_REST, shR: 0, tilt: 0.04, y: 0, spin: 0, spinY: 0, head: 0 };
    let direct = false;
    switch (this.state) {
      case 'free': {
        const k = Math.min(1, this.speed / 4.6);
        this.phase += dt * (3 + this.speed * 1.55);
        const sw = Math.sin(this.phase) * 0.75 * k;
        T.legL = sw; T.legR = -sw;
        T.armL = 0.08 - sw * 0.7;
        T.armR = ARM_REST + sw * 0.35;
        T.y = -Math.abs(Math.cos(this.phase)) * 0.06 * k;
        T.tilt = 0.04 + (this.sprinting ? 0.28 : 0.08 * k);
        if (k > 0.3 && Math.sin(this.phase) * Math.sin(this.phase - dt * 8) < 0 && performance.now() - this.lastStep > 180) {
          this.lastStep = performance.now();
          this.G.audio.step();
        }
        break;
      }
      case 'roll': {
        const k = clamp(u / ROLL.dur, 0, 1);
        T.spin = smooth01(k / 0.8) * TAU;
        T.legL = -1.3; T.legR = -1.1; T.armL = -1.2; T.armR = -1.4;
        T.y = -Math.sin(k * Math.PI) * 0.35;
        direct = true;
        break;
      }
      case 'backstep': {
        const k = clamp(u / BACKSTEP.dur, 0, 1);
        T.tilt = -0.25 * Math.sin(k * Math.PI);
        T.legL = 0.5 * Math.sin(k * Math.PI); T.legR = -0.3 * Math.sin(k * Math.PI);
        T.y = -0.08;
        break;
      }
      case 'attack': {
        const A = LIGHT[this.combo];
        direct = true;
        if (this.combo === 0) {
          if (u < A.a0) T.armR = lerp(ARM_REST, 2.5, smooth01(u / A.a0));
          else if (u < A.a1) T.armR = lerp(2.5, 5.0, smooth01((u - A.a0) / (A.a1 - A.a0)));
          else T.armR = lerp(5.0 - TAU, ARM_REST, smooth01((u - A.a1) / (A.dur - A.a1)));
          T.tilt = u > A.a0 && u < A.a1 + 0.15 ? 0.3 : 0.1;
          T.legL = -0.45; T.legR = 0.35;
          T.y = -0.08;
        } else {
          T.armR = -1.55;
          if (u < A.a0) T.shR = lerp(0, -1.3, smooth01(u / A.a0));
          else if (u < A.a1) T.shR = lerp(-1.3, 1.4, smooth01((u - A.a0) / (A.a1 - A.a0)));
          else { T.shR = lerp(1.4, 0, smooth01((u - A.a1) / (A.dur - A.a1))); T.armR = lerp(-1.55, ARM_REST, smooth01((u - A.a1) / (A.dur - A.a1))); }
          T.spinY = T.shR * 0.3;
          T.legL = 0.3; T.legR = -0.4;
          T.y = -0.06;
        }
        T.armL = -0.3;
        break;
      }
      case 'heavy': {
        const A = HEAVY;
        direct = true;
        if (u < A.a0) T.armR = lerp(ARM_REST, 2.9, smooth01(u / A.a0));
        else if (u < A.a1) T.armR = lerp(2.9, 5.0, smooth01((u - A.a0) / (A.a1 - A.a0)));
        else T.armR = lerp(5.0 - TAU, ARM_REST, smooth01((u - A.a1 - 0.15) / (A.dur - A.a1 - 0.15)));
        T.armL = T.armR;
        T.tilt = u < A.a0 ? -0.15 * smooth01(u / A.a0) : u < A.a1 + 0.25 ? 0.45 : 0.1;
        T.y = u > A.a0 && u < A.a1 + 0.3 ? -0.22 : -0.05;
        T.legL = -0.6; T.legR = 0.45;
        if (u >= A.a1 && u < A.a1 + dt * 1.5) {
          const tip = this.m.tip.getWorldPosition(this.tipPos);
          this.G.fx.burst(tip.x, 0.2, tip.z, { n: 16, color: COL.green, speed: 4, life: 0.6, size: 0.2 });
        }
        break;
      }
      case 'flask': {
        const k = smooth01(u / 0.45) * (1 - smooth01((u - 0.8) / 0.3));
        T.armL = -2.5 * k; T.head = -0.35 * k;
        T.tilt = -0.05;
        break;
      }
      case 'hit':
        T.tilt = -0.4 * (1 - u / 0.4);
        T.armL = 0.4; T.armR = 0.2;
        break;
      case 'kneel':
      case 'rest': {
        const k = this.state === 'rest' ? 1 : smooth01(u / 0.25) * (1 - smooth01((u - 0.75) / 0.25));
        T.y = -0.42 * k; T.legL = -1.45 * k; T.legR = 0.35 * k + 0.9 * k;
        T.armL = -0.9 * k; T.tilt = 0.25 * k; T.armR = ARM_REST - 0.3 * k;
        break;
      }
      case 'dead': {
        const k = smooth01(u / 0.9);
        T.spin = -Math.PI / 2 * k;
        T.y = -0.55 * k;
        T.armL = -2.4 * k; T.armR = -2.2 * k; T.legL = -0.2; T.legR = 0.2;
        direct = true;
        break;
      }
    }
    const r = direct ? 1 : 1 - Math.exp(-16 * dt);
    for (const key in T) P[key] += (T[key] - P[key]) * r;
    if (this.state === 'roll' || this.state === 'dead') P.spin = T.spin;
    else if (P.spin > 0.01 || P.spin < -0.01) P.spin *= Math.exp(-20 * dt);

    m.legL.rotation.x = P.legL;
    m.legR.rotation.x = P.legR;
    m.armL.rotation.x = P.armL;
    m.armR.rotation.x = P.armR;
    m.shR.rotation.y = P.shR;
    m.head.rotation.x = P.head;
    m.spin.rotation.x = P.tilt + P.spin;
    m.spin.rotation.y = P.spinY;
    m.spin.position.y = 0.85 + P.y;
    m.glow.emissiveIntensity = 1.2 + Math.sin(performance.now() * 0.004) * 0.3 + (this.state === 'attack' || this.state === 'heavy' ? 1.5 : 0);
  }
}

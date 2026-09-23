// Câmera em terceira pessoa com trava de mira e tremor.
import * as THREE from 'three';
import { angleDiff, clamp, damp } from './physics.js';

const V3 = THREE.Vector3;

export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.yaw = Math.PI;
    this.pitch = 0.3;
    this.dist = 6.4;
    this.curDist = 6.4;
    this.target = new V3(0, 1.5, 100);
    this.shakeAmp = 0;
    this.tmp = new V3();
    this.look = new V3();
  }

  shake(a) { this.shakeAmp = Math.max(this.shakeAmp, Math.min(1, a)); }

  snap(player) {
    this.target.set(player.pos.x, player.pos.y + 1.55, player.pos.z);
    this.yaw = player.facing;
    this.pitch = 0.3;
  }

  update(dt, player, lock, look, col) {
    if (lock) {
      const dx = lock.pos.x - player.pos.x, dz = lock.pos.z - player.pos.z;
      const want = Math.atan2(dx, dz);
      this.yaw += angleDiff(this.yaw, want) * (1 - Math.exp(-9 * dt));
      const d = Math.hypot(dx, dz);
      const h = lock.lockHeight ?? 1.4;
      const wantPitch = clamp(0.22 + (h - 1.5) * 0.04 - d * 0.004, 0.08, 0.5);
      this.pitch = damp(this.pitch, wantPitch, 5, dt);
    } else {
      this.yaw -= look.x;
      this.pitch = clamp(this.pitch + look.y, -0.3, 1.15);
    }
    const tgt = this.tmp.set(player.pos.x, player.pos.y + 1.55, player.pos.z);
    this.target.x = damp(this.target.x, tgt.x, 14, dt);
    this.target.y = damp(this.target.y, tgt.y, 8, dt);
    this.target.z = damp(this.target.z, tgt.z, 14, dt);

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const ox = -Math.sin(this.yaw) * cp, oy = sp, oz = -Math.cos(this.yaw) * cp;
    // evita atravessar paredes: encurta o braço da câmera
    let want = this.dist + (lock?.lockHeight > 4 ? 2.2 : 0);
    for (let s = 1.2; s <= want; s += 0.4) {
      const px = this.target.x + ox * s, pz = this.target.z + oz * s, py = this.target.y + oy * s;
      if (py < 7 && col.overlaps(px, pz, 0.25, true)) { want = Math.max(1.4, s - 0.5); break; }
    }
    this.curDist = want < this.curDist ? want : damp(this.curDist, want, 3, dt);
    const d = this.curDist;
    const cam = this.cam;
    cam.position.set(this.target.x + ox * d, Math.max(0.4, this.target.y + oy * d), this.target.z + oz * d);

    if (this.shakeAmp > 0) {
      const a = this.shakeAmp * 0.35;
      cam.position.x += (Math.random() - 0.5) * a;
      cam.position.y += (Math.random() - 0.5) * a;
      cam.position.z += (Math.random() - 0.5) * a;
      this.shakeAmp = Math.max(0, this.shakeAmp - dt * 2.5);
    }
    this.look.copy(this.target);
    if (lock) {
      const lx = lock.pos.x - player.pos.x, lz = lock.pos.z - player.pos.z;
      const l = Math.hypot(lx, lz) || 1;
      this.look.x += (lx / l) * 1.5;
      this.look.z += (lz / l) * 1.5;
      this.look.y += Math.min(2.5, ((lock.lockHeight ?? 1.4) - 1.4) * 0.35);
    }
    cam.lookAt(this.look);
  }
}

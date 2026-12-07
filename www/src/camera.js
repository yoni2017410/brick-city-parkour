// Third-person orbit camera with smoothing, wall avoidance, speed FOV kick and screen shake.
import * as THREE from "three";

export class FollowCamera {
  constructor(camera, physics) {
    this.cam = camera; this.physics = physics;
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 6; this.curDist = 6;
    this.target = new THREE.Vector3(); this.shakeT = 0; this.shakeAmp = 0;
    this.baseFov = camera.fov;
  }

  rotate(dx, dy, invert) {
    this.yaw -= dx;
    this.pitch = Math.max(-0.35, Math.min(1.2, this.pitch + (invert ? -dy : dy)));
  }

  shake(amp, time = 0.35) { this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeT = time; }

  snap(p) { this.target.set(p.x, p.y + 1.4, p.z); this.update(1, p, 0, true); }

  update(dt, playerPos, speed, instant = false) {
    const k = instant ? 1 : 1 - Math.exp(-dt * 12);
    this.target.x += (playerPos.x - this.target.x) * k;
    this.target.y += (playerPos.y + 1.4 - this.target.y) * (instant ? 1 : 1 - Math.exp(-dt * 7));
    this.target.z += (playerPos.z - this.target.z) * k;
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;
    const t = this.target;
    const hit = this.physics.raycast(t.x, t.y, t.z, dx, dy, dz, this.dist);
    const want = Math.max(1.2, hit - 0.35);
    this.curDist = want < this.curDist ? want : this.curDist + (want - this.curDist) * Math.min(1, dt * 3);
    this.cam.position.set(t.x + dx * this.curDist, t.y + dy * this.curDist, t.z + dz * this.curDist);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.max(0, this.shakeT) * 3;
      this.cam.position.x += (Math.random() - 0.5) * a; this.cam.position.y += (Math.random() - 0.5) * a;
    } else this.shakeAmp = 0;
    this.cam.lookAt(t);
    const fov = this.baseFov + Math.min(14, Math.max(0, speed - 7) * 2.2);
    this.cam.fov += (fov - this.cam.fov) * Math.min(1, dt * 4);
    this.cam.updateProjectionMatrix();
  }
}

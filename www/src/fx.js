// Pooled particles: dust puffs, sparkles, splashes and tumbling brick debris (gravity, bounce, spin).
import * as THREE from "three";

const MAX = 400;

export class Particles {
  constructor(scene, physics) {
    this.physics = physics;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false; this.mesh.frustumCulled = false;
    this.p = [];
    const c = new THREE.Color(1, 1, 1);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX; i++) { this.p.push({ life: 0 }); this.mesh.setColorAt(i, c); this.mesh.setMatrixAt(i, zero); }
    this.next = 0; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
    this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.col = new THREE.Color();
    scene.add(this.mesh);
  }

  spawn(x, y, z, vx, vy, vz, size, color, life, opts = {}) {
    const i = this.next; this.next = (this.next + 1) % MAX;
    const p = this.p[i];
    Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, rx: 0, ry: 0, rz: 0,
      sx: opts.sx ?? 1, sy: opts.sy ?? 1, sz: opts.sz ?? 1, g: opts.g ?? 0, bounce: opts.bounce ?? false,
      spin: opts.spin ?? 0, shrink: opts.shrink ?? true, floor: opts.bounce ? this.physics.groundHeight(x, y + 0.5, z) : -999 });
    this.mesh.setColorAt(i, this.col.setHex(color));
    this.mesh.instanceColor.needsUpdate = true;
  }

  dust(x, y, z, n = 10, color = 0xe8e2d6, power = 2.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = power * (0.5 + Math.random() * 0.5);
      this.spawn(x, y + 0.1, z, Math.cos(a) * s, 0.6 + Math.random() * 1.2, Math.sin(a) * s, 0.12 + Math.random() * 0.1, color, 0.45 + Math.random() * 0.3);
    }
  }

  sparkle(x, y, z, color = 0xf7c948, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2, s = 3 + Math.random() * 3;
      this.spawn(x, y, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s + 2, Math.sin(a) * Math.cos(b) * s, 0.12, color, 0.6, { g: 6, spin: 8 });
    }
  }

  splash(x, y, z) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
      this.spawn(x, y, z, Math.cos(a) * s, 5 + Math.random() * 5, Math.sin(a) * s, 0.15, 0xbfe6ff, 1.0, { g: 18 });
    }
  }

  bricks(x, y, z, colors, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 5;
      this.spawn(x, y + 0.5, z, Math.cos(a) * s, 4 + Math.random() * 6, Math.sin(a) * s, 0.28,
        colors[i % colors.length], 2.6, { sx: 1.4, sy: 0.7, sz: 0.9, g: 22, bounce: true, spin: 10, shrink: false });
    }
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i];
      if (p.life <= 0) {
        if (p.wasAlive) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); p.wasAlive = false; any = true; }
        continue;
      }
      p.wasAlive = true; any = true;
      p.life -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (!p.g) { p.vx *= 1 - dt * 3; p.vz *= 1 - dt * 3; p.vy *= 1 - dt * 2; }
      if (p.bounce && p.y < p.floor + p.size * 0.35) {
        p.y = p.floor + p.size * 0.35;
        if (p.vy < 0) p.vy = -p.vy * 0.4;
        p.vx *= 0.7; p.vz *= 0.7; p.spin *= 0.7;
      }
      p.rx += p.spin * dt; p.rz += p.spin * 0.7 * dt;
      const k = p.shrink ? Math.max(0, p.life / p.max) : Math.min(1, p.life * 3);
      const sz = p.size * k;
      this.q.setFromEuler(this.e.set(p.rx, p.ry, p.rz));
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(sz * p.sx, sz * p.sy, sz * p.sz));
      this.mesh.setMatrixAt(i, this.m);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

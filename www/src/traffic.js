// Brick cars driving rectangular loops on the roads. Touching one knocks the player flying.
import * as THREE from "three";
import { roadLine } from "./world.js";
import { PALETTE } from "./config.js";

function carModel(color) {
  const g = new THREE.Group();
  const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 });
  const add = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(2.0, 0.6, 4.2, color, 0, 0.55, 0);
  add(1.8, 0.7, 2.0, color, 0, 1.2, -0.2);
  add(1.84, 0.5, 1.6, 0x9fd6ff, 0, 1.2, -0.2).material.roughness = 0.1;
  add(1.6, 0.18, 0.1, 0xfff3b0, 0, 0.6, 2.12);
  for (const sx of [-0.55, 0.55]) add(0.3, 0.2, 0.08, 0xff4040, sx, 0.65, -2.11);
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14); wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = mat(0x222222);
  for (const [x, z] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) { const w = new THREE.Mesh(wheelGeo, wheelMat); w.position.set(x, 0.38, z); g.add(w); }
  // studs on the roof
  const sg = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10);
  for (let x = -0.5; x <= 0.5; x += 1) for (let z = -0.9; z <= 0.5; z += 0.7) { const s = new THREE.Mesh(sg, mat(color)); s.position.set(x, 1.62, z); g.add(s); }
  return g;
}

export class Traffic {
  constructor(scene) {
    this.cars = [];
    const loops = [[0, 6, 0, 6], [1, 5, 1, 5], [0, 3, 3, 6], [3, 6, 0, 3], [2, 4, 0, 6], [0, 6, 2, 4], [1, 3, 1, 3], [4, 6, 4, 6]];
    const colors = ["red", "blue", "yellow", "green", "white", "orange", "teal", "purple"];
    loops.forEach((l, i) => {
      for (let j = 0; j < 2; j++) {
        const mesh = carModel(PALETTE[colors[(i + j * 3) % colors.length]]);
        scene.add(mesh);
        const x0 = roadLine(l[0]) + 2, x1 = roadLine(l[1]) - 2, z0 = roadLine(l[2]) + 2, z1 = roadLine(l[3]) - 2;
        const per = 2 * (x1 - x0 + z1 - z0);
        this.cars.push({ mesh, x0, x1, z0, z1, per, s: (j * 0.5 + i * 0.13) * per, speed: 8 + (i % 3) * 1.5, pos: new THREE.Vector3(), yaw: 0, cool: 0 });
      }
    });
    this.update(0);
  }

  // param s along the rectangle perimeter (counter-clockwise)
  place(c) {
    let s = ((c.s % c.per) + c.per) % c.per;
    const w = c.x1 - c.x0, d = c.z1 - c.z0;
    let x, z, yaw;
    if (s < w) { x = c.x0 + s; z = c.z0; yaw = Math.PI / 2; }
    else if ((s -= w) < d) { x = c.x1; z = c.z0 + s; yaw = 0; }
    else if ((s -= d) < w) { x = c.x1 - s; z = c.z1; yaw = -Math.PI / 2; }
    else { s -= w; x = c.x0; z = c.z1 - s; yaw = Math.PI; }
    c.pos.set(x, 0, z);
    let dy = yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    c.yaw += dy * 0.25;
    c.mesh.position.copy(c.pos); c.mesh.rotation.y = c.yaw;
  }

  update(dt) { for (const c of this.cars) { c.s += c.speed * dt; c.cool = Math.max(0, c.cool - dt); this.place(c); } }

  // returns the car hitting the player, if any
  hit(p) {
    for (const c of this.cars) {
      if (c.cool > 0 || p.y > 1.7) continue;
      const dx = p.x - c.pos.x, dz = p.z - c.pos.z;
      const along = Math.abs(dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)), side = Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw));
      if (along < 2.4 && side < 1.35) { c.cool = 1; return c; }
    }
    return null;
  }
}

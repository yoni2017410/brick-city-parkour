// Collects static geometry per material, merges it into a few big meshes (few draw calls),
// and collects studs/windows into instanced meshes.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/jsm/BufferGeometryUtils.js";

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box geometry in world space with world-scaled UVs so textures line up across neighbours.
export function worldBox(x0, y0, z0, x1, y1, z1, uvScale = 2.4) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (nx > 0.5) uv.setXY(i, z / uvScale, y / uvScale);
    else if (ny > 0.5) uv.setXY(i, x / uvScale, z / uvScale);
    else uv.setXY(i, x / uvScale, y / uvScale);
  }
  return g;
}

export class Builder {
  constructor(materials) {
    this.materials = materials;  // key -> material
    this.parts = new Map();      // key -> [geometry]
    this.studs = [];             // [x, y, z, color]
    this.windows = [];           // [x, y, z, sx, sy, sz]
  }

  // Geometry is grouped per material AND per 64 m chunk so off-screen parts get frustum-culled.
  add(key, geo) {
    geo.computeBoundingBox();
    const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const big = bb.max.x - bb.min.x > 100;
    const k = big ? key + "|all" : `${key}|${Math.floor(cx / 64)},${Math.floor(cz / 64)}`;
    if (!this.parts.has(k)) this.parts.set(k, []);
    this.parts.get(k).push(geo);
  }

  box(key, x0, y0, z0, x1, y1, z1, uvScale) {
    this.add(key, worldBox(x0, y0, z0, x1, y1, z1, uvScale));
  }

  cylinder(key, x, y0, z, r, h, seg = 12) {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    g.translate(x, y0 + h / 2, z);
    this.add(key, g);
  }

  // Studs on a rectangle top surface at 1 m pitch.
  studGrid(x0, z0, x1, z1, y, color, pitch = 1, max = 400) {
    const nx = Math.floor((x1 - x0) / pitch), nz = Math.floor((z1 - z0) / pitch);
    if (nx * nz > max) pitch *= Math.sqrt((nx * nz) / max);
    const sx = x0 + ((x1 - x0) % pitch) / 2 + pitch / 2, sz = z0 + ((z1 - z0) % pitch) / 2 + pitch / 2;
    for (let x = sx; x < x1 - 0.2; x += pitch)
      for (let z = sz; z < z1 - 0.2; z += pitch) this.studs.push([x, y, z, color]);
  }

  build(scene, quality) {
    const group = new THREE.Group();
    for (const [k, geos] of this.parts) {
      const key = k.split("|")[0];
      const geo = mergeGeometries(geos, false);
      geos.forEach(g => g.dispose());
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, this.materials[key]);
      mesh.castShadow = !key.startsWith("ground") && !key.startsWith("water");
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    // studs: open cylinder + top cap (no hidden bottom), instanced per 48 m chunk for culling
    const side = new THREE.CylinderGeometry(0.28, 0.28, 0.18, quality.studSegments, 1, true);
    side.translate(0, 0.09, 0);
    const cap = new THREE.CircleGeometry(0.28, quality.studSegments);
    cap.rotateX(-Math.PI / 2); cap.translate(0, 0.18, 0);
    const studGeo = mergeGeometries([side, cap], false);
    const studMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 });
    const chunks = new Map();
    for (const s of this.studs) {
      const ck = `${Math.floor(s[0] / 48)},${Math.floor(s[2] / 48)}`;
      if (!chunks.has(ck)) chunks.set(ck, []);
      chunks.get(ck).push(s);
    }
    const m = new THREE.Matrix4(), col = new THREE.Color();
    for (const list of chunks.values()) {
      const studs = new THREE.InstancedMesh(studGeo, studMat, list.length);
      list.forEach(([x, y, z, c], i) => { m.makeTranslation(x, y, z); studs.setMatrixAt(i, m); studs.setColorAt(i, col.setHex(c)); });
      studs.computeBoundingSphere();
      studs.castShadow = quality.shadows; studs.receiveShadow = true;
      group.add(studs);
    }
    // windows
    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const winMat = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, roughness: 0.06, metalness: 0.35, emissive: 0x1b3550, emissiveIntensity: 0.35 });
    const wins = new THREE.InstancedMesh(winGeo, winMat, this.windows.length);
    const s = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3();
    this.windows.forEach(([x, y, z, sx, sy, sz], i) => {
      m.compose(p.set(x, y, z), q, s.set(sx, sy, sz)); wins.setMatrixAt(i, m);
    });
    wins.receiveShadow = true; wins.computeBoundingSphere();
    group.add(wins);
    scene.add(group);
    this.stats = { meshes: this.parts.size, studChunks: chunks.size, studs: this.studs.length, windows: this.windows.length };
    return group;
  }
}

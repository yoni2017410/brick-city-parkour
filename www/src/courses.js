// Parkour course data and the code that builds them into the world.
import * as THREE from "three";
import { box } from "./physics.js";
import { PALETTE } from "./config.js";

const G = 0.25; // sidewalk height

// Every route step is designed against the player's limits (see config.js):
// rises of 1.2 m per jump, gaps up to 3 m for a single jump; longer gaps use double jump / wall run.
export const COURSES = [
  {
    id: "rooftops", name: "התחלה על הגגות", difficulty: "קל",
    medals: [15, 25, 45],
    start: [7, G, -16], yaw: Math.PI / 2,
    items: [
      { t: "plat", b: [10, G, -17.5, 13, 1.45, -14.5], c: "red" },
      { t: "plat", b: [14.5, G, -17.5, 17.5, 2.65, -14.5], c: "yellow" },
      { t: "plat", b: [19, G, -17.5, 22, 3.85, -14.5], c: "blue" },
      { t: "plat", b: [22, 3.45, -16.5, 29.5, 3.85, -15.5], c: "white" },
      { t: "plat", b: [25.2, G, -16.3, 25.8, 3.45, -15.7], c: "dark" },
      { t: "plat", b: [30.5, 3.45, -18, 34.5, 3.85, -14], c: "orange" },
      { t: "tramp", x: 38.5, z: -16, y: G },
      { t: "plat", b: [41, G, -22, 49, 5.25, -10], c: "teal" },
      { t: "bar", b: [46.5, 6.35, -22, 47.1, 6.95, -10], c: "red" },
      { t: "plat", b: [46.5, 5.25, -22.6, 47.1, 6.95, -22], c: "red" },
      { t: "plat", b: [46.5, 5.25, -10, 47.1, 6.95, -9.4], c: "red" },
      { t: "plat", b: [52, G, -20, 58, 6.45, -12], c: "red" },
    ],
    checkpoints: [[20.5, 3.85, -16], [44, 5.25, -16]],
    finish: [55.5, 6.45, -16],
    gold: [[32.5, 4.6, -16]],
  },
  {
    id: "construction", name: "אתר הבנייה", difficulty: "בינוני",
    medals: [22, 35, 60],
    start: [-58, G, 48], yaw: Math.PI / 2,
    items: [
      { t: "crate", x: -56, z: 45, y: G },
      { t: "plat", b: [-53.5, G, 42, -52.5, 2.85, 54], c: "grey" },
      { t: "scaf", b: [-52.5, 2.45, 44, -48.5, 2.85, 52], c: "yellow" },
      { t: "scaf", b: [-48.5, 3.65, 44, -45.5, 4.05, 47], c: "orange" },
      { t: "scaf", b: [-48.5, 4.85, 49, -45.5, 5.25, 52], c: "orange" },
      { t: "scaf", b: [-44, 6.05, 49, -40, 6.45, 53], c: "blue" },
      { t: "mover", size: [3, 0.4, 3], a: [-38.5, 6.45, 51], b: [-30.5, 6.45, 51], period: 5, c: "red" },
      { t: "scaf", b: [-27, 6.05, 49, -23, 6.45, 53], c: "blue" },
      { t: "wall", b: [-22, 4.5, 48.4, -15, 10, 49], c: "white" },
      { t: "scaf", b: [-14, 6.05, 46, -10, 6.45, 54], c: "green" },
      { t: "scaf", b: [-10, 6.05, 48, -4.5, 6.45, 52], c: "green" },
      { t: "plat", b: [-9, 7.55, 48, -6, 8.0, 52], c: "red" },
      { t: "plat", b: [-9, 6.45, 47.6, -6, 8.0, 48], c: "dark" },
      { t: "plat", b: [-9, 6.45, 52, -6, 8.0, 52.4], c: "dark" },
    ],
    checkpoints: [[-42, 6.45, 51], [-25, 6.45, 51], [-12, 6.45, 50]],
    finish: [-5.5, 6.45, 50],
    gold: [[-50.5, 3.6, 50]],
  },
  {
    id: "harbor", name: "גובהי הנמל", difficulty: "קשה",
    medals: [25, 40, 70],
    start: [104, G, -30], yaw: Math.PI / 2,
    items: [
      { t: "plat", b: [108, G, -32, 111.5, 2.85, -27], c: "red" },
      { t: "plat", b: [111.5, 2.45, -30, 121, 2.85, -29], c: "white", piles: true },
      { t: "plat", b: [121, 2.45, -32, 125, 2.85, -27], c: "yellow", piles: true },
      { t: "mover", size: [4, 0.4, 4], a: [123, 2.85, -23], b: [123, 2.85, -13], period: 5, c: "orange" },
      { t: "plat", b: [121, 2.45, -9, 125, 2.85, -5], c: "yellow", piles: true },
      { t: "wall", b: [120.4, 3.5, -4, 121, 9, 3], c: "blue" },
      { t: "wall", b: [125, 3.5, -4, 125.6, 9, 3], c: "red" },
      { t: "plat", b: [121, 3.65, 4, 125, 4.05, 8], c: "green", piles: true },
      { t: "plat", b: [121, 1.05, 10, 125, 1.45, 14], c: "tan", piles: true },
      { t: "tramp", x: 123, z: 12, y: 1.45 },
      { t: "plat", b: [119, 6.05, 16, 127, 6.45, 22], c: "yellow", tower: true },
      { t: "plat", b: [104, 6.05, 18.5, 119, 6.45, 19.5], c: "yellow" },
      { t: "plat", b: [100, 6.05, 16, 104, 6.45, 22], c: "red", tower: true },
    ],
    checkpoints: [[123, 2.85, -29.5], [123, 2.85, -7], [123, 4.05, 6], [123, 6.45, 19]],
    finish: [102, 6.45, 19],
    gold: [[123, 9.5, -0.5]],
  },
];

export function buildCourses(B, physics, scene, goldSpots) {
  const runtime = { movers: [], tramps: [], rings: [], finishes: [], pads: [] };
  const solid = (b, extra) => physics.addStatic(box(...b, extra));

  for (const course of COURSES) {
    for (const it of course.items) {
      const col = PALETTE[it.c] ?? 0xffffff;
      if (it.t === "plat" || it.t === "wall" || it.t === "bar" || it.t === "scaf") {
        const [x0, y0, z0, x1, y1, z1] = it.b;
        B.box("brick_" + it.c, x0, y0, z0, x1, y1, z1);
        solid(it.b);
        if (it.t !== "wall") B.studGrid(x0, z0, x1, z1, y1, col);
        if (it.t === "scaf") { // scaffolding poles down to the ground
          for (const [px, pz] of [[x0 + 0.15, z0 + 0.15], [x1 - 0.15, z0 + 0.15], [x0 + 0.15, z1 - 0.15], [x1 - 0.15, z1 - 0.15]])
            B.box("plain_grey", px - 0.1, 0, pz - 0.1, px + 0.1, y0, pz + 0.1);
        }
        if (it.piles) for (const [px, pz] of [[x0 + 0.3, (z0 + z1) / 2], [x1 - 0.3, (z0 + z1) / 2]])
          B.box("wood_x", px - 0.25, -3, pz - 0.25, px + 0.25, y0, pz + 0.25, 2);
        if (it.tower) B.box("plain_dark", (x0 + x1) / 2 - 0.6, -3, (z0 + z1) / 2 - 0.6, (x0 + x1) / 2 + 0.6, y0, (z0 + z1) / 2 + 0.6);
      } else if (it.t === "tramp") {
        const y = it.y, s = 1.2;
        B.box("plain_dark", it.x - s, y, it.z - s, it.x + s, y + 0.3, it.z + s);
        B.box("glow_red", it.x - s + 0.15, y + 0.3, it.z - s + 0.15, it.x + s - 0.15, y + 0.4, it.z + s - 0.15);
        solid([it.x - s, y, it.z - s, it.x + s, y + 0.4, it.z + s], { kind: "tramp" });
      } else if (it.t === "crate") {
        const s = 0.6, y = it.y;
        const b = physics.addCrate(box(it.x - s, y, it.z - s, it.x + s, y + 1.2, it.z + s));
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: 0xc8874a, roughness: 0.6 }));
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.15, 1.24), new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.6 }));
        lid.position.y = 0.45; mesh.add(lid);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh); b.mesh = mesh;
      } else if (it.t === "mover") {
        const [w, h, d] = it.size;
        const b = physics.addMover(box(0, 0, 0, w, h, d));
        b.w = w; b.h = h; b.d = d;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
        mesh.castShadow = mesh.receiveShadow = true;
        // studs on top
        const sg = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10);
        const studs = new THREE.InstancedMesh(sg, mesh.material, Math.floor(w) * Math.floor(d));
        let i = 0; const m4 = new THREE.Matrix4();
        for (let x = 0; x < Math.floor(w); x++) for (let z = 0; z < Math.floor(d); z++)
          studs.setMatrixAt(i++, m4.makeTranslation(-w / 2 + 0.5 + x, h / 2 + 0.09, -d / 2 + 0.5 + z));
        mesh.add(studs);
        scene.add(mesh);
        runtime.movers.push({ box: b, mesh, a: it.a, b: it.b, period: it.period });
        setMover(runtime.movers.at(-1), 0);
      }
    }
    // checkpoint rings
    const pts = [course.start, ...course.checkpoints, course.finish];
    course.checkpoints.forEach((p, i) => {
      const next = pts[i + 2], prev = pts[i];
      const yaw = Math.atan2(next[0] - prev[0], next[2] - prev[2]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 10, 32),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf7c948, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }));
      ring.position.set(p[0], p[1] + 1.6, p[2]);
      ring.rotation.y = yaw;
      ring.visible = false;
      scene.add(ring);
      runtime.rings.push({ course: course.id, index: i, mesh: ring, pos: [p[0], p[1] + 1.6, p[2]] });
    });
    // finish arch with a checkered banner
    const f = course.finish;
    const arch = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.4 });
    for (const s of [-1.6, 1.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 0.3), postMat); post.position.set(s, 1.5, 0); arch.add(post);
    }
    const flagC = document.createElement("canvas"); flagC.width = 128; flagC.height = 32;
    const fg = flagC.getContext("2d");
    for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { fg.fillStyle = (x + y) % 2 ? "#111" : "#fff"; fg.fillRect(x * 8, y * 8, 8, 8); }
    const flagTex = new THREE.CanvasTexture(flagC); flagTex.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.8, 0.1), new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.6 }));
    banner.position.y = 3.2; arch.add(banner);
    const prevPt = course.checkpoints.at(-1);
    arch.rotation.y = Math.atan2(f[0] - prevPt[0], f[2] - prevPt[2]);
    arch.position.set(f[0], f[1], f[2]);
    arch.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(arch);
    runtime.finishes.push({ course: course.id, pos: f, mesh: arch });
    // start pad (glowing) to begin the course in free roam
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.12, 28),
      new THREE.MeshStandardMaterial({ color: 0x2ec4b6, emissive: 0x2ec4b6, emissiveIntensity: 0.8, transparent: true, opacity: 0.85 }));
    pad.position.set(course.start[0], course.start[1] + 0.06, course.start[2]);
    scene.add(pad);
    runtime.pads.push({ course: course.id, pos: course.start, mesh: pad });
    for (const g of course.gold) goldSpots.push(g);
  }
  return runtime;
}

export function setMover(m, t) {
  const k = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / m.period);
  const cx = m.a[0] + (m.b[0] - m.a[0]) * k, cy = m.a[1] + (m.b[1] - m.a[1]) * k, cz = m.a[2] + (m.b[2] - m.a[2]) * k;
  const b = m.box;
  b.x0 = cx - b.w / 2; b.x1 = cx + b.w / 2; b.y1 = cy; b.y0 = cy - b.h; b.z0 = cz - b.d / 2; b.z1 = cz + b.d / 2;
  m.mesh.position.set(cx, cy - b.h / 2, cz);
}

export function updateMovers(movers, t, dt) {
  for (const m of movers) {
    const b = m.box, px = (b.x0 + b.x1) / 2, py = b.y1, pz = (b.z0 + b.z1) / 2;
    setMover(m, t);
    b.vx = ((b.x0 + b.x1) / 2 - px) / dt; b.vy = (b.y1 - py) / dt; b.vz = ((b.z0 + b.z1) / 2 - pz) / dt;
  }
}

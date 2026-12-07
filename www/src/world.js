// Seeded brick city: roads, sidewalks, parks, buildings with windows and studded roofs,
// fire-escape stairs, docks and the sea.
import * as THREE from "three";
import { Builder, rng } from "./builder.js";
import { box } from "./physics.js";
import { PALETTE, BUILDING_COLORS, CITY } from "./config.js";
import { brickTexture, roadTexture, baseplateTexture, waterTexture, woodTexture } from "./textures.js";

export const PITCH = CITY.blockSize + CITY.road;           // 32
export const HALF = (CITY.blocks * PITCH) / 2;             // 96
export const LAND = HALF + CITY.road / 2;                  // 100: edge of land
export const roadLine = k => -HALF + k * PITCH;            // road centre lines
export const blockRect = (bx, bz) => ({
  x0: roadLine(bx) + CITY.road / 2, x1: roadLine(bx + 1) - CITY.road / 2,
  z0: roadLine(bz) + CITY.road / 2, z1: roadLine(bz + 1) - CITY.road / 2,
});
export const SIDEWALK = 0.25;

// Blocks reserved for special areas: plaza (spawn) and the two in-city parkour courses.
const RESERVED = { "2,2": "plaza", "3,2": "course", "4,2": "course", "1,4": "course", "2,4": "course" };

export function createMaterials(quality) {
  const tex = {
    brick: brickTexture(quality.anisotropy), road: roadTexture(quality.anisotropy),
    plate: baseplateTexture(quality.anisotropy), water: waterTexture(quality.anisotropy), wood: woodTexture(quality.anisotropy),
  };
  tex.road.repeat.set(1, 1);
  const cache = {};
  const get = key => {
    if (cache[key]) return cache[key];
    const [kind, color] = key.split("_");
    const hex = PALETTE[color] ?? 0xffffff;
    let m;
    if (kind === "brick") m = new THREE.MeshStandardMaterial({ color: hex, map: tex.brick, roughness: 0.38 });
    else if (kind === "plate") m = new THREE.MeshStandardMaterial({ color: hex, map: tex.plate, roughness: 0.45 });
    else if (kind === "ground") m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.road, roughness: 0.9 });
    else if (kind === "wood") m = new THREE.MeshStandardMaterial({ color: 0xb98a5a, map: tex.wood, roughness: 0.8 });
    else if (kind === "glow") m = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.9, roughness: 0.4 });
    else m = new THREE.MeshStandardMaterial({ color: hex, roughness: kind === "shiny" ? 0.18 : 0.38, metalness: kind === "shiny" ? 0.4 : 0 });
    return (cache[key] = m);
  };
  return { get, cache, tex };
}

export function buildWorld(scene, physics, quality, mats) {
  const R = rng(CITY.seed);
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const B = new Builder(new Proxy({}, { get: (_, k) => mats.get(k) }));
  const solid = (x0, y0, z0, x1, y1, z1, extra) => physics.addStatic(box(x0, y0, z0, x1, y1, z1, extra));
  const goldSpots = [];
  const lamps = [];

  // --- ground (roads) and sea ---------------------------------------------
  B.box("ground_road", -LAND, -1, -LAND, LAND, 0, LAND, PITCH);
  solid(-LAND, -1, -LAND, LAND, 0, LAND);

  const waterGeo = new THREE.PlaneGeometry(1400, 1400);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2b8fd6, map: mats.tex.water, roughness: 0.12, metalness: 0.15 });
  mats.tex.water.repeat.set(140, 140);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = -0.6; water.receiveShadow = true;
  scene.add(water);

  // --- city blocks ------------------------------------------------------------
  for (let bx = 0; bx < CITY.blocks; bx++) for (let bz = 0; bz < CITY.blocks; bz++) {
    const r = blockRect(bx, bz);
    const role = RESERVED[`${bx},${bz}`] || (R() < 0.18 ? "park" : "city");
    const groundKey = role === "park" ? "plate_green" : role === "plaza" ? "plate_tan" : "plate_grey";
    B.box(groundKey, r.x0, 0, r.z0, r.x1, SIDEWALK, r.z1, 2);
    solid(r.x0, 0, r.z0, r.x1, SIDEWALK, r.z1);
    // street lamps on block corners
    for (const [x, z] of [[r.x0 + 0.6, r.z0 + 0.6], [r.x1 - 0.6, r.z1 - 0.6]]) lamps.push([x, z]);

    if (role === "park") park(r);
    else if (role === "plaza") plaza(r);
    else if (role === "city") cityBlock(r);
  }

  function tree(x, z, s = 1) {
    const y = SIDEWALK;
    B.box("plain_tan", x - 0.3, y, z - 0.3, x + 0.3, y + 1.8 * s, z + 0.3);
    solid(x - 0.3, y, z - 0.3, x + 0.3, y + 1.8 * s, z + 0.3);
    const c = 1.4 * s;
    B.box("brick_green", x - c, y + 1.8 * s, z - c, x + c, y + 2.9 * s, z + c);
    B.box("brick_lime", x - c * 0.65, y + 2.9 * s, z - c * 0.65, x + c * 0.65, y + 3.8 * s, z + c * 0.65);
    solid(x - c, y + 1.8 * s, z - c, x + c, y + 2.9 * s, z + c);
    solid(x - c * 0.65, y + 2.9 * s, z - c * 0.65, x + c * 0.65, y + 3.8 * s, z + c * 0.65);
    B.studGrid(x - c * 0.65, z - c * 0.65, x + c * 0.65, z + c * 0.65, y + 3.8 * s, PALETTE.lime);
    return [x, y + 3.8 * s + 0.6, z];
  }

  function park(r) {
    const n = 3 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const x = r.x0 + 3 + R() * (r.x1 - r.x0 - 6), z = r.z0 + 3 + R() * (r.z1 - r.z0 - 6);
      const top = tree(x, z, 0.9 + R() * 0.3);
      if (i === 0) goldSpots.push(top);
    }
    // low brick walls to vault over
    const wx = (r.x0 + r.x1) / 2;
    B.box("brick_red", wx - 4, SIDEWALK, r.z0 + 1, wx + 4, SIDEWALK + 1.2, r.z0 + 1.8);
    solid(wx - 4, SIDEWALK, r.z0 + 1, wx + 4, SIDEWALK + 1.2, r.z0 + 1.8);
    B.studGrid(wx - 4, r.z0 + 1, wx + 4, r.z0 + 1.8, SIDEWALK + 1.2, PALETTE.red);
  }

  function plaza(r) {
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    // fountain
    B.box("brick_white", cx - 3, SIDEWALK, cz - 3, cx + 3, SIDEWALK + 0.8, cz + 3);
    solid(cx - 3, SIDEWALK, cz - 3, cx + 3, SIDEWALK + 0.8, cz + 3);
    B.box("shiny_blue", cx - 2.6, SIDEWALK + 0.8, cz - 2.6, cx + 2.6, SIDEWALK + 0.85, cz + 2.6);
    B.box("brick_white", cx - 0.6, SIDEWALK + 0.8, cz - 0.6, cx + 0.6, SIDEWALK + 3, cz + 0.6);
    solid(cx - 0.6, SIDEWALK + 0.8, cz - 0.6, cx + 0.6, SIDEWALK + 3, cz + 0.6);
    B.box("brick_yellow", cx - 1.2, SIDEWALK + 3, cz - 1.2, cx + 1.2, SIDEWALK + 3.4, cz + 1.2);
    solid(cx - 1.2, SIDEWALK + 3, cz - 1.2, cx + 1.2, SIDEWALK + 3.4, cz + 1.2);
    B.studGrid(cx - 1.2, cz - 1.2, cx + 1.2, cz + 1.2, SIDEWALK + 3.4, PALETTE.yellow);
    goldSpots.push([cx, SIDEWALK + 4.2, cz]);
    for (const [x, z] of [[r.x0 + 3, r.z0 + 3], [r.x1 - 3, r.z0 + 3], [r.x0 + 3, r.z1 - 3], [r.x1 - 3, r.z1 - 3]]) tree(x, z, 0.8);
    // a few toy blocks to play on
    for (let i = 0; i < 4; i++) {
      const x = r.x0 + 6 + i * 3.5, h = 0.6 + i * 0.6, col = ["red", "blue", "yellow", "green"][i];
      B.box("brick_" + col, x - 1, SIDEWALK, r.z1 - 7, x + 1, SIDEWALK + h, r.z1 - 5);
      solid(x - 1, SIDEWALK, r.z1 - 7, x + 1, SIDEWALK + h, r.z1 - 5);
      B.studGrid(x - 1, r.z1 - 7, x + 1, r.z1 - 5, SIDEWALK + h, PALETTE[col]);
    }
  }

  function building(x0, z0, x1, z1, h, color, stairs) {
    const y0 = SIDEWALK;
    B.box("brick_" + color, x0, y0, z0, x1, y0 + h, z1);
    solid(x0, y0, z0, x1, y0 + h, z1);
    // roof cap in a contrasting colour, slightly overhanging (good for ledge grabs)
    const capCol = color === "white" ? "dark" : "white";
    const top = y0 + h + 0.4;
    B.box("brick_" + capCol, x0 - 0.2, y0 + h, z0 - 0.2, x1 + 0.2, top, z1 + 0.2);
    solid(x0 - 0.2, y0 + h, z0 - 0.2, x1 + 0.2, top, z1 + 0.2);
    B.studGrid(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, top, PALETTE[capCol]);
    // windows on all four facades, every floor (3.6 m)
    for (let fy = y0 + 1.4; fy < y0 + h - 1.6; fy += 3.6) {
      for (let x = x0 + 1.4; x < x1 - 1; x += 2.4) {
        B.windows.push([x, fy + 0.9, z0 - 0.03, 1.2, 1.6, 0.1], [x, fy + 0.9, z1 + 0.03, 1.2, 1.6, 0.1]);
      }
      for (let z = z0 + 1.4; z < z1 - 1; z += 2.4) {
        B.windows.push([x0 - 0.03, fy + 0.9, z, 0.1, 1.6, 1.2], [x1 + 0.03, fy + 0.9, z, 0.1, 1.6, 1.2]);
      }
    }
    // a door on the ground floor
    B.box("plain_dark", (x0 + x1) / 2 - 0.8, y0, z0 - 0.06, (x0 + x1) / 2 + 0.8, y0 + 2.4, z0);
    // rooftop props
    if (x1 - x0 > 6 && R() < 0.7) {
      const ax = x0 + 1.5 + R() * (x1 - x0 - 4), az = z0 + 1.5 + R() * (z1 - z0 - 4);
      B.box("plain_grey", ax, top, az, ax + 1.8, top + 1.2, az + 1.4);
      solid(ax, top, az, ax + 1.8, top + 1.2, az + 1.4);
    }
    if (stairs) fireEscape(x0, z0, x1, z1, top, color);
    return top;
  }

  // Zig-zag external stairs (platforms 1.2 m apart in height) up one side so roofs are reachable.
  function fireEscape(x0, z0, x1, z1, top, color) {
    const y0 = SIDEWALK, side = z0 - 0.2;           // on the front (-z) facade
    const len = x1 - x0;
    let y = y0 + 1.2, x = x0 + 0.5, dir = 1, i = 0;
    while (y < top - 0.05) {
      const px0 = x, px1 = x + 1.8;
      B.box("plain_yellow", px0, y - 0.25, side - 1.6, px1, y, side);
      solid(px0, y - 0.25, side - 1.6, px1, y, side);
      let nx = x + dir * 2.0;
      if (nx + 1.8 > x0 + len - 0.3 || nx < x0 + 0.3) { dir = -dir; nx = x + dir * 2.0; }
      x = nx;
      y += 1.2; i++;
      if (i > 40) break;
    }
    // last step to the roof cap height
    B.box("plain_yellow", x, top - 0.25, side - 1.6, x + 1.8, top, side);
    solid(x, top - 0.25, side - 1.6, x + 1.8, top, side);
    goldSpots.push([(x0 + x1) / 2, top + 0.8, (z0 + z1) / 2]);
  }

  function cityBlock(r) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    const layout = Math.floor(R() * 3);
    const lots = [];
    if (layout === 0) lots.push([r.x0 + 1, r.z0 + 1, r.x1 - 1, r.z1 - 1]);
    else if (layout === 1) {
      const m = r.x0 + w / 2;
      lots.push([r.x0 + 1, r.z0 + 1, m - 1.5, r.z1 - 1], [m + 1.5, r.z0 + 1, r.x1 - 1, r.z1 - 1]);
    } else {
      const mx = r.x0 + w / 2, mz = r.z0 + d / 2;
      lots.push([r.x0 + 1, r.z0 + 1, mx - 1.5, mz - 1.5], [mx + 1.5, r.z0 + 1, r.x1 - 1, mz - 1.5],
                [r.x0 + 1, mz + 1.5, mx - 1.5, r.z1 - 1], [mx + 1.5, mz + 1.5, r.x1 - 1, r.z1 - 1]);
    }
    lots.forEach((l, i) => {
      const floors = 1 + Math.floor(R() * (layout === 0 ? 7 : 5));
      const h = floors * 3.6;
      const stairs = h <= 15 && (i === 0 || R() < 0.35);
      building(l[0], l[1] + (stairs ? 2 : 0), l[2], l[3], h, pick(BUILDING_COLORS), stairs);
    });
  }

  // --- harbour: docks along the east edge (course 3 starts here) -------------
  B.box("wood_x", LAND, -0.15, -44, LAND + 12, SIDEWALK, 44, 2);
  solid(LAND, -0.15, -44, LAND + 12, SIDEWALK, 44);
  for (let z = -42; z <= 42; z += 6) for (const x of [LAND + 1, LAND + 11]) B.box("wood_x", x - 0.3, -3, z - 0.3, x + 0.3, -0.15, z + 0.3, 2);
  // shipping containers on the dock
  const contCols = ["red", "blue", "orange", "green"];
  for (let i = 0; i < 4; i++) {
    const z = 4 + i * 9, col = contCols[i];
    B.box("brick_" + col, LAND + 2, SIDEWALK, z, LAND + 8, SIDEWALK + 2.6, z + 2.4);
    solid(LAND + 2, SIDEWALK, z, LAND + 8, SIDEWALK + 2.6, z + 2.4);
  }
  goldSpots.push([LAND + 5, SIDEWALK + 3.4, 4 + 27 + 1.2]);

  // --- street lamps (decoration only) ---------------------------------------
  for (const [x, z] of lamps) {
    B.box("plain_dark", x - 0.1, SIDEWALK, z - 0.1, x + 0.1, SIDEWALK + 4.2, z + 0.1);
    B.box("glow_yellow", x - 0.35, SIDEWALK + 4.2, z - 0.35, x + 0.35, SIDEWALK + 4.6, z + 0.35);
  }

  return { builder: B, water, goldSpots, spawn: (() => { const r = blockRect(2, 2); return [(r.x0 + r.x1) / 2, SIDEWALK, r.z0 + 5]; })() };
}

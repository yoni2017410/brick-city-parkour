// Axis-aligned box physics: static world in a spatial grid, kinematic movers, dynamic crates.
// Boxes are {x0,y0,z0,x1,y1,z1}. Extra fields: kind ("solid" | "tramp" | "crate" | "mover"), ref.

const CELL = 8;

export class PhysicsWorld {
  constructor() {
    this.grid = new Map();
    this.statics = [];
    this.movers = [];   // kinematic boxes with .vx,.vy,.vz (set each step)
    this.crates = [];   // dynamic boxes with velocity
    this._stamp = 0;
  }

  _key(i, k) { return i * 73856093 ^ k * 19349663; }

  addStatic(b) {
    b.kind = b.kind || "solid";
    b._s = 0;
    this.statics.push(b);
    const i0 = Math.floor(b.x0 / CELL), i1 = Math.floor(b.x1 / CELL);
    const k0 = Math.floor(b.z0 / CELL), k1 = Math.floor(b.z1 / CELL);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const key = this._key(i, k);
      let cell = this.grid.get(key);
      if (!cell) this.grid.set(key, cell = []);
      cell.push(b);
    }
    return b;
  }

  addMover(b) { b.kind = "mover"; b.vx = b.vy = b.vz = 0; this.movers.push(b); return b; }

  addCrate(b) {
    b.kind = "crate"; b.vx = b.vy = b.vz = 0; b.grounded = false;
    b.home = [b.x0, b.y0, b.z0];
    this.crates.push(b); return b;
  }

  // All boxes whose xz-cells overlap the query box (statics), plus every mover and crate.
  query(x0, z0, x1, z1, out, skip) {
    out.length = 0;
    const stamp = ++this._stamp;
    const i0 = Math.floor(x0 / CELL), i1 = Math.floor(x1 / CELL);
    const k0 = Math.floor(z0 / CELL), k1 = Math.floor(z1 / CELL);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const cell = this.grid.get(this._key(i, k));
      if (!cell) continue;
      for (const b of cell) if (b._s !== stamp) { b._s = stamp; out.push(b); }
    }
    for (const m of this.movers) out.push(m);
    for (const c of this.crates) if (c !== skip) out.push(c);
    return out;
  }

  // Ray against all boxes near the segment; returns hit distance t in [0, maxT] or maxT.
  raycast(ox, oy, oz, dx, dy, dz, maxT) {
    const ex = ox + dx * maxT, ez = oz + dz * maxT;
    const list = this.query(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez), this._rayTmp || (this._rayTmp = []));
    let best = maxT;
    for (const b of list) {
      if (b.kind === "crate") continue;
      let tmin = 0, tmax = best, ok = true;
      for (const [o, d, lo, hi] of [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.y1], [oz, dz, b.z0, b.z1]]) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; }
        let t1 = (lo - o) / d, t2 = (hi - o) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) { ok = false; break; }
      }
      if (ok && tmin < best) best = tmin;
    }
    return best;
  }

  // Highest box top under (x, z) at or below y. Used for shadows of debris and crate resets.
  groundHeight(x, y, z) {
    const list = this.query(x, z, x, z, this._ghTmp || (this._ghTmp = []));
    let h = -100;
    for (const b of list) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= y + 0.01 && b.y1 > h) h = b.y1;
    return h;
  }

  // Move a box (body with x0..z1 relative to pos) along one axis, resolving overlaps.
  // body: {pos:[x,y,z], hw, h, hd}; returns the box hit (or null).
  static overlap(a, b) {
    return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0 && a.z0 < b.z1 && a.z1 > b.z0;
  }

  updateCrates(dt, gravity) {
    const tmp = [];
    for (const c of this.crates) {
      c.vy = Math.max(c.vy - gravity * dt, -40);
      const f = c.grounded ? Math.max(0, 1 - 8 * dt) : 1;
      c.vx *= f; c.vz *= f;
      c.grounded = false;
      for (let axis = 0; axis < 3; axis++) {
        const v = axis === 0 ? c.vx : axis === 1 ? c.vy : c.vz;
        if (v === 0) continue;
        const d = v * dt;
        shift(c, axis, d);
        this.query(c.x0 - 1, c.z0 - 1, c.x1 + 1, c.z1 + 1, tmp, c);
        for (const b of tmp) {
          if (!PhysicsWorld.overlap(c, b)) continue;
          if (axis === 0) { if (d > 0) shift(c, 0, b.x0 - c.x1); else shift(c, 0, b.x1 - c.x0); c.vx = 0; }
          if (axis === 2) { if (d > 0) shift(c, 2, b.z0 - c.z1); else shift(c, 2, b.z1 - c.z0); c.vz = 0; }
          if (axis === 1) {
            if (d > 0) shift(c, 1, b.y0 - c.y1);
            else { shift(c, 1, b.y1 - c.y0); c.grounded = true; if (b.kind === "mover") { shift(c, 0, b.vx * dt); shift(c, 2, b.vz * dt); } }
            c.vy = 0;
          }
        }
      }
      if (c.y0 < -20) { // fell into the sea: put it back
        const w = c.x1 - c.x0, h = c.y1 - c.y0, d = c.z1 - c.z0;
        c.x0 = c.home[0]; c.y0 = c.home[1] + 2; c.z0 = c.home[2]; c.x1 = c.x0 + w; c.y1 = c.y0 + h; c.z1 = c.z0 + d;
        c.vx = c.vy = c.vz = 0;
      }
    }
  }
}

export function shift(b, axis, d) {
  if (axis === 0) { b.x0 += d; b.x1 += d; }
  else if (axis === 1) { b.y0 += d; b.y1 += d; }
  else { b.z0 += d; b.z1 += d; }
}

export function box(x0, y0, z0, x1, y1, z1, extra) {
  return Object.assign({ x0, y0, z0, x1, y1, z1 }, extra || {});
}

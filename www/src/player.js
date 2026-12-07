// Player: blocky original character + parkour controller (run, jump, double jump, wall run,
// wall jump, slide, ledge mantle, step-up, trampolines, crates, moving platforms).
import * as THREE from "three";
import { PHYS } from "./config.js";
import { PhysicsWorld } from "./physics.js";

const HW = PHYS.playerW / 2;

function part(w, h, d, color, x, y, z, rough = 0.38) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: rough }));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

function buildCharacter() {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.9; root.add(body);   // pivot for flips / leans
  const skin = 0xf2c89b, shirt = 0x2f80ed, pants = 0x3a3f47, cap = 0xe3342f, shoe = 0xf4f1ea;
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.13 * s, -0.08, 0); body.add(hip);
    hip.add(part(0.22, 0.72, 0.26, pants, 0, -0.36, 0));
    hip.add(part(0.24, 0.14, 0.34, shoe, 0, -0.76, 0.04));
    legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(0.36 * s, 0.5, 0); body.add(sh);
    sh.add(part(0.16, 0.5, 0.18, shirt, 0, -0.22, 0));
    sh.add(part(0.15, 0.13, 0.15, skin, 0, -0.52, 0));
    arms.push(sh);
  }
  body.add(part(0.5, 0.16, 0.3, pants, 0, -0.02, 0));          // hips
  const torso = part(0.56, 0.52, 0.32, shirt, 0, 0.32, 0); body.add(torso);
  body.add(part(0.58, 0.08, 0.34, 0xf7c948, 0, 0.36, 0));       // yellow stripe
  const head = new THREE.Group(); head.position.y = 0.72; body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 14), new THREE.MeshStandardMaterial({ color: skin, roughness: 0.45 }));
  skull.scale.set(1, 0.95, 0.95); skull.castShadow = true; head.add(skull);
  for (const s of [-1, 1]) head.add(part(0.04, 0.07, 0.02, 0x1d1d1d, 0.07 * s, 0.02, 0.195));
  head.add(part(0.1, 0.025, 0.02, 0x7a2f2f, 0, -0.07, 0.19));
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.225, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: cap, roughness: 0.4 }));
  capTop.position.y = 0.02; capTop.castShadow = true; head.add(capTop);
  head.add(part(0.3, 0.03, 0.18, cap, 0, 0.03, 0.2));
  return { root, body, legs, arms, head };
}

export class Player {
  constructor(scene, physics) {
    this.physics = physics;
    this.model = buildCharacter();
    scene.add(this.model.root);
    // blob shadow for low quality (no shadow maps)
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; scene.add(this.blob);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.events = [];            // sound/fx events for main loop: {type, ...}
    this.tmp = [];
    this.reset([0, 1, 0], 0);
  }

  reset(p, yaw) {
    this.pos.set(p[0], p[1], p[2]); this.vel.set(0, 0, 0);
    this.yaw = yaw; this.H = PHYS.playerH;
    this.grounded = false; this.groundRef = null; this.coyote = 0; this.buffer = 0;
    this.canDouble = true; this.cutAvailable = false;
    this.wallRun = null; this.wallRunLeft = PHYS.wallRunTime; this.wallNormal = null;
    this.slide = 0; this.mantle = null; this.stun = 0; this.flip = 0;
    this.squash = 1; this.phase = 0; this.airTime = 0;
  }

  box(x = this.pos.x, y = this.pos.y, z = this.pos.z, H = this.H) {
    return { x0: x - HW, y0: y, z0: z - HW, x1: x + HW, y1: y + H, z1: z + HW };
  }

  candidates(margin = 2) {
    const p = this.pos;
    return this.physics.query(p.x - HW - margin, p.z - HW - margin, p.x + HW + margin, p.z + HW + margin, this.tmp);
  }

  free(b, ignore) {
    for (const o of this.candidates(3)) if (o !== ignore && PhysicsWorld.overlap(b, o)) return false;
    return true;
  }

  probeWall() {
    const p = this.pos;
    const list = this.candidates(1);
    for (const [dx, dz] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) {
      const b = this.box(p.x + dx, p.y + 0.2, p.z + dz, this.H - 0.4);
      for (const o of list) {
        if (o.kind === "crate" || o.kind === "tramp") continue;
        if (PhysicsWorld.overlap(b, o) && Math.min(o.y1, b.y1) - Math.max(o.y0, b.y0) > 0.9) return { x: -Math.sign(dx), z: -Math.sign(dz), box: o };
      }
    }
    return null;
  }

  // One fixed physics step. input: {mx, my, camYaw, jump (pressed edge), jumpHeld, slide (edge), sprint}
  step(dt, input) {
    const P = PHYS, v = this.vel, p = this.pos;
    if (input.jump) this.buffer = P.jumpBuffer;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = Math.max(0, this.coyote - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.flip = Math.max(0, this.flip - dt);

    // ledge mantle animation
    if (this.mantle) {
      const m = this.mantle; m.t += dt;
      const k = Math.min(1, m.t / P.mantleTime), e = k * k * (3 - 2 * k);
      p.set(m.from.x + (m.to.x - m.from.x) * e, m.from.y + (m.to.y - m.from.y) * Math.min(1, e * 1.6), m.from.z + (m.to.z - m.from.z) * e);
      if (k >= 1) { this.mantle = null; v.set(m.dir.x * 4, 0, m.dir.z * 4); this.grounded = true; this.coyote = P.coyoteTime; }
      return;
    }

    // wish direction relative to the camera
    const sy = Math.sin(input.camYaw), cy = Math.cos(input.camYaw);
    let wx = cy * input.mx - sy * input.my, wz = -sy * input.mx - cy * input.my;
    let mag = Math.hypot(wx, wz);
    if (mag > 1) { wx /= mag; wz /= mag; mag = 1; }
    if (this.stun > 0) { wx *= 0.2; wz *= 0.2; mag *= 0.2; }
    const speed = (input.sprint ? P.sprintSpeed : P.runSpeed) * mag;
    const hs = Math.hypot(v.x, v.z);

    // slide start / end
    if (input.slide && this.grounded && hs > 5 && this.slide <= 0) {
      this.slide = P.slideTime; this.H = P.playerHSlide;
      const k = Math.max(hs, P.slideBoost) / hs; v.x *= k; v.z *= k;
      this.events.push({ type: "slide" });
    }
    if (this.slide > 0) {
      this.slide -= dt;
      if (this.slide <= 0) {
        if (this.free(this.box(p.x, p.y, p.z, P.playerH))) this.H = P.playerH; else this.slide = 0.05; // stay low under a ceiling
      }
    }

    // horizontal movement
    if (this.slide > 0 && this.grounded) {
      const f = Math.max(0, 1 - P.slideFriction * dt * 0.25);
      v.x *= f; v.z *= f;
      v.x += wx * 4 * dt; v.z += wz * 4 * dt;
    } else if (this.grounded) {
      const tx = wx * speed, tz = wz * speed;
      const accel = mag > 0.05 ? P.groundAccel : P.groundDecel;
      approach(v, tx, tz, accel * dt);
    } else if (mag > 0.05) {
      const s = Math.max(speed, hs);
      approach(v, wx * s, wz * s, P.airAccel * dt);
    }

    // walls (for wall run and wall jump)
    this.wallNormal = this.grounded ? null : this.probeWall();

    // jumps
    if (this.buffer > 0) {
      if (this.grounded || this.coyote > 0) {
        if (this.slide > 0 && this.free(this.box(p.x, p.y, p.z, P.playerH))) { this.slide = 0; this.H = P.playerH; }
        if (this.H === P.playerH) {
          v.y = P.jumpVel; this.jumped("jump");
          if (this.groundRef && this.groundRef.kind === "mover") { v.x += this.groundRef.vx; v.z += this.groundRef.vz; }
        }
      } else if (this.wallNormal) {
        const n = this.wallNormal;
        v.x = v.x * (n.x ? 0 : 0.8) + n.x * P.wallJumpOut;
        v.z = v.z * (n.z ? 0 : 0.8) + n.z * P.wallJumpOut;
        v.y = P.wallJumpUp; this.wallRun = null; this.canDouble = true;
        this.jumped("walljump");
      } else if (this.canDouble) {
        v.y = P.doubleJumpVel; this.canDouble = false; this.flip = 0.45;
        this.jumped("double");
      }
    }
    if (!input.jumpHeld && this.cutAvailable && v.y > 0) { v.y *= P.jumpCut; this.cutAvailable = false; }
    if (v.y <= 0) this.cutAvailable = false;

    // wall run
    let gScale = 1;
    const n = this.wallNormal;
    if (n && !this.grounded && this.wallRunLeft > 0 && hs > P.wallRunMinSpeed && mag > 0.3) {
      const along = Math.abs((v.x * n.x + v.z * n.z) / hs);
      if (along < 0.75) {
        if (!this.wallRun) { this.wallRun = { n }; v.y = Math.max(v.y, 2.5); this.events.push({ type: "wallrun" }); }
        this.wallRun.n = n;
        gScale = P.wallRunGravity;
        this.wallRunLeft -= dt;
        // remove velocity into the wall and keep speed along it
        const into = v.x * n.x + v.z * n.z;
        if (into < 0) { v.x -= into * n.x; v.z -= into * n.z; }
        if (v.y < -1.5) v.y = -1.5;
      } else this.wallRun = null;
    } else this.wallRun = null;

    v.y = Math.max(v.y - P.gravity * gScale * dt, -P.maxFall);

    // carried by a moving platform
    if (this.grounded && this.groundRef && this.groundRef.kind === "mover") {
      p.x += this.groundRef.vx * dt; p.z += this.groundRef.vz * dt;
    }

    const wasGrounded = this.grounded, fallSpeed = v.y;
    this.depenetrate();
    this.moveAxis(0, v.x * dt, wasGrounded, wx, wz);
    this.moveAxis(2, v.z * dt, wasGrounded, wx, wz);
    if (this.mantle) return;
    this.grounded = false; this.groundRef = null;
    this.moveAxis(1, v.y * dt, wasGrounded, wx, wz);

    if (this.grounded) {
      this.coyote = P.coyoteTime; this.canDouble = true; this.wallRunLeft = P.wallRunTime; this.wallRun = null;
      if (!wasGrounded) {
        this.events.push({ type: "land", impact: -fallSpeed, x: p.x, y: p.y, z: p.z });
        this.squash = Math.max(0.72, 1 - Math.min(0.28, -fallSpeed / 60));
      }
      this.airTime = 0;
    } else this.airTime += dt;

    // facing
    const hs2 = Math.hypot(v.x, v.z);
    if (this.wallRun) this.targetYaw = Math.atan2(v.x, v.z);
    else if (hs2 > 0.6) this.targetYaw = Math.atan2(v.x, v.z);
    if (this.targetYaw !== undefined) {
      let d = this.targetYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 14);
    }
  }

  jumped(kind) {
    this.grounded = false; this.coyote = 0; this.buffer = 0; this.cutAvailable = kind === "jump";
    this.squash = 1.18; this.groundRef = null;
    this.events.push({ type: kind, x: this.pos.x, y: this.pos.y, z: this.pos.z });
  }

  depenetrate() {
    const p = this.pos;
    for (const o of this.candidates(1)) {
      const b = this.box();
      if (!PhysicsWorld.overlap(b, o)) continue;
      const px = Math.min(b.x1 - o.x0, o.x1 - b.x0), pz = Math.min(b.z1 - o.z0, o.z1 - b.z0), py = o.y1 - b.y0;
      if (py < 0.6 && py <= px && py <= pz) p.y += py;
      else if (px < pz) p.x += (b.x0 + b.x1) / 2 < (o.x0 + o.x1) / 2 ? -px : px;
      else p.z += (b.z0 + b.z1) / 2 < (o.z0 + o.z1) / 2 ? -pz : pz;
    }
  }

  moveAxis(axis, d, wasGrounded, wx, wz) {
    if (d === 0) return;
    const p = this.pos, P = PHYS;
    if (axis === 0) p.x += d; else if (axis === 1) p.y += d; else p.z += d;
    const list = this.candidates(1);
    for (const o of list) {
      const b = this.box();
      if (!PhysicsWorld.overlap(b, o)) continue;
      if (axis === 1) {
        if (d < 0) {
          p.y = o.y1;
          if (o.kind === "tramp") { this.vel.y = P.trampolineVel; this.jumped("tramp"); this.canDouble = true; continue; }
          this.vel.y = 0; this.grounded = true; this.groundRef = o;
        } else { p.y = o.y0 - this.H; this.vel.y = Math.min(0, this.vel.y); }
        continue;
      }
      // horizontal: push crates, step up small ledges, mantle onto ledges, otherwise block
      const rise = o.y1 - p.y;
      if (o.kind === "crate" && (wasGrounded || this.grounded) && rise > P.stepHeight) {
        if (axis === 0) o.vx = Math.sign(d) * 3.2; else o.vz = Math.sign(d) * 3.2;
      }
      if (wasGrounded && rise > 0 && rise <= P.stepHeight && this.free(this.box(p.x, o.y1 + 0.01, p.z))) { p.y = o.y1 + 0.01; continue; }
      const dirx = axis === 0 ? Math.sign(d) : 0, dirz = axis === 2 ? Math.sign(d) : 0;
      if (!wasGrounded && this.slide <= 0 && rise > 0 && rise <= P.mantleReach && this.vel.y < 6 &&
          (wx * dirx + wz * dirz) > 0.3) {
        const tx = p.x + dirx * 0.55, tz = p.z + dirz * 0.55;
        if (this.free(this.box(tx, o.y1 + 0.02, tz))) {
          const from = p.clone();
          if (axis === 0) from.x = dirx > 0 ? o.x0 - HW - 0.001 : o.x1 + HW + 0.001;
          else from.z = dirz > 0 ? o.z0 - HW - 0.001 : o.z1 + HW + 0.001;
          this.mantle = { t: 0, from, to: new THREE.Vector3(tx, o.y1 + 0.02, tz), dir: { x: dirx, z: dirz } };
          this.vel.set(0, 0, 0); this.wallRun = null;
          this.events.push({ type: "mantle" });
          p.copy(from);
          return;
        }
      }
      if (axis === 0) { p.x = d > 0 ? o.x0 - HW - 0.001 : o.x1 + HW + 0.001; this.vel.x = 0; }
      else { p.z = d > 0 ? o.z0 - HW - 0.001 : o.z1 + HW + 0.001; this.vel.z = 0; }
    }
  }

  knockback(dx, dz, power) {
    const l = Math.hypot(dx, dz) || 1;
    this.vel.set(dx / l * power, 7, dz / l * power);
    this.grounded = false; this.stun = 0.6; this.slide = 0; this.H = PHYS.playerH; this.mantle = null;
  }

  // Visual animation, once per rendered frame.
  animate(dt, time, quality) {
    const m = this.model, v = this.vel;
    m.root.position.copy(this.pos);
    m.root.rotation.y = this.yaw;
    const hs = Math.hypot(v.x, v.z);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);
    m.body.scale.set(1 / Math.sqrt(this.squash), this.squash, 1 / Math.sqrt(this.squash));
    let legA = 0, armA = 0, lean = 0, roll = 0, bodyY = 0.9, flipX = 0;
    if (this.mantle) { armA = -2.6; legA = 0.6; lean = 0.3; }
    else if (this.slide > 0) { legA = -1.3; armA = -0.6; lean = -1.0; bodyY = 0.45; }
    else if (this.wallRun) {
      this.phase += dt * 14; legA = Math.sin(this.phase) * 0.9; armA = -Math.sin(this.phase) * 0.7;
      const n = this.wallRun.n, side = Math.sign(n.x * Math.cos(this.yaw) - n.z * Math.sin(this.yaw));
      roll = -side * 0.35;
    } else if (!this.grounded) {
      legA = v.y > 0 ? -0.6 : 0.3; armA = -1.9 + Math.sin(time * 9) * 0.15; lean = 0.15;
    } else if (hs > 0.3) {
      this.phase += dt * (4 + hs * 1.15);
      const a = Math.min(1.1, 0.35 + hs * 0.08);
      legA = Math.sin(this.phase) * a; armA = -Math.sin(this.phase) * a * 0.9;
      lean = Math.min(0.3, hs * 0.025); bodyY = 0.9 + Math.abs(Math.sin(this.phase)) * 0.06;
    } else {
      armA = Math.sin(time * 2) * 0.05; bodyY = 0.9 + Math.sin(time * 2) * 0.01;
    }
    if (this.flip > 0) flipX = (1 - this.flip / 0.45) * Math.PI * 2;
    if (this.stun > 0) roll += Math.sin(time * 30) * 0.2;
    m.legs[0].rotation.x = legA; m.legs[1].rotation.x = -legA;
    if (!this.grounded && !this.wallRun && !this.mantle) { m.legs[0].rotation.x = legA; m.legs[1].rotation.x = legA * 0.4 + 0.3; }
    m.arms[0].rotation.x = armA; m.arms[1].rotation.x = this.grounded || this.wallRun ? -armA : armA;
    m.arms[0].rotation.z = !this.grounded ? -0.35 : 0; m.arms[1].rotation.z = !this.grounded ? 0.35 : 0;
    m.body.position.y = bodyY;
    m.body.rotation.set(lean + flipX, 0, roll);
    // blob shadow
    const gh = this.physics.groundHeight(this.pos.x, this.pos.y + 0.1, this.pos.z);
    this.blob.visible = !quality.shadows && gh > -50;
    this.blob.position.set(this.pos.x, gh + 0.03, this.pos.z);
  }
}

function approach(v, tx, tz, maxStep) {
  const dx = tx - v.x, dz = tz - v.z, l = Math.hypot(dx, dz);
  if (l <= maxStep) { v.x = tx; v.z = tz; } else { v.x += dx / l * maxStep; v.z += dz / l * maxStep; }
}

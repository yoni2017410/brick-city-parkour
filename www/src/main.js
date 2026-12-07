// Brick City Parkour - boot, game states, main loop.
import * as THREE from "three";
import { RoomEnvironment } from "../vendor/jsm/RoomEnvironment.js";
import { Sky } from "../vendor/jsm/Sky.js";
import { PHYS, QUALITY } from "./config.js";
import { PhysicsWorld } from "./physics.js";
import { buildWorld, createMaterials, LAND } from "./world.js";
import { COURSES, buildCourses, updateMovers } from "./courses.js";
import { Player } from "./player.js";
import { FollowCamera } from "./camera.js";
import { Particles } from "./fx.js";
import { Audio } from "./audio.js";
import { Input } from "./input.js";
import { Traffic } from "./traffic.js";
import { load, save as writeSave } from "./save.js";
import { ui, fmt, medalFor } from "./ui.js";

const frame = () => new Promise(r => requestAnimationFrame(() => r()));
let G; // the game (exposed for tests as window.__game)

addEventListener("error", e => ui.error(String(e.message || e)));
addEventListener("unhandledrejection", e => ui.error(String(e.reason && e.reason.message || e.reason)));

async function boot() {
  const save = load();
  const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  const qName = save.settings.quality === "auto" ? (isTouch ? "medium" : "high") : save.settings.quality;
  const q = { ...QUALITY[qName] };
  if (save.settings.quality === "auto" && isTouch) q.pixelRatio = 1.1;

  // --- renderer ---------------------------------------------------------------
  const canvas = document.getElementById("game");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: qName !== "low", powerPreference: "high-performance" });
  } catch (e) {
    ui.error("המכשיר לא תומך ב-WebGL, שצריך בשביל גרפיקה תלת־ממדית.");
    return;
  }
  let pixelRatio = Math.min(devicePixelRatio, q.pixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xbfdcf2, 70, q.fogFar);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2500);

  ui.loading(0.1, "מדליק את השמש...");
  await frame();
  // sky, sun, environment reflections
  const sunDir = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();
  const sky = new Sky(); sky.scale.setScalar(2000);
  sky.material.uniforms.turbidity.value = 3.5; sky.material.uniforms.rayleigh.value = 1.3;
  sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.8;
  sky.material.uniforms.sunPosition.value.copy(sunDir);
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xd8ecff, 0x9a8a6a, 0.9));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.castShadow = q.shadows;
  if (q.shadows) {
    sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    const s = sun.shadow.camera; s.left = s.bottom = -45; s.right = s.top = 45; s.near = 1; s.far = 260;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  }
  scene.add(sun, sun.target);

  ui.loading(0.3, "בונה את העיר לבנה אחרי לבנה...");
  await frame();
  const physics = new PhysicsWorld();
  const mats = createMaterials(q);
  const world = buildWorld(scene, physics, q, mats);
  const course = buildCourses(world.builder, physics, scene, world.goldSpots);
  ui.loading(0.6, "מחבר בליטות...");
  await frame();
  world.builder.build(scene, q);

  // gold bricks (collectibles)
  const goldSpots = [];
  for (const s of world.goldSpots) if (!goldSpots.some(g => Math.hypot(g[0] - s[0], g[2] - s[2]) < 3)) goldSpots.push(s);
  goldSpots.splice(30);
  const goldGeo = new THREE.BoxGeometry(0.9, 0.45, 0.45);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: 0.85, roughness: 0.22, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  const studG = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10);
  const gold = goldSpots.map((p, id) => {
    const m = new THREE.Mesh(goldGeo, goldMat); m.castShadow = true;
    for (const sx of [-0.22, 0.22]) { const s = new THREE.Mesh(studG, goldMat); s.position.set(sx, 0.27, 0); m.add(s); }
    m.position.set(p[0], p[1], p[2]); scene.add(m);
    return { id, mesh: m, pos: p, taken: save.gold.includes(id) };
  });
  gold.forEach(g => (g.mesh.visible = !g.taken));

  ui.loading(0.8, "מתניע מכוניות...");
  await frame();
  const traffic = new Traffic(scene);
  const player = new Player(scene, physics);
  const follow = new FollowCamera(camera, physics);
  const fx = new Particles(scene, physics);
  const audio = new Audio();
  audio.setVolumes(save.settings.sfx, save.settings.music);
  const input = new Input(canvas, ui);
  input.sensitivity = save.settings.sensitivity;

  // warm up shaders so the first frames don't hitch
  renderer.compile(scene, camera);
  ui.loading(1, "מוכן!");
  await frame();

  G = {
    THREE, scene, camera, renderer, physics, player, follow, fx, audio, input, traffic, course_rt: course, gold, save, q, qName,
    mode: "menu", phase: "menu", courseId: null, cpIndex: 0, time: 0, simTime: 0, countdown: 0,
    lastCp: null, lastSafe: null, safeTimer: 0, menuAngle: 0, isTouch,
  };
  window.__game = G;

  // --- game flow -----------------------------------------------------------------
  const persist = () => writeSave(save);

  function setRings(courseId) {
    for (const r of course.rings) {
      r.mesh.visible = r.course === courseId;
      r.mesh.material.emissive.setHex(0xf7c948); r.mesh.material.opacity = 0.9; r.mesh.scale.setScalar(1);
    }
  }

  function enterPlay() {
    ui.hideScreens(); ui.hud(true, isTouch); input.enabled = true;
    ui.respawnButton(G.mode === "course");
    audio.unlock(); audio.startMusic();
  }

  function startFree(at) {
    G.mode = "free"; G.phase = "play"; G.courseId = null; setRings(null);
    const p = at || world.spawn;
    player.reset(p, 0);
    follow.yaw = Math.PI; follow.pitch = 0.3; follow.snap(player.pos);
    ui.countdown(null);
    G.lastSafe = [...p];
    ui.timer(0, false); ui.checkpoints(""); ui.prompt(null);
    enterPlay();
  }

  function startCourse(id) {
    const c = COURSES.find(c => c.id === id);
    G.mode = "course"; G.courseId = id; G.course = c; G.cpIndex = 0; G.time = 0;
    setRings(id);
    player.reset(c.start, c.yaw);
    follow.yaw = c.yaw + Math.PI; follow.pitch = 0.28; follow.snap(player.pos);
    G.lastCp = { pos: c.start, yaw: c.yaw };
    ui.timer(0, true); ui.checkpoints(`נקודות: 0/${c.checkpoints.length}`); ui.prompt(null);
    enterPlay();
    G.phase = "countdown"; G.countdown = 3.0; G.lastCount = 4;
  }

  function respawn(splash) {
    if (splash) { fx.splash(player.pos.x, -0.5, player.pos.z); audio.play("splash"); }
    if (G.mode === "course") {
      player.reset(G.lastCp.pos, G.lastCp.yaw);
      follow.yaw = G.lastCp.yaw + Math.PI;
    } else player.reset(G.lastSafe, player.yaw);
    follow.snap(player.pos);
    ui.toast(splash ? "שפלאש! חוזרים לנקודה" : "חוזרים לנקודה", 1200);
  }

  function finishCourse() {
    const c = G.course, t = G.time;
    G.phase = "finish"; input.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const prev = save.best[c.id];
    const isRecord = !prev || t < prev;
    if (isRecord) save.best[c.id] = Math.round(t * 100) / 100;
    const idx = COURSES.indexOf(c);
    save.unlocked = Math.max(save.unlocked, Math.min(COURSES.length, idx + 2));
    persist();
    audio.play("finish");
    for (let i = 0; i < 4; i++) fx.sparkle(player.pos.x, player.pos.y + 2, player.pos.z, [0xf7c948, 0xe3342f, 0x2f80ed, 0x3bb273][i], 20);
    ui.hud(false, false);
    ui.finish(c, t, save.best[c.id], isRecord, idx + 1 < COURSES.length);
  }

  function toMenu() {
    G.mode = "menu"; G.phase = "menu"; input.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    ui.hud(false, false); ui.countdown(null); setRings(null);
    player.reset(world.spawn, 0);
    ui.menuStats(save, gold.length);
    ui.back = []; ui.show("menu", false);
  }

  function pause() {
    if (G.phase !== "play" && G.phase !== "countdown") return;
    G.prevPhase = G.phase; G.phase = "paused"; input.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    ui.hud(false, false); ui.pauseMenu(G.mode === "course");
  }

  ui.init((act) => {
    audio.unlock(); audio.play("click");
    switch (act) {
      case "free": startFree(); break;
      case "courses": ui.courseList(save, id => startCourse(id)); ui.show("courses"); break;
      case "settings": ui.settings(save.settings); ui.show("settings"); break;
      case "help": ui.show("help"); break;
      case "back": {
        const prev = ui.goBack();
        if (prev === "pause") ui.pauseMenu(G.mode === "course");
        if (!prev && G.phase === "menu") ui.show("menu", false);
        break;
      }
      case "pause": pause(); break;
      case "resume": G.phase = G.prevPhase || "play"; enterPlay(); break;
      case "restart": if (G.courseId) startCourse(G.courseId); break;
      case "respawn": if (G.phase === "paused") { G.phase = "play"; enterPlay(); } respawn(false); break;
      case "menu": toMenu(); break;
      case "next": { const i = COURSES.findIndex(c => c.id === G.courseId); startCourse(COURSES[i + 1].id); break; }
      case "prompt": if (G.padCourse) startCourse(G.padCourse); break;
    }
  });
  ui.bindSettings((s, changed) => {
    const qChanged = s.quality !== save.settings.quality;
    save.settings = s; persist();
    audio.setVolumes(s.sfx, s.music); input.sensitivity = s.sensitivity;
    if (qChanged && changed === "setQuality") location.reload();
  });
  addEventListener("pointerdown", () => audio.unlock(), { once: true });
  addEventListener("keydown", e => { audio.unlock(); if (e.code === "KeyE" && G.padCourse && G.phase === "play") startCourse(G.padCourse); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { pause(); audio.stopMusic(); }
  });
  addEventListener("resize", () => {
    renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  });

  // --- simulation ------------------------------------------------------------------
  function simStep(dt, inp) {
    G.simTime += dt;
    updateMovers(course.movers, G.simTime, dt);
    physics.updateCrates(dt, PHYS.gravity);
    if (G.phase === "play") player.step(dt, inp);
    else player.step(dt, { mx: 0, my: 0, camYaw: follow.yaw, jump: false, jumpHeld: false, slide: false, sprint: false });
  }

  function gameplayChecks() {
    const p = player.pos;
    // water / falls
    const outside = Math.abs(p.x) > LAND || Math.abs(p.z) > LAND;
    if (p.y < -0.6 && outside) return respawn(true);
    if (p.y < -3) return respawn(false);
    if (G.mode === "course" && G.lastCp && G.lastCp.pos[1] > 2 && p.y < G.lastCp.pos[1] - 4.5 && player.grounded) return respawn(false);
    // remember safe ground in free roam
    if (player.grounded && player.groundRef && player.groundRef.kind === "solid" && !outside) {
      G.safeTimer += 1 / 60;
      if (G.safeTimer > 0.4) { G.lastSafe = [p.x, p.y, p.z]; G.safeTimer = 0; }
    }
    // cars
    const car = traffic.hit(p);
    if (car) {
      player.knockback(p.x - car.pos.x, p.z - car.pos.z, 13);
      follow.shake(0.6); audio.play("hit");
      fx.bricks(p.x, p.y, p.z, [car.mesh.children[0].material.color.getHex(), 0xf4f1ea, 0x3a3f47]);
      ui.toast("אאוץ'! זהירות ממכוניות");
    }
    // gold
    for (const g of gold) {
      if (g.taken) continue;
      if (Math.hypot(p.x - g.pos[0], p.y + 0.9 - g.pos[1], p.z - g.pos[2]) < 1.6) {
        g.taken = true; g.mesh.visible = false; save.gold.push(g.id); persist();
        fx.sparkle(g.pos[0], g.pos[1], g.pos[2]); audio.play("coin");
        ui.toast(save.gold.length === gold.length ? "אספת את כל לבני הזהב! 🏆" : `לבנת זהב! ${save.gold.length}/${gold.length}`);
      }
    }
    // course checkpoints / finish
    if (G.mode === "course" && G.phase === "play") {
      const c = G.course, rings = course.rings.filter(r => r.course === c.id);
      if (G.cpIndex < rings.length) {
        const r = rings[G.cpIndex];
        if (Math.hypot(p.x - r.pos[0], p.y + 0.9 - r.pos[1], p.z - r.pos[2]) < 2.4) {
          G.cpIndex++; audio.play("checkpoint"); fx.sparkle(r.pos[0], r.pos[1], r.pos[2], 0x3bb273, 24);
          r.mesh.material.emissive.setHex(0x3bb273); r.mesh.material.opacity = 0.35;
          const next = G.cpIndex < rings.length ? rings[G.cpIndex].pos : c.finish;
          G.lastCp = { pos: c.checkpoints[G.cpIndex - 1], yaw: Math.atan2(next[0] - r.pos[0], next[2] - r.pos[2]) };
          ui.checkpoints(`נקודות: ${G.cpIndex}/${rings.length}`);
          ui.toast(`נקודת ביקורת ${G.cpIndex}/${rings.length}  ·  ${fmt(G.time)}`, 1200);
        }
      } else {
        const f = c.finish;
        if (Math.hypot(p.x - f[0], p.z - f[2]) < 2.4 && Math.abs(p.y - f[1]) < 2.5) finishCourse();
      }
    }
    // start pads in free roam
    G.padCourse = null;
    if (G.mode === "free") {
      for (const pad of course.pads) {
        if (Math.hypot(p.x - pad.pos[0], p.z - pad.pos[2]) < 1.8 && Math.abs(p.y - pad.pos[1]) < 1.2) {
          const i = COURSES.findIndex(c => c.id === pad.course), c = COURSES[i];
          const open = i < save.unlocked;
          G.padCourse = open ? c.id : null;
          ui.prompt(open ? `התחלת מסלול: ${c.name}${isTouch ? "" : " (E)"}` : `🔒 ${c.name} - נעול`, open);
        }
      }
      if (!course.pads.some(pad => Math.hypot(p.x - pad.pos[0], p.z - pad.pos[2]) < 1.8)) ui.prompt(null);
    }
  }

  function handleEvents() {
    for (const e of player.events) {
      switch (e.type) {
        case "jump": audio.play("jump"); fx.dust(e.x, e.y, e.z, 6); break;
        case "double": audio.play("double"); fx.dust(e.x, e.y + 0.3, e.z, 8, 0xffffff, 2); break;
        case "walljump": audio.play("walljump"); fx.dust(e.x, e.y + 0.8, e.z, 8, 0xffffff, 2); break;
        case "tramp": audio.play("tramp"); fx.sparkle(e.x, e.y + 0.3, e.z, 0xe3342f, 12); follow.shake(0.15, 0.2); break;
        case "land":
          if (e.impact > 4) { audio.play("land", e.impact); fx.dust(e.x, e.y, e.z, Math.min(18, Math.floor(e.impact))); }
          if (e.impact > 17) follow.shake(0.25, 0.25);
          break;
        case "slide": audio.play("slide"); break;
        case "wallrun": audio.play("wallrun"); break;
        case "mantle": audio.play("mantle"); break;
      }
    }
    player.events.length = 0;
  }

  // --- main loop --------------------------------------------------------------------
  let last = performance.now(), acc = 0, fpsAcc = 0, fpsN = 0, slowT = 0, fastT = 0, time = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;
    tick(dt, time);
    // dynamic resolution to keep phones smooth
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 0.5) {
      const ms = (fpsAcc / fpsN) * 1000;
      if (save.settings.showFps) ui.fps(`${Math.round(1000 / ms)} FPS · ${pixelRatio.toFixed(2)}x`); else ui.fps("");
      if (ms > 24) { slowT += fpsAcc; fastT = 0; } else if (ms < 15) { fastT += fpsAcc; slowT = 0; } else { slowT = fastT = 0; }
      const maxPR = Math.min(devicePixelRatio, q.pixelRatio);
      if (slowT > 2 && pixelRatio > 0.6) { pixelRatio = Math.max(0.6, pixelRatio - 0.15); renderer.setPixelRatio(pixelRatio); slowT = 0; }
      if (fastT > 4 && pixelRatio < maxPR) { pixelRatio = Math.min(maxPR, pixelRatio + 0.1); renderer.setPixelRatio(pixelRatio); fastT = 0; }
      fpsAcc = 0; fpsN = 0;
    }
  }

  function tick(dt, time) {
    const inp = input.read(follow.yaw);
    if (inp.pause && G.phase === "play") pause();
    if (input.enabled) follow.rotate(inp.lookX, inp.lookY, save.settings.invertY);

    if (G.phase === "countdown") {
      G.countdown -= dt;
      const n = Math.ceil(G.countdown);
      if (n !== G.lastCount) { G.lastCount = n; ui.countdown(n > 0 ? String(n) : "צא!"); audio.play("count", n <= 0 ? 1 : 0); }
      if (G.countdown <= 0) { G.phase = "play"; setTimeout(() => ui.countdown(null), 500); }
    }
    if (G.phase !== "paused") {
      acc += dt;
      let first = true;
      while (acc >= PHYS.fixedDt) {
        simStep(PHYS.fixedDt, first ? inp : { ...inp, jump: false, slide: false });
        first = false; acc -= PHYS.fixedDt;
      }
      traffic.update(dt);
      if (G.phase === "play") {
        if (G.mode === "course") { G.time += dt; ui.timer(G.time, true); }
        gameplayChecks();
      }
      handleEvents();
    }

    // visuals
    for (const c of physics.crates) c.mesh.position.set((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2);
    for (const g of gold) if (!g.taken) { g.mesh.rotation.y = time * 2; g.mesh.position.y = g.pos[1] + Math.sin(time * 3 + g.id) * 0.12; }
    for (const r of course.rings) if (r.mesh.visible) r.mesh.scale.setScalar(1 + Math.sin(time * 4) * 0.04);
    for (const pad of course.pads) pad.mesh.material.emissiveIntensity = 0.6 + Math.sin(time * 3) * 0.3;
    mats.tex.water.offset.set(time * 0.01, time * 0.006);
    player.animate(dt, time, q);
    fx.update(dt);
    ui.gold(save.gold.length, gold.length);

    if (G.phase === "menu") {
      G.menuAngle += dt * 0.05;
      const r = 70, a = G.menuAngle;
      camera.position.set(-16 + Math.sin(a) * r, 38, -16 + Math.cos(a) * r);
      camera.lookAt(0, 6, 0);
      camera.fov = 55; camera.updateProjectionMatrix();
    } else {
      follow.update(dt, player.pos, Math.hypot(player.vel.x, player.vel.z));
    }
    // shadow camera follows the action
    const focus = G.phase === "menu" ? new THREE.Vector3(-16, 0, -16) : player.pos;
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(sunDir, 120);
    renderer.render(scene, camera);
  }

  // --- debug / test hooks ------------------------------------------------------------
  Object.assign(G, {
    startCourse, startFree, toMenu, respawn, pause,
    // run n fixed physics steps with a scripted input (used by automated tests)
    simulate(n, inp) {
      for (let i = 0; i < n; i++) {
        simStep(PHYS.fixedDt, Object.assign({ mx: 0, my: 0, camYaw: follow.yaw, jump: false, jumpHeld: false, slide: false, sprint: false }, typeof inp === "function" ? inp(i) : inp));
        if (G.phase === "play") gameplayChecks();
        handleEvents();
      }
      return { x: player.pos.x, y: player.pos.y, z: player.pos.z, grounded: player.grounded };
    },
    stats() { return Object.assign({ colliders: physics.statics.length, gold: gold.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }, world.builder.stats); },
  });

  toMenu();
  requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });
}

boot().catch(e => { console.error(e); ui.error(String(e && e.message || e)); });

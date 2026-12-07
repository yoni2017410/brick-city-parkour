# PROJECT.md - file map

| File | What it does |
|---|---|
| `www/index.html` | Page, all menus/HUD markup, import map that points `three` at the vendored copy |
| `www/css/style.css` | Toy-brick UI style, HUD, touch controls |
| `www/src/main.js` | Boot (renderer, sky, lights, world), game states (menu / free roam / course / pause / finish), fixed-step loop, dynamic resolution, test hooks (`window.__game`) |
| `www/src/config.js` | All tunable numbers: movement physics, palette, quality presets, city size |
| `www/src/physics.js` | Box (AABB) physics world: spatial grid, raycast, ground height, moving platforms, pushable crates |
| `www/src/player.js` | Character model + parkour controller (run, jump, double jump, wall run, wall jump, slide, ledge mantle, step-up, trampolines) and procedural animation |
| `www/src/camera.js` | Third-person camera: orbit, smoothing, wall avoidance, speed FOV, shake |
| `www/src/world.js` | Seeded city generator: roads, sidewalks, parks, plaza, buildings with windows and studded roofs, fire-escape stairs, docks, sea, lamps |
| `www/src/builder.js` | Merges static geometry per material and per 64 m chunk; instanced studs and windows; seeded RNG |
| `www/src/courses.js` | The 3 parkour courses (data) + building their platforms, movers, trampolines, crates, rings, finish arches, start pads |
| `www/src/traffic.js` | Brick cars on road loops, collision with the player |
| `www/src/fx.js` | Particle pool: dust, sparkles, splashes, bouncing brick debris |
| `www/src/audio.js` | WebAudio sound effects and generated music loop |
| `www/src/input.js` | Keyboard, mouse pointer-lock, touch joystick/camera drag/buttons |
| `www/src/ui.js` | Menu/HUD helpers, course cards, medals, time formatting |
| `www/src/save.js` | Versioned localStorage save with safe fallback |
| `www/src/textures.js` | Procedural canvas textures (bricks, road, baseplate, water, wood) |
| `www/vendor/` | three.js r170 + RoomEnvironment, Sky, BufferGeometryUtils (MIT) |
| `capacitor.config.json`, `package.json` | Capacitor (Android wrapper) setup |
| `android-overrides/` | Full-screen MainActivity, app icons, splash, fixed signing key (copied in by CI) |
| `.github/workflows/build.yml` | CI: builds the APK and publishes a Release; runs browser tests and uploads screenshots |
| `tests/smoke_test.py` | Headless test: boot, menus, movement physics, wall run, course flow, save/reload, water respawn, touch layout, console errors |
| `tests/route_test.py` | Bot that plays through all 3 courses with the real physics to prove they can be finished |
| `GDD.md` | Game design document |

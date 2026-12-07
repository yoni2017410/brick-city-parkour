"""Bot playthrough: proves every course can be finished with the real player physics.
A scripted bot runs, jumps, double-jumps, slides and rides moving platforms through each course.
Usage: python3 tests/route_test.py <url> <outdir>"""
import sys, os, json
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8123/index.html"
OUT = sys.argv[2] if len(sys.argv) > 2 else "test-output"
CHROME = os.environ.get("CHROME_PATH")
os.makedirs(OUT, exist_ok=True)

BOT = r"""
(cfg) => {
  const g = __game, P = g.player, R = Math.PI / 180;
  g.save.unlocked = 3;
  g.startCourse(cfg.id); g.phase = "play"; g.countdown = 0;
  const log = []; let steps = 0;
  const mover = i => { const b = g.course_rt.movers[i].box; return { x: (b.x0 + b.x1) / 2, y: b.y1, z: (b.z0 + b.z1) / 2 }; };
  for (const [wi, w] of cfg.route.entries()) {
    let jumpAt = -1, doubled = false, slid = false, ok = false, stable = 0, waited = !w.wait;
    for (let s = 0; s < 120 * 14; s++, steps++) {
      if (!waited) {
        const m = mover(w.wait[0]); const v = w.wait[1] === "x" ? m.x : m.z;
        if (w.wait[2] === "<" ? v < w.wait[3] : v > w.wait[3]) waited = true;
        else { g.simulate(1, {}); continue; }
      }
      const t = w.mover !== undefined ? mover(w.mover) : { x: w.p[0], y: w.p[1], z: w.p[2] };
      const dx = t.x - P.pos.x, dz = t.z - P.pos.z, d = Math.hypot(dx, dz);
      const inp = { camYaw: Math.atan2(-dx, -dz), my: d > 0.35 ? 1 : 0, sprint: !!w.sprint, jumpHeld: jumpAt >= 0 && s - jumpAt < 40 };
      if (w.j && jumpAt < 0 && P.grounded && d < w.j) { inp.jump = true; inp.jumpHeld = true; jumpAt = s; }
      if (w.double && jumpAt >= 0 && !doubled && s - jumpAt > 42) { inp.jump = true; inp.jumpHeld = true; doubled = true; }
      if (w.slide && !slid && d < w.slide && P.grounded) { inp.slide = true; slid = true; }
      g.simulate(1, inp);
      if (w.tramp) { if (P.vel.y > 12) { ok = true; break; } continue; }
      if (d < (w.r || 1.0) && Math.abs(P.pos.y - t.y) < 0.35 && P.grounded) { if (++stable > 3) { ok = true; break; } } else stable = 0;
      if (g.phase === "finish") { ok = true; break; }
    }
    log.push({ wp: wi, ok, pos: [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2)], cp: g.cpIndex });
    if (!ok) break;
  }
  return { finished: g.phase === "finish", seconds: +(steps / 120).toFixed(1), log };
}
"""

COURSES = {
  "rooftops": [
    {"p": [11.5, 1.45, -16], "j": 3.0},
    {"p": [16, 2.65, -16], "j": 3.0},
    {"p": [20.5, 3.85, -16], "j": 3.0},
    {"p": [29, 3.85, -16]},
    {"p": [32.5, 3.85, -16], "j": 2.6},
    {"p": [38.5, 0.65, -16], "tramp": True},
    {"p": [44, 5.25, -16], "r": 1.5},
    {"p": [49.5, 5.25, -16], "sprint": True, "slide": 4.2, "r": 1.2},
    {"p": [55, 6.45, -16], "j": 5.8, "sprint": True},
    {"p": [55.5, 6.45, -16]},
  ],
  "construction": [
    {"p": [-50.5, 2.85, 48], "j": 4.6},
    {"p": [-47, 4.05, 45.5], "j": 2.4},
    {"p": [-47, 5.25, 50.5], "j": 3.6},
    {"p": [-42, 6.45, 51], "j": 3.6},
    {"wait": [0, "x", "<", -37.6], "mover": 0, "j": 2.6, "r": 0.8},
    {"wait": [0, "x", ">", -31.2], "p": [-25, 6.45, 51], "j": 4.2},
    {"p": [-12, 6.45, 50], "j": 11.6, "double": True, "sprint": True, "r": 1.6},
    {"p": [-5.5, 6.45, 50], "sprint": True, "slide": 5.0},
  ],
  "harbor": [
    {"p": [109.75, 2.85, -29.5], "j": 3.6},
    {"p": [121.5, 2.85, -29.5]},
    {"p": [123, 2.85, -27.8], "r": 0.8},
    {"wait": [1, "z", "<", -22.6], "mover": 1, "j": 3.0, "r": 0.9},
    {"wait": [1, "z", ">", -13.4], "p": [123, 2.85, -7], "j": 4.2},
    {"p": [123, 4.05, 6], "j": 11.2, "double": True, "sprint": True, "r": 1.6},
    {"p": [123, 1.85, 12], "tramp": True},
    {"p": [123, 6.45, 19], "r": 2.5},
    {"p": [104.5, 6.45, 19]},
    {"p": [102, 6.45, 19]},
  ],
}

results, ok_all = [], True
with sync_playwright() as p:
    args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    browser = p.chromium.launch(executable_path=CHROME, args=args) if CHROME else p.chromium.launch(args=args)
    page = browser.new_page(viewport={"width": 640, "height": 360})
    page.set_default_timeout(180000)
    page.goto(URL)
    page.wait_for_function("window.__game && window.__game.phase === 'menu'", timeout=120000)
    for cid, route in COURSES.items():
        r = page.evaluate(BOT, {"id": cid, "route": route})
        print(("PASS " if r["finished"] else "FAIL ") + f"bot finishes '{cid}' in {r['seconds']} s")
        if not r["finished"]: print(json.dumps(r["log"], ensure_ascii=False)); ok_all = False
        results.append({"course": cid, **r})
    browser.close()
json.dump(results, open(f"{OUT}/route_results.json", "w"), indent=1)
sys.exit(0 if ok_all else 1)

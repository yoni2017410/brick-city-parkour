"""Headless smoke test: loads the game, checks for console errors, plays through menus,
tests movement physics and takes screenshots. Usage: python3 tests/smoke_test.py <url> <outdir>"""
import sys, os, json, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8123/index.html"
OUT = sys.argv[2] if len(sys.argv) > 2 else "test-output"
CHROME = os.environ.get("CHROME_PATH")
os.makedirs(OUT, exist_ok=True)
results, errors = [], []

def check(name, ok, detail=""):
    results.append({"test": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""))

with sync_playwright() as p:
    args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    browser = p.chromium.launch(executable_path=CHROME, args=args) if CHROME else p.chromium.launch(args=args)
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.set_default_timeout(180000)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_function("window.__game && window.__game.phase === 'menu'", timeout=120000)
    time.sleep(1.5)
    page.screenshot(path=f"{OUT}/01_menu.png")
    check("game boots to main menu", True)
    stats = page.evaluate("__game.stats()")
    check("world built", stats["colliders"] > 300 and stats["gold"] >= 20, stats)

    # menus
    page.click("text=הגדרות"); time.sleep(0.4); page.screenshot(path=f"{OUT}/02_settings.png")
    check("settings screen opens", page.is_visible("#settings"))
    page.click("#settings >> text=חזרה"); time.sleep(0.3)
    page.click("text=מסלולים"); time.sleep(0.4); page.screenshot(path=f"{OUT}/03_courses.png")
    check("courses screen opens", page.is_visible("#courses"))
    page.click("#courses >> text=חזרה"); time.sleep(0.3)
    page.click("text=איך משחקים"); time.sleep(0.3)
    check("help screen opens", page.is_visible("#help"))
    page.click("#help >> text=חזרה"); time.sleep(0.3)
    check("back returns to menu", page.is_visible("#menu"))

    # free roam
    page.click("text=משחק חופשי"); time.sleep(1.5)
    page.screenshot(path=f"{OUT}/04_free_roam.png")
    check("free roam starts", page.evaluate("__game.phase") == "play")

    # physics: standing still stays grounded on the plaza
    r = page.evaluate("__game.simulate(120, {})")
    check("player rests on ground", r["grounded"] and abs(r["y"] - 0.25) < 0.05, r)
    # walking forward moves the player
    y0 = page.evaluate("[__game.player.pos.x, __game.player.pos.z]")
    r = page.evaluate("__game.simulate(120, {my: 1, camYaw: Math.PI / 2})")
    dist = ((r["x"] - y0[0]) ** 2 + (r["z"] - y0[1]) ** 2) ** 0.5
    check("walking moves ~7 m in 1 s", 5 < dist < 9, round(dist, 2))
    # jump height
    page.evaluate("__game.player.reset([-16, 0.25, -23], 0); __game.simulate(30, {})")
    h = page.evaluate("""(() => { const g = __game; let max = 0; const y0 = g.player.pos.y;
      g.simulate(1, {jump: true, jumpHeld: true});
      for (let i = 0; i < 120; i++) { g.simulate(1, {jumpHeld: true}); max = Math.max(max, g.player.pos.y - y0); }
      return max; })()""")
    check("jump height ~1.7 m", 1.5 < h < 1.95, round(h, 2))
    h2 = page.evaluate("""(() => { const g = __game; g.simulate(60, {}); let max = 0; const y0 = g.player.pos.y;
      g.simulate(1, {jump: true, jumpHeld: true}); g.simulate(40, {jumpHeld: true});
      g.simulate(1, {jump: true, jumpHeld: true});
      for (let i = 0; i < 120; i++) { g.simulate(1, {jumpHeld: true}); max = Math.max(max, g.player.pos.y - y0); }
      return max; })()""")
    check("double jump goes higher (>3 m)", h2 > 3.0, round(h2, 2))
    # slide lowers the player
    sl = page.evaluate("""(() => { const g = __game; g.player.reset([-16, 0.25, -23], 0); g.simulate(30, {});
      const cy = Math.PI / 2; g.simulate(60, {my: 1, sprint: true, camYaw: cy}); g.simulate(1, {my: 1, sprint: true, slide: true, camYaw: cy}); g.simulate(10, {my: 1, camYaw: cy});
      return [g.player.H, g.player.slide > 0]; })()""")
    check("slide makes the player 1 m tall", sl[0] == 1.0 and sl[1], sl)

    # wall run along the construction-site wall, then a wall jump
    wr = page.evaluate("""(() => { const g = __game, P = g.player, cy = -Math.PI / 2;
      g.startFree([-26.5, 6.45, 49.45]); g.simulate(10, {}); g.simulate(40, {my: 1, sprint: true, camYaw: cy});
      g.simulate(1, {my: 1, sprint: true, camYaw: cy, jump: true, jumpHeld: true});
      let steps = 0; for (let i = 0; i < 300; i++) { g.simulate(1, {my: 1, sprint: true, camYaw: cy, jumpHeld: i < 30}); if (P.wallRun) steps++; if (P.grounded) break; }
      return [steps, +P.pos.x.toFixed(1), +P.pos.y.toFixed(2)]; })()""")
    check("wall run carries the player across the 9 m gap", wr[0] > 30 and wr[1] > -14 and abs(wr[2] - 6.45) < 0.1, wr)

    # course 1 start + countdown
    page.evaluate("__game.startCourse('rooftops')"); time.sleep(0.5)
    page.screenshot(path=f"{OUT}/05_course_countdown.png")
    page.wait_for_function("__game.phase === 'play'", timeout=90000)
    check("course countdown ends in play", page.evaluate("__game.phase") == "play")
    page.screenshot(path=f"{OUT}/06_course1.png")

    # checkpoint + finish logic: teleport through the rings
    res = page.evaluate("""(() => { const g = __game, c = g.course;
      for (const cp of c.checkpoints) { g.player.reset([cp[0], cp[1], cp[2]], 0); g.simulate(5, {}); }
      g.player.reset(c.finish, 0); g.simulate(5, {});
      return [g.cpIndex, g.phase, g.save.best[c.id] > 0, g.save.unlocked]; })()""")
    check("checkpoints + finish + save best + unlock", res[0] == 2 and res[1] == "finish" and res[2] and res[3] >= 2, res)
    time.sleep(0.6); page.screenshot(path=f"{OUT}/07_finish.png")

    # save survives reload
    page.reload()
    page.wait_for_function("window.__game && window.__game.phase === 'menu'", timeout=120000)
    sv = page.evaluate("[__game.save.unlocked, Object.keys(__game.save.best)]")
    check("save survives a reload", sv[0] >= 2 and "rooftops" in sv[1], sv)

    # water respawn
    page.evaluate("__game.startFree(); __game.player.reset([130, 2, 60], 0)")
    page.evaluate("__game.simulate(240, {})")
    p2 = page.evaluate("[__game.player.pos.x, __game.player.pos.y]")
    check("falling in the sea respawns on land", abs(p2[0]) < 101 and p2[1] > -0.5, p2)

    # course 2 and 3 views
    for i, cid in enumerate(["construction", "harbor"]):
        page.evaluate(f"__game.save.unlocked = 3; __game.startCourse('{cid}')")
        page.wait_for_function("__game.phase === 'play'", timeout=90000); time.sleep(0.7)
        page.screenshot(path=f"{OUT}/0{8 + i}_{cid}.png")
    # a high view of course 3 crane
    page.evaluate("__game.player.reset([123, 6.45, 19], -Math.PI/2); __game.follow.yaw = 0.6; __game.follow.pitch = 0.45")
    time.sleep(1); page.screenshot(path=f"{OUT}/10_harbor_crane.png")
    page.evaluate("__game.player.reset([44, 5.25, -16], Math.PI/2); __game.startFree([44, 5.25, -16]); __game.follow.yaw = -2.2; __game.follow.pitch=0.25")
    time.sleep(1); page.screenshot(path=f"{OUT}/11_rooftop.png")
    check("render stats", True, page.evaluate("__game.stats()"))

    # touch layout
    mob = browser.new_page(viewport={"width": 915, "height": 412}, has_touch=True, is_mobile=True, device_scale_factor=2)
    mob.set_default_timeout(180000)
    mob.on("pageerror", lambda e: errors.append("mobile: " + str(e)))
    mob.goto(URL)
    mob.wait_for_function("window.__game && window.__game.phase === 'menu'", timeout=120000)
    time.sleep(1); mob.screenshot(path=f"{OUT}/12_mobile_menu.png")
    mob.tap("text=משחק חופשי"); time.sleep(1.5)
    mob.screenshot(path=f"{OUT}/13_mobile_play.png")
    check("touch controls visible on phone", mob.is_visible("#btnJump") and mob.is_visible("#stick"))
    browser.close()

real_errors = [e for e in errors if "GPU stall" not in e and "WebGL" not in e]
check("no console errors", not real_errors, real_errors[:5])
json.dump(results, open(f"{OUT}/results.json", "w"), indent=1, ensure_ascii=False)
failed = [r for r in results if not r["ok"]]
print(f"\n{len(results) - len(failed)}/{len(results)} passed")
sys.exit(1 if failed else 0)

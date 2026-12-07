// Keyboard + mouse (pointer lock) on desktop; virtual joystick, camera drag and buttons on touch.
export class Input {
  constructor(canvas, ui) {
    this.keys = new Set();
    this.mx = 0; this.my = 0; this.lookX = 0; this.lookY = 0;
    this.jumpEdge = false; this.slideEdge = false; this.jumpHeld = false;
    this.pauseEdge = false; this.touchSprint = false;
    this.enabled = false; this.sensitivity = 1;
    this.isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
    this.canvas = canvas;

    addEventListener("keydown", e => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === "Space") { this.jumpEdge = true; this.jumpHeld = true; e.preventDefault(); }
      if (e.code === "KeyC" || e.code === "ControlLeft") this.slideEdge = true;
      if (e.code === "Escape" || e.code === "KeyP") this.pauseEdge = true;
    });
    addEventListener("keyup", e => {
      this.keys.delete(e.code);
      if (e.code === "Space") this.jumpHeld = false;
    });
    addEventListener("blur", () => { this.keys.clear(); this.jumpHeld = false; });

    // mouse look
    canvas.addEventListener("click", () => {
      if (this.enabled && !this.isTouch && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    });
    addEventListener("mousemove", e => {
      if (document.pointerLockElement === canvas) { this.lookX += e.movementX * 0.0025; this.lookY += e.movementY * 0.0025; }
    });

    // touch: left half = joystick, right half = camera drag
    this.joy = { id: null, ox: 0, oy: 0 }; this.look = { id: null, x: 0, y: 0 };
    const stick = ui.stick, knob = ui.knob;
    const zone = ui.touchZone;
    zone.addEventListener("touchstart", e => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && this.joy.id === null) {
          this.joy.id = t.identifier; this.joy.ox = t.clientX; this.joy.oy = t.clientY;
          stick.style.left = t.clientX + "px"; stick.style.top = t.clientY + "px"; stick.classList.add("active");
        } else if (this.look.id === null) { this.look.id = t.identifier; this.look.x = t.clientX; this.look.y = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    zone.addEventListener("touchmove", e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          let dx = t.clientX - this.joy.ox, dy = t.clientY - this.joy.oy;
          const r = 55, l = Math.hypot(dx, dy);
          if (l > r) { dx *= r / l; dy *= r / l; }
          this.mx = dx / r; this.my = -dy / r;
          this.touchSprint = l > r * 0.95;
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
        } else if (t.identifier === this.look.id) {
          this.lookX += (t.clientX - this.look.x) * 0.006; this.lookY += (t.clientY - this.look.y) * 0.006;
          this.look.x = t.clientX; this.look.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          this.joy.id = null; this.mx = this.my = 0; this.touchSprint = false;
          knob.style.transform = ""; stick.classList.remove("active");
        }
        if (t.identifier === this.look.id) this.look.id = null;
      }
    };
    zone.addEventListener("touchend", end); zone.addEventListener("touchcancel", end);

    const btn = (el, down, up) => {
      el.addEventListener("touchstart", e => { e.preventDefault(); e.stopPropagation(); el.classList.add("down"); down(); }, { passive: false });
      el.addEventListener("touchend", e => { e.preventDefault(); el.classList.remove("down"); up && up(); }, { passive: false });
      el.addEventListener("mousedown", e => { e.preventDefault(); down(); });
      el.addEventListener("mouseup", () => up && up());
    };
    btn(ui.btnJump, () => { this.jumpEdge = true; this.jumpHeld = true; }, () => { this.jumpHeld = false; });
    btn(ui.btnSlide, () => { this.slideEdge = true; });
  }

  // Read and clear one frame of input.
  read(camYaw) {
    let mx = this.mx, my = this.my;
    const k = this.keys;
    if (k.has("KeyW") || k.has("ArrowUp")) my = 1;
    if (k.has("KeyS") || k.has("ArrowDown")) my = -1;
    if (k.has("KeyA") || k.has("ArrowLeft")) mx = -1;
    if (k.has("KeyD") || k.has("ArrowRight")) mx = 1;
    const sprint = k.has("ShiftLeft") || k.has("ShiftRight") || this.touchSprint;
    const out = { mx, my, camYaw, jump: this.jumpEdge, jumpHeld: this.jumpHeld, slide: this.slideEdge, sprint,
      lookX: this.lookX * this.sensitivity, lookY: this.lookY * this.sensitivity, pause: this.pauseEdge };
    this.jumpEdge = this.slideEdge = this.pauseEdge = false; this.lookX = this.lookY = 0;
    return out;
  }
}

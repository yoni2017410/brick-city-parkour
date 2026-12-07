// DOM menus and HUD. Every button routes to an action handler supplied by main.js.
import { COURSES } from "./courses.js";

const $ = id => document.getElementById(id);
const SCREENS = ["loading", "menu", "courses", "settings", "help", "pause", "finish", "error"];

export const ui = {
  stick: $("stick"), knob: $("knob"), touchZone: $("touch"), btnJump: $("btnJump"), btnSlide: $("btnSlide"),
  screen: null, back: [],

  init(onAction) {
    this.onAction = onAction;
    document.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation(); onAction(b.dataset.act, b);
    }));
    $("btnPause").addEventListener("click", e => { e.stopPropagation(); onAction("pause"); });
    $("btnRespawn").addEventListener("click", e => { e.stopPropagation(); onAction("respawn"); });
    $("prompt").addEventListener("click", e => { e.stopPropagation(); onAction("prompt"); });
  },

  show(id, pushBack = true) {
    if (pushBack && this.screen && this.screen !== id && id !== "loading") this.back.push(this.screen);
    for (const s of SCREENS) $(s).classList.toggle("show", s === id);
    this.screen = id;
  },
  hideScreens() { for (const s of SCREENS) $(s).classList.remove("show"); this.screen = null; this.back = []; },
  goBack() { const prev = this.back.pop(); if (prev) this.show(prev, false); else this.hideScreens(); return prev; },

  loading(frac, msg) { $("loadbar").style.width = Math.round(frac * 100) + "%"; if (msg) $("loadmsg").textContent = msg; },
  error(msg) { $("errmsg").textContent = msg; this.show("error"); },

  hud(on, touch) {
    $("hud").classList.toggle("hidden", !on);
    $("touch").classList.toggle("hidden", !(on && touch));
  },

  timer(sec, show) {
    $("timerBox").style.visibility = show ? "visible" : "hidden";
    if (show) $("timer").textContent = fmt(sec);
  },
  checkpoints(text) { $("cpText").textContent = text; },
  gold(n, total) { $("goldText").textContent = `${n}/${total}`; },
  fps(text) { $("fps").textContent = text; },
  respawnButton(on) { $("btnRespawn").style.display = on ? "block" : "none"; },

  toast(text, ms = 1600) {
    const t = $("toast"); t.textContent = text; t.classList.add("on");
    clearTimeout(this._toast); this._toast = setTimeout(() => t.classList.remove("on"), ms);
  },
  prompt(text, enabled) {
    const p = $("prompt");
    if (!text) { p.classList.remove("on"); return; }
    p.textContent = text; p.disabled = !enabled; p.classList.add("on");
  },
  countdown(text) { const c = $("countdown"); c.textContent = text || ""; c.classList.toggle("on", !!text); },

  menuStats(save, totalGold) {
    const medals = COURSES.map(c => medalFor(c, save.best[c.id])).filter(m => m !== "none").length;
    $("menuStats").textContent = `לבני זהב: ${save.gold.length}/${totalGold}  ·  מסלולים שהושלמו: ${medals}/${COURSES.length}`;
  },

  courseList(save, onPick) {
    const list = $("courseList"); list.innerHTML = "";
    const colors = ["#3bb273", "#f2994a", "#e3342f"];
    COURSES.forEach((c, i) => {
      const locked = i >= save.unlocked, best = save.best[c.id], medal = medalFor(c, best);
      const b = document.createElement("button");
      b.className = "card" + (locked ? " locked" : ""); b.style.background = colors[i];
      b.innerHTML = `<h3>${i + 1}. ${c.name}</h3><div class="row"><span>רמה: ${c.difficulty}</span><span>${locked ? "🔒 נעול" : ""}</span></div>
        <div class="row"><span>שיא: ${best ? fmt(best) : "-"}</span><span>${medalName(medal)}</span></div>
        <div class="row" style="opacity:.85;font-size:13px"><span>זהב ${c.medals[0]}ש' · כסף ${c.medals[1]}ש' · ארד ${c.medals[2]}ש'</span></div>`;
      b.addEventListener("click", () => { if (!locked) onPick(c.id); else this.toast("צריך לסיים את המסלול הקודם"); });
      list.appendChild(b);
    });
  },

  settings(s) {
    $("setQuality").value = s.quality; $("setMusic").value = s.music; $("setSfx").value = s.sfx;
    $("setSens").value = s.sensitivity; $("setInvert").checked = s.invertY; $("setFps").checked = s.showFps;
  },
  bindSettings(onChange) {
    for (const id of ["setQuality", "setMusic", "setSfx", "setSens", "setInvert", "setFps"])
      $(id).addEventListener(id === "setQuality" ? "change" : "input", () => onChange({
        quality: $("setQuality").value, music: +$("setMusic").value, sfx: +$("setSfx").value,
        sensitivity: +$("setSens").value, invertY: $("setInvert").checked, showFps: $("setFps").checked,
      }, id));
  },

  finish(course, time, best, isRecord, hasNext) {
    const medal = medalFor(course, time);
    $("finTitle").textContent = isRecord ? "שיא חדש!" : "סיימת!";
    const m = $("finMedal"); m.className = "medal " + medal; m.textContent = medalName(medal) || "בלי מדליה";
    $("finTime").textContent = fmt(time);
    $("finBest").textContent = `השיא שלך: ${fmt(best)}  ·  זהב מתחת ל-${course.medals[0]}ש'`;
    $("finNext").style.display = hasNext ? "block" : "none";
    this.show("finish", false);
  },
  pauseMenu(isCourse) { $("pauseRestart").style.display = isCourse ? "block" : "none"; this.show("pause", false); },
};

export function fmt(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}
export function medalFor(course, t) {
  if (!t) return "none";
  return t <= course.medals[0] ? "gold" : t <= course.medals[1] ? "silver" : t <= course.medals[2] ? "bronze" : "none";
}
export function medalName(m) { return { gold: "🥇 זהב", silver: "🥈 כסף", bronze: "🥉 ארד", none: "" }[m]; }

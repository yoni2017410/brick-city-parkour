// All sound is synthesized with WebAudio: effects plus a small generated music loop.
export class Audio {
  constructor() { this.ctx = null; this.sfxVol = 0.8; this.musicVol = 0.5; this.musicOn = false; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
      this.music = this.ctx.createGain(); this.music.connect(this.master);
      this.setVolumes(this.sfxVol, this.musicVol);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }

  setVolumes(sfx, music) {
    this.sfxVol = sfx; this.musicVol = music;
    if (!this.ctx) return;
    this.sfx.gain.value = sfx * 0.6;
    this.music.gain.value = music * 0.22;
  }

  tone(freq, dur, type = "square", vol = 0.3, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  hiss(dur, vol = 0.3, freq = 1200, delay = 0, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t); s.stop(t + dur + 0.02);
  }

  play(name, arg = 0) {
    switch (name) {
      case "jump": this.tone(330, 0.16, "square", 0.18, 1.8); break;
      case "double": this.tone(440, 0.12, "square", 0.16, 1.6); this.tone(660, 0.14, "triangle", 0.14, 1.5, 0.06); break;
      case "walljump": this.tone(520, 0.16, "sawtooth", 0.12, 1.5); this.hiss(0.15, 0.2, 2500); break;
      case "tramp": this.tone(200, 0.35, "sine", 0.35, 3.5); break;
      case "land": this.hiss(0.12, Math.min(0.5, 0.12 + arg / 40), 500); this.tone(90, 0.1, "sine", Math.min(0.4, arg / 40)); break;
      case "slide": this.hiss(0.6, 0.25, 900); break;
      case "wallrun": this.hiss(0.5, 0.2, 2000); break;
      case "mantle": this.tone(260, 0.1, "triangle", 0.15, 1.3); break;
      case "coin": this.tone(988, 0.08, "square", 0.15); this.tone(1319, 0.25, "square", 0.15, 1, 0.08); break;
      case "checkpoint": [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.22, 1, i * 0.07)); break;
      case "finish": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.22, "square", 0.16, 1, i * 0.11)); break;
      case "hit": this.hiss(0.35, 0.5, 400); this.tone(120, 0.3, "sawtooth", 0.3, 0.4); break;
      case "splash": this.hiss(0.6, 0.45, 700); break;
      case "click": this.tone(700, 0.05, "square", 0.1); break;
      case "count": this.tone(arg ? 880 : 440, arg ? 0.4 : 0.15, "square", 0.18); break;
    }
  }

  // Upbeat loop: bass + arpeggio + hats, scheduled ahead in small chunks.
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true; this.step = 0; this.nextT = this.ctx.currentTime + 0.1;
    const chords = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]];
    const bpm = 124, s16 = 60 / bpm / 4;
    const note = m => 440 * Math.pow(2, (m - 69) / 12);
    const voice = (f, t, dur, type, vol) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.music); o.start(t); o.stop(t + dur + 0.02);
    };
    const tick = () => {
      if (!this.musicOn) return;
      while (this.nextT < this.ctx.currentTime + 0.25) {
        const st = this.step, ch = chords[Math.floor(st / 16) % 4], t = this.nextT;
        if (st % 4 === 0) voice(note(ch[0] - 12), t, s16 * 3, "triangle", 0.5);
        if (st % 2 === 0) voice(note(ch[(st / 2) % 4] + 12), t, s16 * 1.5, "square", 0.12);
        if (st % 4 === 2) this.hiss(0.05, 0.15, 6000, t - this.ctx.currentTime, this.music);
        if (st % 8 === 4) this.hiss(0.12, 0.25, 1500, t - this.ctx.currentTime, this.music);
        this.step = (st + 1) % 64; this.nextT += s16;
      }
      this.timer = setTimeout(tick, 60);
    };
    tick();
  }

  stopMusic() { this.musicOn = false; clearTimeout(this.timer); }
}

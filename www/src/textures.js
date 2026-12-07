// Procedural canvas textures (no external image files needed).
import * as THREE from "three";

function canvas(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")];
}

function finish(c, repeat = true, anisotropy = 4) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  return t;
}

// White toy-brick wall: 2 rows of bricks per tile, running bond, soft seams. Tinted by material color.
export function brickTexture(anisotropy) {
  const S = 256, [c, g] = canvas(S);
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, S, S);
  const rowH = S / 2, brickW = S / 2;
  for (let r = 0; r < 2; r++) {
    const off = r % 2 ? brickW / 2 : 0;
    for (let b = -1; b < 3; b++) {
      const x = b * brickW + off, y = r * rowH;
      // gentle top highlight and bottom shade on each brick for a molded-plastic look
      const grd = g.createLinearGradient(0, y, 0, y + rowH);
      grd.addColorStop(0, "#ffffff"); grd.addColorStop(0.85, "#f1f1f1"); grd.addColorStop(1, "#dedede");
      g.fillStyle = grd; g.fillRect(x + 2, y + 2, brickW - 4, rowH - 4);
      g.strokeStyle = "rgba(0,0,0,0.22)"; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, brickW - 3, rowH - 3);
    }
  }
  return finish(c, true, anisotropy);
}

// Grey road tile with dashed centre lines, matching one 32 m city pitch (roads on the tile edges).
export function roadTexture(anisotropy) {
  const S = 512, [c, g] = canvas(S);
  g.fillStyle = "#4a4f57"; g.fillRect(0, 0, S, S);
  // speckle
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
    g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  // dashed centre lines along tile edges (road centres sit on the edges)
  g.fillStyle = "#f7c948";
  const dash = S / 16;
  for (let i = 0; i < 16; i += 2) {
    g.fillRect(i * dash + dash * 0.25, -3, dash, 6); g.fillRect(i * dash + dash * 0.25, S - 3, dash, 6);
    g.fillRect(-3, i * dash + dash * 0.25, 6, dash); g.fillRect(S - 3, i * dash + dash * 0.25, 6, dash);
  }
  return finish(c, true, anisotropy);
}

// Baseplate with studs drawn on (used for park grass and plaza floors).
export function baseplateTexture(anisotropy) {
  const S = 128, [c, g] = canvas(S);
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, S, S);
  const n = 2, step = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i + 0.5) * step, y = (j + 0.5) * step, r = step * 0.3;
    g.fillStyle = "rgba(0,0,0,0.22)"; g.beginPath(); g.arc(x + 4, y + 5, r, 0, Math.PI * 2); g.fill();
    const grd = g.createLinearGradient(x - r, y - r, x + r, y + r);
    grd.addColorStop(0, "#ffffff"); grd.addColorStop(0.55, "#f4f4f4"); grd.addColorStop(1, "#cfcfcf");
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, r * 0.72, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  }
  return finish(c, true, anisotropy);
}

// Rippled water.
export function waterTexture(anisotropy) {
  const S = 256, [c, g] = canvas(S);
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, S, S);
  g.strokeStyle = "rgba(160,200,230,0.55)"; g.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * S, y = Math.random() * S, w = 20 + Math.random() * 40;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 6, x + w, y); g.stroke();
  }
  return finish(c, true, anisotropy);
}

// Wood planks for docks.
export function woodTexture(anisotropy) {
  const S = 128, [c, g] = canvas(S);
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = `rgba(90,50,20,${0.05 + Math.random() * 0.08})`; g.fillRect(0, i * 32, S, 32);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, i * 32, S, 2);
  }
  return finish(c, true, anisotropy);
}

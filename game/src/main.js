'use strict';
/* ============================================================
   DOUBLE TAKE ATELIER — a spot-the-difference game
   Six hand-painted (procedural canvas) twin pictures. Every
   scene is drawn twice from the same code; the right-hand twin
   quietly changes 7-10 details. Click either picture on a
   difference to ring it on both. No assets, no network:
   every pixel and every sound is synthesized right here.
   ============================================================ */

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;

/* ---------- tiny deterministic RNG (decor is precomputed once,
   so both twins always share identical decoration) ---------- */
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- drawing helpers (g = panel-local context) ---------- */
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function fillRR(g, x, y, w, h, r, c) { rr(g, x, y, w, h, r); g.fillStyle = c; g.fill(); }
function circ(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
function ell(g, x, y, rx, ry, c, rot) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); g.fillStyle = c; g.fill();
}
function tri(g, x1, y1, x2, y2, x3, y3, c) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath();
  g.fillStyle = c; g.fill();
}
function line(g, x1, y1, x2, y2, c, w) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
  g.strokeStyle = c; g.lineWidth = w || 2; g.lineCap = 'round'; g.stroke();
}
function poly(g, pts, c) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); g.fillStyle = c; g.fill();
}
function txt(g, s, x, y, size, c, align, weight) {
  g.fillStyle = c;
  g.font = (weight || 700) + ' ' + size + 'px "Trebuchet MS","Segoe UI",system-ui,sans-serif';
  g.textAlign = align || 'center'; g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
function grad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
function cloud(g, x, y, s, c) {
  ell(g, x, y, 34 * s, 15 * s, c); ell(g, x - 26 * s, y + 5 * s, 24 * s, 11 * s, c);
  ell(g, x + 27 * s, y + 5 * s, 26 * s, 12 * s, c); ell(g, x + 2 * s, y - 10 * s, 24 * s, 14 * s, c);
}
function star4(g, x, y, r, c) {
  poly(g, [[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28],
           [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], c);
}
function pine(g, x, y, s, c, snow) {
  fillRR(g, x - 3 * s, y - 8 * s, 6 * s, 12 * s, 2, '#6b4a2f');
  for (let i = 0; i < 3; i++) {
    const w = (30 - i * 7) * s, ty = y - 6 * s - i * 20 * s;
    tri(g, x - w / 2, ty, x + w / 2, ty, x, ty - 30 * s, c);
    if (snow) tri(g, x - w * 0.3, ty - 12 * s, x + w * 0.3, ty - 12 * s, x, ty - 30 * s, 'rgba(255,255,255,.85)');
  }
}
function house(g, x, y, w, h, body, roof, lit) {
  fillRR(g, x, y, w, h, 3, body);
  tri(g, x - 5, y + 2, x + w + 5, y + 2, x + w / 2, y - h * 0.42, roof);
  fillRR(g, x + w / 2 - 7, y + h - 26, 14, 26, 6, '#5b3a29');
  circ(g, x + w / 2 + 3.5, y + h - 13, 1.8, '#ffd166');
  const cols = Math.max(1, Math.floor(w / 26));
  for (let i = 0; i < cols; i++) {
    const wx = x + 8 + i * ((w - 16) / Math.max(1, cols - 1 || 1)) - (cols === 1 ? -w / 2 + 16 : 0);
    fillRR(g, clamp(wx, x + 6, x + w - 18), y + 12, 12, 14, 2, lit ? '#ffe29a' : '#33415e');
    line(g, clamp(wx, x + 6, x + w - 18) + 6, y + 12, clamp(wx, x + 6, x + w - 18) + 6, y + 26, 'rgba(90,60,30,.5)', 1.4);
  }
}
function lantern(g, x, y, r, c, glow) {
  if (glow) { const gr = g.createRadialGradient(x, y, 2, x, y, r * 3.2);
    gr.addColorStop(0, 'rgba(255,205,110,.5)'); gr.addColorStop(1, 'rgba(255,205,110,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 3.2, 0, Math.PI * 2); g.fill(); }
  ell(g, x, y, r * 0.82, r, c);
  g.strokeStyle = 'rgba(120,40,20,.45)'; g.lineWidth = 1.2;
  for (const k of [-0.45, 0, 0.45]) {
    g.beginPath(); g.ellipse(x, y, Math.abs(r * 0.82 * Math.cos(k * 1.9)) + 0.5, r, 0, 0, Math.PI * 2); g.stroke();
  }
  fillRR(g, x - r * 0.4, y - r - 3, r * 0.8, 5, 2, '#8a5a2b');
  fillRR(g, x - r * 0.4, y + r - 1, r * 0.8, 5, 2, '#8a5a2b');
  line(g, x, y + r + 4, x, y + r + 13, '#e8b64c', 2);
  circ(g, x, y + r + 15, 2.6, '#e8b64c');
}
function fishShape(g, x, y, s, c, flip, stripe) {
  g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
  ell(g, 0, 0, 20, 10, c);
  tri(g, -16, 0, -30, -11, -30, 11, c);
  tri(g, -2, -8, 8, -8, 2, -17, c);
  if (stripe) { ell(g, 4, 0, 4.5, 9.4, stripe); ell(g, -7, 0, 3.6, 8.6, stripe); }
  circ(g, 12, -2.5, 2.6, '#fff'); circ(g, 12.8, -2.5, 1.5, '#17304a');
  g.restore();
}
function flower(g, x, y, s, petal, center) {
  line(g, x, y, x, y - 14 * s, '#3e8e4f', 2.4 * s);
  ell(g, x - 5 * s, y - 7 * s, 5 * s, 2.4 * s, '#4fae62', -0.6);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    ell(g, x + Math.cos(a) * 6 * s, y - 16 * s + Math.sin(a) * 6 * s, 5 * s, 3.6 * s, petal, a);
  }
  circ(g, x, y - 16 * s, 3.6 * s, center);
}
function cat(g, x, y, s, c) {
  ell(g, x, y, 15 * s, 9 * s, c);
  circ(g, x + 14 * s, y - 8 * s, 8 * s, c);
  tri(g, x + 8 * s, y - 13 * s, x + 11 * s, y - 21 * s, x + 14 * s, y - 14 * s, c);
  tri(g, x + 15 * s, y - 14 * s, x + 19 * s, y - 21 * s, x + 20 * s, y - 12 * s, c);
  circ(g, x + 16.5 * s, y - 8 * s, 1.3 * s, '#222'); circ(g, x + 20 * s, y - 8 * s, 1.3 * s, '#222');
  g.beginPath(); g.arc(x - 15 * s, y - 4 * s, 9 * s, Math.PI * 0.9, Math.PI * 1.9);
  g.strokeStyle = c; g.lineWidth = 3.4 * s; g.stroke();
  line(g, x - 6 * s, y + 8 * s, x - 6 * s, y + 13 * s, c, 3.4 * s);
  line(g, x + 8 * s, y + 8 * s, x + 8 * s, y + 13 * s, c, 3.4 * s);
}
function bird(g, x, y, s, c, flip) {
  g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
  ell(g, 0, 0, 11, 7.5, c); circ(g, 9, -5, 5.5, c);
  tri(g, 13.5, -5.5, 20, -3.5, 13.5, -2, '#f4a261');
  circ(g, 10.5, -6, 1.4, '#222');
  ell(g, -2, -1, 7, 4, 'rgba(0,0,0,.18)', -0.35);
  tri(g, -9, 0, -19, -4, -17, 4, c);
  g.restore();
}
function clockFace(g, x, y, r, hourAngle, minAngle) {
  circ(g, x, y, r, '#fff8ea');
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokeStyle = '#6b4a2f'; g.lineWidth = 3; g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    line(g, x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4), x + Math.cos(a) * (r - 1.5), y + Math.sin(a) * (r - 1.5), '#6b4a2f', 1.4);
  }
  line(g, x, y, x + Math.cos(hourAngle) * r * 0.5, y + Math.sin(hourAngle) * r * 0.5, '#333', 3);
  line(g, x, y, x + Math.cos(minAngle) * r * 0.75, y + Math.sin(minAngle) * r * 0.75, '#333', 2);
  circ(g, x, y, 2.4, '#c0392b');
}

/* ============================================================
   SCENE 1 — Dawn Harbour
   ============================================================ */
const harbourDecor = (() => {
  const R = mulberry(101);
  return {
    clouds: Array.from({ length: 7 }, () => [30 + R() * 500, 26 + R() * 110, 0.55 + R() * 0.8]),
    waves: Array.from({ length: 46 }, () => [14 + R() * 532, 378 + R() * 112, 12 + R() * 30, R() * 6.28]),
    sparkles: Array.from({ length: 26 }, () => [330 + R() * 200, 372 + R() * 118]),
    gulls: Array.from({ length: 5 }, () => [60 + R() * 440, 40 + R() * 90, 0.7 + R() * 0.6]),
  };
})();
function drawHarbour(g, v, t) {
  const d = harbourDecor;
  g.fillStyle = grad(g, 0, 0, 0, 360, [[0, '#7e6bb8'], [0.35, '#e88ca0'], [0.62, '#ffb37a'], [1, '#ffd9a0']]);
  g.fillRect(0, 0, 560, 500);
  /* sun — difference: smaller in the twin */
  const sunR = v ? 27 : 38;
  const sg = g.createRadialGradient(438, 118, 4, 438, 118, 95);
  sg.addColorStop(0, 'rgba(255,236,170,.95)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = sg; g.beginPath(); g.arc(438, 118, 95, 0, Math.PI * 2); g.fill();
  circ(g, 438, 118, sunR, '#ffe9a8'); circ(g, 438, 118, sunR * 0.8, '#fff3c4');
  for (const [x, y, s] of d.clouds) cloud(g, x, y, s, 'rgba(255,235,225,.75)');
  for (const [x, y, s] of d.gulls) {
    g.beginPath(); g.arc(x - 7 * s, y, 7 * s, Math.PI * 1.15, Math.PI * 1.85);
    g.arc(x + 7 * s, y, 7 * s, Math.PI * 1.15, Math.PI * 1.85);
    g.strokeStyle = 'rgba(70,50,90,.8)'; g.lineWidth = 2; g.stroke();
  }
  /* extra gull in the twin */
  if (v) {
    g.beginPath(); g.arc(178, 84, 8, Math.PI * 1.15, Math.PI * 1.85);
    g.arc(194, 84, 8, Math.PI * 1.15, Math.PI * 1.85);
    g.strokeStyle = 'rgba(70,50,90,.9)'; g.lineWidth = 2.2; g.stroke();
  }
  /* distant hills */
  poly(g, [[0, 320], [90, 262], [190, 306], [300, 252], [420, 308], [560, 268], [560, 360], [0, 360]], 'rgba(110,90,150,.55)');
  /* lighthouse */
  fillRR(g, 52, 330, 56, 30, 4, '#8d7d9b');
  for (let i = 0; i < 5; i++) fillRR(g, 66 + i * 1.6, 196 + i * 28, 34 - i * 3.2, 28, 2, i % 2 ? '#f6f1e7' : '#d94f4f');
  fillRR(g, 62, 182, 42, 16, 3, '#3c3550');
  circ(g, 83, 190, 6.5, '#ffe9a8');
  tri(g, 58, 184, 108, 184, 83, 162, '#3c3550');
  line(g, 83, 162, 83, 138, '#3c3550', 2.4);
  /* difference: lighthouse flag vanishes in the twin */
  if (!v) poly(g, [[83, 138], [105, 144], [83, 151]], '#2ec4b6');
  /* shore houses */
  const houses = [
    [128, 288, 58, 66, '#f4a261', '#9c4a2f'], [192, 276, 52, 78, '#e9c46a', '#7f5539'],
    [250, 292, 60, 62, '#90be6d', '#386641'], [316, 280, 54, 74, '#f28482', '#843b4d'],
    [376, 294, 58, 60, '#84a8d8', '#33507a'], [440, 284, 54, 70, '#cdb4db', '#5e548e'],
    [498, 296, 52, 58, '#ffd6a5', '#9c6644'],
  ];
  for (const [x, y, w, h, b, r] of houses) house(g, x, y, w, h, b, r, true);
  /* clock tower — difference: hands move */
  fillRR(g, 296, 196, 34, 96, 3, '#e8dcc8'); tri(g, 290, 198, 336, 198, 313, 172, '#5e548e');
  clockFace(g, 313, 220, 14, v ? -0.5 : -2.2, v ? 2.6 : -1.57);
  /* water */
  g.fillStyle = grad(g, 0, 354, 0, 500, [[0, '#3d8fa8'], [0.4, '#2a7290'], [1, '#1d5570']]);
  g.fillRect(0, 354, 560, 146);
  ell(g, 438, 392, 46, 7, 'rgba(255,220,150,.55)');
  ell(g, 438, 416, 34, 5, 'rgba(255,220,150,.4)');
  ell(g, 438, 442, 24, 4, 'rgba(255,220,150,.3)');
  for (const [x, y, w, p] of d.waves) {
    const yy = y + Math.sin(t * 1.4 + p) * 1.6;
    line(g, x, yy, x + w, yy, 'rgba(210,240,250,.35)', 2);
  }
  for (const [x, y] of d.sparkles) star4(g, x, y, 3, 'rgba(255,240,190,.7)');
  /* pier */
  fillRR(g, 0, 438, 196, 14, 3, '#8a5a3b');
  for (let i = 0; i < 6; i++) fillRR(g, 12 + i * 34, 450, 8, 34, 2, '#6f452a');
  for (let i = 0; i < 7; i++) line(g, 6 + i * 28, 439, 6 + i * 28, 451, 'rgba(60,35,15,.5)', 2);
  /* crates & barrels — difference: one barrel changes colour */
  fillRR(g, 18, 404, 34, 34, 3, '#b07d4f'); line(g, 18, 404, 52, 438, '#8a5a3b', 3); line(g, 52, 404, 18, 438, '#8a5a3b', 3);
  fillRR(g, 56, 412, 28, 26, 3, '#c08d57'); line(g, 56, 412, 84, 438, '#96683e', 3); line(g, 84, 412, 56, 438, '#96683e', 3);
  for (const [bx, c] of [[104, '#9c6644'], [132, v ? '#2ec4b6' : '#9c6644']]) {
    fillRR(g, bx, 406, 24, 32, 7, c);
    line(g, bx + 1, 415, bx + 23, 415, 'rgba(60,35,15,.55)', 2.4);
    line(g, bx + 1, 429, bx + 23, 429, 'rgba(60,35,15,.55)', 2.4);
  }
  cat(g, 168, 424, 0.95, '#4a4a55');
  /* pier sign — difference: PIER 9 becomes PIER 6 */
  fillRR(g, 222, 372, 6, 66, 2, '#6f452a');
  fillRR(g, 188, 340, 76, 34, 6, '#fff3d6');
  g.strokeStyle = '#8a5a3b'; g.lineWidth = 3; rr(g, 188, 340, 76, 34, 6); g.stroke();
  txt(g, v ? 'PIER 6' : 'PIER 9', 226, 358, 19, '#7a4a21');
  /* big sailboat — difference: sail colour */
  const bob = Math.sin(t * 1.6) * 2.5;
  g.save(); g.translate(330, 428 + bob);
  line(g, 0, -96, 0, 6, '#5b3a29', 4);
  poly(g, [[4, -94], [4, -8], [52, -8]], v ? '#ef476f' : '#fff6e5');
  poly(g, [[-4, -84], [-4, -8], [-40, -8]], v ? '#ffd166' : '#f4a261');
  poly(g, [[0, -96], [20, -90], [0, -83]], '#d94f4f');
  poly(g, [[-56, 4], [58, 4], [42, 26], [-38, 26]], '#8a4b2f');
  fillRR(g, -56, 0, 114, 8, 3, '#a86a42');
  circ(g, -24, 15, 5, '#ffe9a8'); circ(g, 2, 15, 5, '#ffe9a8'); circ(g, 28, 15, 5, '#ffe9a8');
  g.restore();
  ell(g, 330, 462, 62, 6, 'rgba(255,255,255,.28)');
  /* small rowboat — difference: missing in the twin */
  if (!v) {
    g.save(); g.translate(472, 452 + Math.sin(t * 1.9 + 2) * 2);
    poly(g, [[-34, 0], [34, 0], [24, 16], [-24, 16]], '#2a9d8f');
    fillRR(g, -34, -4, 68, 7, 3, '#21867a');
    line(g, -6, -2, -26, -20, '#8a5a3b', 3.4); line(g, 10, -2, 30, -18, '#8a5a3b', 3.4);
    circ(g, 2, -8, 6, '#f2c49b'); fillRR(g, -4, -4, 12, 8, 3, '#e76f51');
    g.restore();
    ell(g, 472, 472, 38, 5, 'rgba(255,255,255,.25)');
  }
  /* buoy + jumping fish */
  circ(g, 528, 402 + Math.sin(t * 2.2) * 2, 9, '#e63946');
  fillRR(g, 520, 398 + Math.sin(t * 2.2) * 2, 16, 6, 3, '#fff');
  fishShape(g, 252, 468, 0.55, '#ffd166', false, '#f4845f');
  g.beginPath(); g.arc(252, 486, 26, Math.PI * 1.15, Math.PI * 1.85);
  g.strokeStyle = 'rgba(220,245,255,.7)'; g.lineWidth = 2.4; g.stroke();
}

/* ============================================================
   SCENE 2 — Lantern Night Market
   ============================================================ */
const marketDecor = (() => {
  const R = mulberry(202);
  return {
    stars: Array.from({ length: 70 }, () => [R() * 560, R() * 190, 0.8 + R() * 1.8]),
    crowd: Array.from({ length: 16 }, (_, i) => [18 + i * 34 + R() * 12, 452 + R() * 26, ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#cdb4db'][i % 6], 0.85 + R() * 0.3]),
    goods: Array.from({ length: 30 }, () => [R(), R()]),
  };
})();
function stall(g, x, y, w, awnA, awnB) {
  fillRR(g, x, y, w, 108, 4, '#4a3260');
  fillRR(g, x + 6, y + 34, w - 12, 66, 3, '#ffe8c9');
  for (let i = 0; i < 6; i++) {
    const sx = x - 6 + i * ((w + 12) / 6);
    poly(g, [[sx, y + 26], [sx + (w + 12) / 6, y + 26], [sx + (w + 12) / 6 - 5, y - 8], [sx + 5, y - 8]], i % 2 ? awnA : awnB);
    circ(g, sx + (w + 12) / 12, y + 27, 5, i % 2 ? awnA : awnB);
  }
  fillRR(g, x - 2, y + 96, w + 4, 14, 3, '#7a4a21');
}
function drawMarket(g, v, t) {
  const d = marketDecor;
  g.fillStyle = grad(g, 0, 0, 0, 500, [[0, '#141038'], [0.45, '#2b1b5e'], [0.75, '#4a2560'], [1, '#33183f']]);
  g.fillRect(0, 0, 560, 500);
  for (const [x, y, r] of d.stars) circ(g, x, y, r, 'rgba(255,255,255,.85)');
  /* moon — difference: crescent becomes full */
  circ(g, 492, 62, 27, '#ffeec2');
  if (!v) circ(g, 506, 54, 23, '#1d1447');
  else { circ(g, 484, 54, 5, 'rgba(210,180,120,.6)'); circ(g, 500, 72, 4, 'rgba(210,180,120,.6)'); }
  /* rooftops silhouette */
  poly(g, [[0, 250], [0, 190], [60, 168], [120, 190], [180, 158], [250, 186], [320, 164], [390, 190], [450, 166], [510, 188], [560, 172], [560, 250]], '#221245');
  for (let i = 0; i < 22; i++) {
    const wx = 14 + i * 25, wy = 196 + (i % 3) * 16;
    fillRR(g, wx, wy, 9, 12, 1.5, i % 4 === 0 ? '#5a4a8a' : '#ffca7a');
  }
  /* string lights — difference: one bulb turns green */
  const bulbCols = ['#ffd166', '#ef476f', '#4cc9f0', '#f78c6b'];
  for (let row = 0; row < 2; row++) {
    const y0 = 96 + row * 62, sag = 44 - row * 8;
    g.beginPath(); g.moveTo(-6, y0);
    g.quadraticCurveTo(280, y0 + sag * 2, 566, y0 - 8);
    g.strokeStyle = 'rgba(20,12,40,.9)'; g.lineWidth = 2.4; g.stroke();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14, x = lerp(-6, 566, u);
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + sag * 2) + u * u * (y0 - 8);
      let c = bulbCols[(i + row) % 4];
      if (v && row === 0 && i === 10) c = '#2ee66b';
      const gr = g.createRadialGradient(x, y + 8, 1, x, y + 8, 15);
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.5; g.fillStyle = gr; g.beginPath(); g.arc(x, y + 8, 15, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      line(g, x, y, x, y + 5, '#1a1030', 2);
      circ(g, x, y + 9, 4.6, c);
    }
  }
  /* ground */
  g.fillStyle = grad(g, 0, 408, 0, 500, [[0, '#5b3a63'], [1, '#3a2145']]);
  g.fillRect(0, 408, 560, 92);
  for (let i = 0; i < 8; i++) ell(g, 40 + i * 72, 448 + (i % 2) * 26, 30, 6, 'rgba(255,200,140,.13)');
  /* three stalls */
  stall(g, 22, 262, 152, '#e63946', '#fff3d6');
  stall(g, 204, 252, 156, '#2a9d8f', '#ffe8c9');
  stall(g, 390, 262, 150, '#7b2cbf', '#ffd6ff');
  /* stall 1: noodle sign — difference: NOODLES -> NOODLE5 */
  fillRR(g, 44, 300, 108, 26, 6, '#8a2b2b');
  txt(g, v ? 'NOODLE5' : 'NOODLES', 98, 314, 17, '#ffe9a8');
  for (let i = 0; i < 4; i++) {
    ell(g, 52 + i * 32, 352, 13, 6, '#fff');
    ell(g, 52 + i * 32, 349, 10, 4, '#f4d35e');
    g.beginPath(); g.arc(52 + i * 32, 338, 6, Math.PI * 1.1, Math.PI * 1.9);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.stroke();
  }
  /* vendor with hat — difference: hat colour */
  circ(g, 98, 378, 11, '#f2c49b');
  ell(g, 98, 368, 17, 5, v ? '#06d6a0' : '#e63946');
  fillRR(g, 88, 356, 20, 12, 5, v ? '#06d6a0' : '#e63946');
  fillRR(g, 86, 388, 24, 20, 5, '#4361ee');
  /* stall 2: lantern shop — difference: a lantern goes missing */
  const lants = [[232, 316, '#ef476f'], [268, 306, '#ffd166'], [304, 316, '#4cc9f0'], [340, 306, '#f78c6b'],
                 [250, 356, '#c77dff'], [286, 364, '#06d6a0'], [322, 356, '#ff8fa3']];
  lants.forEach(([x, y, c], i) => {
    if (v && i === 5) return;
    line(g, x, y - 34, x, y - 14, 'rgba(60,35,15,.7)', 1.6);
    lantern(g, x, y, 14, c, true);
  });
  txt(g, 'LANTERNS', 282, 402, 13, '#5e3a1a');
  /* stall 3: fruit — difference: price tag 30 -> 80 */
  const fruitCols = ['#ff8c42', '#e63946', '#ffd166', '#90be6d'];
  for (let pile = 0; pile < 3; pile++) {
    const px = 424 + pile * 42;
    for (let i = 0; i < 6; i++) circ(g, px + (i % 3) * 13 - 13, 352 - Math.floor(i / 3) * 12, 7.5, fruitCols[(pile + i) % 4]);
    fillRR(g, px - 19, 356, 38, 12, 2, '#a86a42');
  }
  fillRR(g, 448, 306, 40, 24, 4, '#fff3d6');
  txt(g, v ? '80' : '30', 468, 319, 17, '#c0392b');
  /* stacked bowls beside stall 3 — difference: one bowl fewer */
  const bowls = v ? 3 : 4;
  for (let i = 0; i < bowls; i++) {
    ell(g, 376, 398 - i * 11, 15, 6, i % 2 ? '#4cc9f0' : '#fff');
    ell(g, 376, 395 - i * 11, 15, 5, i % 2 ? '#3aa8cf' : '#e8e2d4');
  }
  /* cat on a crate — difference: cat missing in twin */
  fillRR(g, 150, 402, 36, 30, 3, '#a86a42');
  line(g, 150, 402, 186, 432, '#7a4a21', 3); line(g, 186, 402, 150, 432, '#7a4a21', 3);
  if (!v) cat(g, 166, 392, 0.9, '#f4a261');
  /* balloon seller bunch — difference: balloon colour */
  line(g, 530, 430, 516, 372, 'rgba(255,255,255,.6)', 1.4);
  line(g, 530, 430, 536, 364, 'rgba(255,255,255,.6)', 1.4);
  line(g, 530, 430, 550, 378, 'rgba(255,255,255,.6)', 1.4);
  ell(g, 514, 354, 15, 18, v ? '#2ee66b' : '#ef476f');
  ell(g, 538, 346, 15, 18, '#ffd166');
  ell(g, 552, 362, 14, 17, '#4cc9f0');
  ell(g, 508, 347, 4.5, 7, 'rgba(255,255,255,.55)', -0.4);
  circ(g, 530, 438, 9, '#c98a5e'); fillRR(g, 520, 446, 20, 26, 6, '#7209b7');
  /* crowd silhouettes */
  for (const [x, y, c, s] of d.crowd) {
    circ(g, x, y, 8 * s, '#2c1a3e');
    fillRR(g, x - 8 * s, y + 7 * s, 16 * s, 24 * s, 7 * s, c);
    circ(g, x, y - 3 * s, 8 * s, '#3a2450');
  }
}

/* ============================================================
   SCENE 3 — The Glasshouse
   ============================================================ */
const glassDecor = (() => {
  const R = mulberry(303);
  return {
    shelfPlants: Array.from({ length: 18 }, (_, i) => [i, R()]),
    floorFlowers: Array.from({ length: 22 }, () => [16 + R() * 528, 452 + R() * 40, 0.7 + R() * 0.6,
      ['#ef476f', '#ffd166', '#c77dff', '#ff8fa3', '#4cc9f0'][Math.floor(R() * 5)]]),
    motes: Array.from({ length: 30 }, () => [R() * 560, R() * 420, 1 + R() * 2]),
  };
})();
function pottedPlant(g, x, y, s, potC, leafC, kind) {
  if (kind === 0) { /* leafy */
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42;
      ell(g, x + Math.cos(a) * 13 * s, y - 14 * s + Math.sin(a) * 13 * s, 12 * s, 5 * s, leafC, a);
    }
  } else if (kind === 1) { /* cactus */
    fillRR(g, x - 6 * s, y - 30 * s, 12 * s, 30 * s, 6 * s, leafC);
    fillRR(g, x - 14 * s, y - 20 * s, 7 * s, 13 * s, 3.5 * s, leafC);
    fillRR(g, x + 7 * s, y - 24 * s, 7 * s, 15 * s, 3.5 * s, leafC);
  } else { /* flowering */
    circ(g, x, y - 16 * s, 13 * s, leafC);
    circ(g, x - 10 * s, y - 9 * s, 9 * s, leafC); circ(g, x + 10 * s, y - 9 * s, 9 * s, leafC);
    for (const [dx, dy] of [[-7, -20], [5, -24], [9, -12], [-3, -11]]) circ(g, x + dx * s, y + dy * s, 3.4 * s, '#ffd166');
  }
  poly(g, [[x - 11 * s, y], [x + 11 * s, y], [x + 8 * s, y + 15 * s], [x - 8 * s, y + 15 * s]], potC);
  fillRR(g, x - 12 * s, y - 3 * s, 24 * s, 6 * s, 2, potC);
}
function drawGlasshouse(g, v, t) {
  const d = glassDecor;
  g.fillStyle = grad(g, 0, 0, 0, 500, [[0, '#bfe8d8'], [0.5, '#e6f4d8'], [1, '#f7ecd2']]);
  g.fillRect(0, 0, 560, 500);
  /* sun rays through glass */
  for (let i = 0; i < 4; i++) {
    poly(g, [[70 + i * 130, 0], [130 + i * 130, 0], [60 + i * 130, 500], [-30 + i * 130, 500]], 'rgba(255,244,190,.20)');
  }
  circ(g, 478, 58, 30, '#fff3b0'); circ(g, 478, 58, 23, '#ffe97a');
  /* glass panes + arched roof */
  g.strokeStyle = 'rgba(90,140,130,.55)'; g.lineWidth = 3;
  for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * 93.3, 500); g.lineTo(i * 93.3, 92); g.stroke(); }
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, 92 + i * 102); g.lineTo(560, 92 + i * 102); g.stroke(); }
  g.beginPath(); g.arc(280, 150, 272, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  g.beginPath(); g.moveTo(280, 18); g.lineTo(280, 92); g.stroke();
  /* hanging planters */
  const hang = [[86, 128, '#e76f51'], [196, 104, '#2a9d8f'], [322, 112, '#e9c46a'], [436, 132, '#9b5de5']];
  hang.forEach(([x, y, c], i) => {
    /* difference: third hanging planter is missing in the twin */
    if (v && i === 2) return;
    line(g, x, 30, x, y - 12, 'rgba(90,70,40,.7)', 2);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (0.15 + k * 0.18);
      g.beginPath(); g.arc(x + Math.cos(a) * 14, y + 8 + Math.sin(a) * 14, 9, 0, Math.PI);
      g.strokeStyle = '#3e8e4f'; g.lineWidth = 3; g.stroke();
      ell(g, x + Math.cos(a) * 22, y + 16 + Math.sin(a) * 16, 6, 3.4, '#57b06a', a);
    }
    poly(g, [[x - 17, y - 12], [x + 17, y - 12], [x + 12, y + 10], [x - 12, y + 10]], c);
    circ(g, x, y - 16, 12, '#4fae62'); circ(g, x - 11, y - 10, 8, '#57b06a'); circ(g, x + 11, y - 10, 8, '#3e8e4f');
  });
  /* shelves of plants */
  const potCols = ['#e76f51', '#2a9d8f', '#e9c46a', '#9b5de5', '#ef476f', '#4361ee'];
  const leafCols = ['#3e8e4f', '#57b06a', '#2f7d5b', '#6abf69'];
  for (let shelf = 0; shelf < 2; shelf++) {
    const sy = 238 + shelf * 96;
    fillRR(g, 26, sy + 16, 508, 9, 3, '#8a5a3b');
    fillRR(g, 40, sy + 25, 8, 34, 2, '#6f452a'); fillRR(g, 512, sy + 25, 8, 34, 2, '#6f452a');
    for (let i = 0; i < 7; i++) {
      const x = 66 + i * 72;
      /* difference: one shelf flowerpot changes colour */
      let pc = potCols[(i + shelf * 2) % 6];
      if (v && shelf === 0 && i === 4) pc = '#ff2e88';
      pottedPlant(g, x, sy, 0.92, pc, leafCols[(i + shelf) % 4], (i + shelf) % 3);
    }
  }
  /* big monstera, left foreground */
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.4;
    const lx = 66 + Math.cos(a) * 52, ly = 420 + Math.sin(a) * 62;
    line(g, 66, 452, lx, ly, '#2f7d5b', 3.4);
    ell(g, lx, ly, 26, 15, i % 2 ? '#2f9e5f' : '#3cb371', a + 0.5);
    ell(g, lx, ly, 15, 8, 'rgba(255,255,255,.14)', a + 0.5);
  }
  poly(g, [[36, 448], [96, 448], [88, 492], [44, 492]], '#c96f4a');
  fillRR(g, 32, 440, 68, 13, 4, '#b35f3c');
  /* watering can — difference: colour */
  g.save(); g.translate(168, 456);
  fillRR(g, -24, -20, 48, 38, 8, v ? '#ef476f' : '#2a9d8f');
  poly(g, [[-24, -8], [-52, -26], [-46, -32], [-22, -18]], v ? '#ef476f' : '#2a9d8f');
  circ(g, -50, -30, 7, v ? '#d6336c' : '#21867a');
  g.beginPath(); g.arc(30, -6, 15, -Math.PI * 0.55, Math.PI * 0.55);
  g.strokeStyle = v ? '#d6336c' : '#21867a'; g.lineWidth = 6; g.stroke();
  g.beginPath(); g.arc(0, -20, 17, Math.PI, Math.PI * 2);
  g.strokeStyle = v ? '#d6336c' : '#21867a'; g.lineWidth = 5; g.stroke();
  g.restore();
  /* sign — difference: arrow flips */
  fillRR(g, 252, 396, 7, 52, 2, '#6f452a');
  fillRR(g, 206, 364, 104, 34, 7, '#fff8ea');
  g.strokeStyle = '#8a5a3b'; g.lineWidth = 3; rr(g, 206, 364, 104, 34, 7); g.stroke();
  txt(g, 'FERNS', 244, 382, 17, '#386641');
  if (!v) poly(g, [[282, 373], [300, 381], [282, 389]], '#e76f51');
  else poly(g, [[300, 373], [282, 381], [300, 389]], '#e76f51');
  /* butterfly — difference: missing in the twin */
  if (!v) {
    const bx = 392 + Math.sin(t * 1.3) * 5, by = 176 + Math.cos(t * 1.7) * 4;
    ell(g, bx - 11, by - 6, 12, 8, '#9b5de5', -0.6); ell(g, bx + 11, by - 6, 12, 8, '#9b5de5', 0.6);
    ell(g, bx - 9, by + 7, 9, 6, '#c77dff', 0.5); ell(g, bx + 9, by + 7, 9, 6, '#c77dff', -0.5);
    ell(g, bx, by, 3.4, 11, '#3c2a4d');
    circ(g, bx - 12, by - 7, 2.6, '#ffd166'); circ(g, bx + 12, by - 7, 2.6, '#ffd166');
  }
  /* bird on a branch — difference: bird colour */
  g.beginPath(); g.moveTo(430, 300); g.quadraticCurveTo(492, 282, 552, 296);
  g.strokeStyle = '#7a4a21'; g.lineWidth = 6; g.stroke();
  for (const [lx, ly] of [[452, 288], [478, 280], [512, 284], [538, 290]]) ell(g, lx, ly, 10, 5, '#57b06a', -0.5);
  bird(g, 494, 272, 1.25, v ? '#ef476f' : '#4cc9f0', true);
  /* mushrooms — difference: one extra in the twin */
  const shrooms = [[348, 470, 1], [376, 478, 0.75], [326, 480, 0.6]];
  if (v) shrooms.push([404, 472, 0.9]);
  for (const [x, y, s] of shrooms) {
    fillRR(g, x - 4 * s, y - 12 * s, 8 * s, 13 * s, 3, '#f2e4c9');
    g.beginPath(); g.arc(x, y - 11 * s, 13 * s, Math.PI, Math.PI * 2); g.fillStyle = '#e63946'; g.fill();
    circ(g, x - 5 * s, y - 17 * s, 2.4 * s, '#fff'); circ(g, x + 4 * s, y - 20 * s, 2 * s, '#fff');
  }
  /* snail — difference: shell colour */
  ell(g, 472, 466, 26, 9, '#a8d5a2');
  circ(g, 494, 456, 7, '#a8d5a2');
  line(g, 497, 450, 502, 440, '#7fb877', 2.4); line(g, 492, 450, 492, 439, '#7fb877', 2.4);
  circ(g, 503, 439, 3, '#386641'); circ(g, 492, 438, 3, '#386641');
  circ(g, 464, 448, 17, v ? '#4cc9f0' : '#f4845f');
  g.beginPath(); g.arc(464, 448, 11, 0, Math.PI * 2); g.strokeStyle = 'rgba(120,50,20,.6)'; g.lineWidth = 2.6; g.stroke();
  g.beginPath(); g.arc(464, 448, 5.5, 0, Math.PI * 2); g.stroke();
  /* thermometer — difference: mercury level */
  fillRR(g, 524, 330, 14, 74, 7, '#fff8ea');
  g.strokeStyle = '#8a5a3b'; g.lineWidth = 2.4; rr(g, 524, 330, 14, 74, 7); g.stroke();
  fillRR(g, 528.5, v ? 374 : 352, 5, v ? 20 : 42, 2.5, '#e63946');
  circ(g, 531, 398, 8, '#e63946');
  /* floor + flowers */
  g.fillStyle = grad(g, 0, 448, 0, 500, [[0, '#d9c39a'], [1, '#c2a878']]);
  g.fillRect(0, 486, 560, 14);
  for (const [x, y, s, c] of d.floorFlowers) if (y > 486) flower(g, x, 500, s * 0.8, c, '#fff3b0');
  for (const [x, y, r] of d.motes) circ(g, x, y + Math.sin(t + x) * 3, r, 'rgba(255,250,210,.65)');
  /* hose coil */
  g.beginPath(); g.arc(116, 292, 20, 0, Math.PI * 2); g.strokeStyle = '#386641'; g.lineWidth = 6; g.stroke();
  g.beginPath(); g.arc(116, 292, 11, 0, Math.PI * 2); g.stroke();
  circ(g, 136, 277, 5, '#e9c46a');
}

/* ============================================================
   SCENE 4 — Snowy Cabin Village
   ============================================================ */
const snowDecor = (() => {
  const R = mulberry(404);
  return {
    stars: Array.from({ length: 80 }, () => [R() * 560, R() * 210, 0.7 + R() * 1.7]),
    flakes: Array.from({ length: 90 }, () => [R() * 560, R() * 500, 1 + R() * 2.4, R() * 6.28]),
    pines: Array.from({ length: 14 }, (_, i) => [12 + i * 40 + R() * 16, 268 + R() * 26, 0.9 + R() * 0.9]),
  };
})();
function cabin(g, x, y, w, h, body, roof, winLit) {
  fillRR(g, x, y, w, h, 4, body);
  for (let i = 1; i < 4; i++) line(g, x + 3, y + i * h / 4, x + w - 3, y + i * h / 4, 'rgba(60,35,15,.35)', 2);
  tri(g, x - 9, y + 4, x + w + 9, y + 4, x + w / 2, y - h * 0.52, roof);
  tri(g, x - 9, y + 4, x + w + 9, y + 4, x + w / 2, y - h * 0.52 + 9, '#ffffff');
  fillRR(g, x + w - 18, y - h * 0.44, 13, 26, 2, '#7a4a3a');
  fillRR(g, x + w / 2 - 10, y + h - 34, 20, 34, 8, '#5b3a29');
  circ(g, x + w / 2, y + h - 26, 5.5, '#2f9e5f');
  circ(g, x + w / 2, y + h - 26, 2.2, '#e63946');
  for (const wx of [x + 10, x + w - 26]) {
    fillRR(g, wx, y + 14, 16, 18, 2, winLit ? '#ffd97a' : '#33415e');
    line(g, wx + 8, y + 14, wx + 8, y + 32, 'rgba(90,60,30,.6)', 1.6);
    line(g, wx, y + 23, wx + 16, y + 23, 'rgba(90,60,30,.6)', 1.6);
    fillRR(g, wx - 2, y + 32, 20, 4, 2, '#fff');
  }
}
function drawSnowVillage(g, v, t) {
  const d = snowDecor;
  g.fillStyle = grad(g, 0, 0, 0, 500, [[0, '#101c44'], [0.45, '#24406e'], [0.72, '#4a6b96'], [1, '#dfeaf5']]);
  g.fillRect(0, 0, 560, 500);
  for (const [x, y, r] of d.stars) circ(g, x, y, r, 'rgba(255,255,255,.9)');
  /* aurora — difference: ribbon colour */
  for (let band = 0; band < 3; band++) {
    g.beginPath();
    for (let x = 0; x <= 560; x += 20) {
      const y = 52 + band * 26 + Math.sin(x / 95 + band * 1.4 + t * 0.25) * 17;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = v
      ? ['rgba(255,120,200,.34)', 'rgba(200,110,255,.26)', 'rgba(255,160,220,.18)'][band]
      : ['rgba(90,255,190,.34)', 'rgba(80,220,255,.26)', 'rgba(150,255,210,.18)'][band];
    g.lineWidth = 17 - band * 3; g.lineCap = 'round'; g.stroke();
  }
  circ(g, 64, 66, 23, '#f4f7ff'); circ(g, 56, 58, 5, 'rgba(180,195,220,.7)'); circ(g, 72, 76, 4, 'rgba(180,195,220,.7)');
  /* far mountains + pine line */
  poly(g, [[0, 300], [90, 196], [170, 272], [260, 182], [350, 268], [440, 200], [560, 282], [560, 340], [0, 340]], '#39507a');
  poly(g, [[72, 216], [90, 196], [108, 216], [96, 210], [88, 220], [80, 210]], '#eaf3ff');
  poly(g, [[240, 204], [260, 182], [282, 204], [268, 198], [258, 210], [248, 198]], '#eaf3ff');
  poly(g, [[422, 220], [440, 200], [458, 220], [446, 214], [438, 224], [430, 214]], '#eaf3ff');
  for (const [x, y, s] of d.pines) pine(g, x, y, s, '#1f4d3a', true);
  /* snow ground */
  g.fillStyle = grad(g, 0, 330, 0, 500, [[0, '#eef5fd'], [1, '#c9dcf2']]);
  g.beginPath(); g.moveTo(0, 348);
  g.quadraticCurveTo(150, 326, 300, 344); g.quadraticCurveTo(450, 360, 560, 340);
  g.lineTo(560, 500); g.lineTo(0, 500); g.closePath(); g.fill();
  /* cabins */
  cabin(g, 36, 300, 104, 78, '#8a5a3b', '#5e3a52', true);
  cabin(g, 228, 288, 116, 88, '#a06a42', '#3a5a7a', true);
  /* difference: right cabin windows go dark */
  cabin(g, 428, 302, 100, 76, '#7d5138', '#6b3a3a', !v);
  /* chimney smoke — difference: one fewer puff */
  const puffs = v ? 2 : 3;
  for (let i = 0; i < puffs; i++) {
    circ(g, 322 + i * 13, 236 - i * 19, 8 + i * 3.4, 'rgba(240,246,255,.88)');
  }
  /* big decorated pine — difference: star missing in twin */
  pine(g, 182, 420, 2.1, '#1f6b4a', true);
  const baubles = ['#e63946', '#ffd166', '#4cc9f0', '#ef476f', '#f78c6b'];
  [[168, 372], [196, 366], [182, 348], [160, 396], [204, 394], [182, 386], [172, 330], [194, 332]]
    .forEach(([x, y], i) => circ(g, x, y, 4.6, baubles[i % 5]));
  if (!v) star4(g, 182, 306, 11, '#ffd166');
  /* gifts under tree */
  fillRR(g, 138, 424, 26, 20, 3, '#e63946'); line(g, 151, 424, 151, 444, '#ffd166', 4);
  fillRR(g, 196, 428, 22, 17, 3, v ? '#e9c46a' : '#4361ee'); line(g, 207, 428, 207, 445, '#fff', 3.4);
  /* snowman — difference: scarf colour */
  circ(g, 478, 464, 26, '#ffffff'); circ(g, 478, 424, 18.5, '#ffffff'); circ(g, 478, 393, 13.5, '#ffffff');
  circ(g, 473, 390, 1.9, '#222'); circ(g, 483, 390, 1.9, '#222');
  tri(g, 478, 394, 478, 398, 496, 396, '#f4842c');
  circ(g, 478, 418, 2.4, '#333'); circ(g, 478, 430, 2.4, '#333');
  fillRR(g, 463, 403, 30, 8, 4, v ? '#2ec4b6' : '#e63946');
  fillRR(g, 484, 409, 8, 20, 3, v ? '#2ec4b6' : '#e63946');
  line(g, 462, 420, 436, 402, '#7a4a21', 3.4); line(g, 494, 420, 518, 406, '#7a4a21', 3.4);
  fillRR(g, 464, 375, 28, 6, 3, '#2b2d42'); fillRR(g, 469, 357, 18, 19, 3, '#2b2d42');
  /* lamp post — difference: lamp off in twin */
  line(g, 368, 448, 368, 368, '#2b2d42', 5);
  fillRR(g, 356, 342, 24, 28, 5, '#2b2d42');
  if (!v) {
    const gr = g.createRadialGradient(368, 356, 2, 368, 356, 46);
    gr.addColorStop(0, 'rgba(255,220,140,.85)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(368, 356, 46, 0, Math.PI * 2); g.fill();
    fillRR(g, 360, 346, 16, 20, 4, '#ffe9a8');
  } else fillRR(g, 360, 346, 16, 20, 4, '#5a6b85');
  tri(g, 352, 344, 384, 344, 368, 330, '#2b2d42'); ell(g, 368, 336, 13, 4, '#fff');
  /* sled + deer */
  g.save(); g.translate(76, 458);
  line(g, -34, 16, 38, 16, '#8a5a3b', 4);
  g.beginPath(); g.arc(40, 10, 8, Math.PI * 0.4, Math.PI * 1.3); g.strokeStyle = '#8a5a3b'; g.lineWidth = 4; g.stroke();
  fillRR(g, -30, 2, 58, 8, 3, '#c0392b');
  fillRR(g, -22, -14, 20, 17, 3, '#2a9d8f'); line(g, -12, -14, -12, 3, '#ffd166', 3.4);
  fillRR(g, 4, -10, 17, 13, 3, '#e9c46a'); line(g, 12, -10, 12, 3, '#e63946', 3);
  g.restore();
  /* deer — difference: missing in twin */
  if (!v) {
    g.save(); g.translate(292, 438);
    ell(g, 0, 0, 24, 13, '#a5714f');
    line(g, 18, -6, 30, -26, '#a5714f', 9);
    ell(g, 34, -30, 10, 7, '#b9835c', 0.4);
    circ(g, 42, -27, 3, '#e63946'); circ(g, 33, -33, 1.8, '#222');
    for (const s of [-1, 1]) {
      line(g, 30, -36, 24 + s * 6, -52, '#7a4a21', 2.6);
      line(g, 27 + s * 3, -45, 20 + s * 8, -50, '#7a4a21', 2.2);
      line(g, 28 + s * 4, -49, 26 + s * 10, -58, '#7a4a21', 2.2);
    }
    for (const lx of [-16, -8, 12, 19]) line(g, lx, 10, lx, 30, '#8a5f3f', 4.4);
    circ(g, -24, -4, 5, '#fff');
    g.restore();
  }
  /* frozen pond */
  ell(g, 150, 478, 96, 17, '#a9cdea');
  ell(g, 150, 476, 84, 13, '#c4def5');
  line(g, 96, 476, 150, 482, 'rgba(255,255,255,.8)', 2);
  line(g, 150, 482, 196, 472, 'rgba(255,255,255,.8)', 2);
  /* falling snow */
  for (const [x, y, r, p] of d.flakes) {
    circ(g, (x + Math.sin(t * 0.9 + p) * 7 + 560) % 560, (y + t * 14) % 500, r, 'rgba(255,255,255,.9)');
  }
}

/* ============================================================
   SCENE 5 — The Great Aquarium
   ============================================================ */
const aquaDecor = (() => {
  const R = mulberry(505);
  return {
    school: Array.from({ length: 16 }, (_, i) => [40 + R() * 480, 60 + R() * 200, 0.4 + R() * 0.45,
      ['#ffd166', '#4cc9f0', '#ff8fa3', '#90e0c0', '#f4a261'][i % 5], R() > 0.5]),
    bubbles: Array.from({ length: 42 }, () => [R() * 560, R() * 500, 1.6 + R() * 4.4, R() * 6.28]),
    pebbles: Array.from({ length: 34 }, () => [R() * 560, 468 + R() * 28, 3 + R() * 7]),
    weed: Array.from({ length: 12 }, (_, i) => [24 + i * 46 + R() * 18, 44 + R() * 56, R() * 6.28]),
  };
})();
function coral(g, x, y, s, c) {
  g.strokeStyle = c; g.lineCap = 'round';
  for (const [dx, h, w] of [[0, 44, 9], [-16, 30, 7], [16, 34, 7], [-26, 18, 6], [27, 20, 6]]) {
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.4 * s, y - h * 0.6 * s, x + dx * s, y - h * s);
    g.lineWidth = w * s; g.stroke();
    circ(g, x + dx * s, y - h * s, w * 0.62 * s, c);
  }
}
function drawAquarium(g, v, t) {
  const d = aquaDecor;
  g.fillStyle = grad(g, 0, 0, 0, 500, [[0, '#1b6ca8'], [0.5, '#14507f'], [1, '#0b3358']]);
  g.fillRect(0, 0, 560, 500);
  /* god rays */
  for (let i = 0; i < 5; i++) {
    poly(g, [[30 + i * 118, 0], [78 + i * 118, 0], [30 + i * 118, 500], [-40 + i * 118, 500]], 'rgba(180,235,255,.10)');
  }
  ell(g, 280, 6, 300, 22, 'rgba(200,240,255,.35)');
  /* distant rock silhouettes */
  poly(g, [[0, 500], [0, 330], [80, 290], [150, 360], [210, 500]], 'rgba(10,45,75,.65)');
  poly(g, [[560, 500], [560, 310], [478, 272], [408, 356], [356, 500]], 'rgba(10,45,75,.65)');
  /* fish school */
  for (const [x, y, s, c, flip] of d.school) {
    fishShape(g, x + Math.sin(t * 0.8 + y) * 6, y + Math.cos(t + x) * 3, s, c, flip, 'rgba(255,255,255,.5)');
  }
  /* big angelfish — difference: body colour */
  fishShape(g, 150 + Math.sin(t * 0.7) * 7, 168, 1.9, v ? '#9b5de5' : '#ffd166', false, v ? '#c77dff' : '#f4842c');
  /* clownfish pair near anemone */
  fishShape(g, 452, 330 + Math.sin(t * 1.6) * 4, 0.85, '#ff8c42', true, '#ffffff');
  /* difference: the baby clownfish is missing in the twin */
  if (!v) fishShape(g, 486, 356 + Math.cos(t * 1.4) * 4, 0.65, '#ff8c42', false, '#ffffff');
  /* turtle — difference: shell spots vanish */
  g.save(); g.translate(392 + Math.sin(t * 0.5) * 8, 132 + Math.cos(t * 0.6) * 5); g.rotate(Math.sin(t * 0.5) * 0.06);
  ell(g, -34, 14, 17, 8, '#5da271', 0.7); ell(g, 30, 16, 17, 8, '#5da271', -0.7);
  ell(g, -30, -14, 15, 7, '#5da271', -0.6);
  ell(g, 0, 0, 42, 27, '#3e8e5a');
  ell(g, 0, -3, 34, 20, '#57b06a');
  if (!v) for (const [sx, sy] of [[-16, -8], [4, -13], [18, -4], [-4, 4], [-22, 5]]) ell(g, sx, sy, 7.5, 5.5, '#2f6b44');
  circ(g, 46, -4, 10, '#6fbf82'); circ(g, 50, -7, 2, '#17304a');
  ell(g, 52, 1, 4, 2.4, '#57b06a');
  g.restore();
  /* jellyfish — difference: one extra in the twin */
  const jellies = [[84, 84, '#ff8fa3'], [262, 62, '#c77dff']];
  if (v) jellies.push([500, 96, '#4cc9f0']);
  for (const [x, y, c] of jellies) {
    const jy = y + Math.sin(t * 1.1 + x) * 5;
    g.globalAlpha = 0.85;
    g.beginPath(); g.arc(x, jy, 19, Math.PI, Math.PI * 2); g.fillStyle = c; g.fill();
    ell(g, x, jy, 19, 6, c);
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(x + i * 7, jy + 3);
      g.quadraticCurveTo(x + i * 7 + Math.sin(t * 2 + i) * 5, jy + 22, x + i * 6, jy + 40);
      g.strokeStyle = c; g.lineWidth = 2.6; g.stroke();
    }
    circ(g, x - 6, jy - 9, 2.6, 'rgba(255,255,255,.8)'); circ(g, x + 7, jy - 6, 2, 'rgba(255,255,255,.8)');
    g.globalAlpha = 1;
  }
  /* sandy floor */
  g.fillStyle = grad(g, 0, 438, 0, 500, [[0, '#e8d8a8'], [1, '#cdb27e']]);
  g.beginPath(); g.moveTo(0, 458);
  g.quadraticCurveTo(150, 436, 300, 452); g.quadraticCurveTo(450, 466, 560, 448);
  g.lineTo(560, 500); g.lineTo(0, 500); g.closePath(); g.fill();
  for (const [x, y, r] of d.pebbles) ell(g, x, y, r, r * 0.55, 'rgba(160,135,90,.7)');
  /* seaweed */
  for (const [x, h, p] of d.weed) {
    g.beginPath(); g.moveTo(x, 486);
    g.quadraticCurveTo(x + Math.sin(t * 1.3 + p) * 12, 486 - h * 0.55, x + Math.sin(t * 1.3 + p + 1) * 16, 486 - h);
    g.strokeStyle = '#2f9e6e'; g.lineWidth = 6; g.lineCap = 'round'; g.stroke();
  }
  /* corals + anemone */
  /* difference: the pink coral turns blue */
  coral(g, 66, 478, 1.15, v ? '#4cc9f0' : '#ff7b8a');
  coral(g, 512, 484, 1.0, '#ff9e5e');
  coral(g, 196, 490, 0.8, '#c77dff');
  for (let i = 0; i < 12; i++) {
    const a = Math.PI + i / 11 * Math.PI;
    line(g, 468, 446, 468 + Math.cos(a) * 22, 446 + Math.sin(a) * 20, '#ff8fa3', 4.4);
    circ(g, 468 + Math.cos(a) * 22, 446 + Math.sin(a) * 20, 3.4, '#ffc2d1');
  }
  /* starfish — difference: colour */
  g.save(); g.translate(300, 472); g.rotate(0.4);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 - Math.PI / 2;
    ell(g, Math.cos(a) * 11, Math.sin(a) * 11, 11, 5.6, v ? '#4cc9f0' : '#ff9e5e', a);
  }
  circ(g, 0, 0, 7.5, v ? '#4cc9f0' : '#ff9e5e');
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; circ(g, Math.cos(a) * 8, Math.sin(a) * 8, 1.7, 'rgba(255,255,255,.85)'); }
  g.restore();
  /* treasure chest — difference: lid open vs shut */
  g.save(); g.translate(118, 452);
  fillRR(g, -36, -6, 72, 34, 5, '#8a5a3b');
  line(g, -36, 6, 36, 6, '#6f452a', 3); line(g, -36, 18, 36, 18, '#6f452a', 3);
  fillRR(g, -7, -8, 14, 38, 3, '#e8b64c');
  if (!v) {
    g.save(); g.translate(-36, -6); g.rotate(-0.85);
    fillRR(g, 0, -20, 72, 20, 9, '#a06a42'); fillRR(g, 29, -20, 14, 20, 3, '#e8b64c');
    g.restore();
    for (const [gx, gy, gc] of [[-20, -14, '#ffd166'], [-4, -19, '#ef476f'], [12, -15, '#4cc9f0'], [24, -11, '#ffd166']]) {
      circ(g, gx, gy, 6.5, gc); star4(g, gx, gy - 6, 4, 'rgba(255,255,255,.9)');
    }
  } else {
    fillRR(g, -36, -26, 72, 21, 9, '#a06a42'); fillRR(g, -7, -26, 14, 21, 3, '#e8b64c');
  }
  circ(g, 0, 8, 6, '#c98f2e'); circ(g, 0, 8, 2.6, '#6f452a');
  g.restore();
  /* octopus — difference: wears a hat in the twin */
  g.save(); g.translate(392, 438);
  for (let i = 0; i < 6; i++) {
    const tx = -30 + i * 12;
    g.beginPath(); g.moveTo(tx, 18);
    g.quadraticCurveTo(tx + Math.sin(t * 2 + i) * 7, 34, tx + (i % 2 ? 9 : -9), 42);
    g.strokeStyle = '#e56b9f'; g.lineWidth = 8; g.lineCap = 'round'; g.stroke();
  }
  g.beginPath(); g.arc(0, 16, 31, Math.PI, Math.PI * 2); g.fillStyle = '#ef7fae'; g.fill();
  ell(g, 0, 16, 31, 9, '#ef7fae');
  circ(g, -11, 2, 5.6, '#fff'); circ(g, 11, 2, 5.6, '#fff');
  circ(g, -11, 3, 3, '#33222e'); circ(g, 11, 3, 3, '#33222e');
  g.beginPath(); g.arc(0, 10, 7, Math.PI * 0.15, Math.PI * 0.85);
  g.strokeStyle = '#a63d68'; g.lineWidth = 2.6; g.stroke();
  circ(g, -20, 10, 4.6, 'rgba(255,150,180,.8)'); circ(g, 20, 10, 4.6, 'rgba(255,150,180,.8)');
  if (v) {
    ell(g, 0, -16, 21, 5.5, '#2b2d42');
    fillRR(g, -12, -38, 24, 23, 4, '#2b2d42');
    fillRR(g, -12, -21, 24, 6, 2, '#e63946');
  }
  g.restore();
  /* seahorse — difference: flips direction */
  g.save(); g.translate(238, 330 + Math.sin(t * 1.2) * 5); g.scale(v ? -1 : 1, 1);
  g.beginPath(); g.arc(0, 6, 17, Math.PI * 0.3, Math.PI * 1.75);
  g.strokeStyle = '#ffb703'; g.lineWidth = 11; g.lineCap = 'round'; g.stroke();
  ell(g, 8, -16, 10, 8, '#ffb703', 0.5);
  fillRR(g, 14, -20, 15, 6, 3, '#fb8500');
  circ(g, 9, -19, 2.2, '#332200');
  tri(g, -4, -24, 4, -34, 8, -22, '#fb8500');
  ell(g, -12, -4, 8, 4.4, 'rgba(251,133,0,.75)', -0.7);
  g.restore();
  /* plaque — difference: tank number */
  fillRR(g, 330, 16, 92, 34, 7, 'rgba(8,40,66,.78)');
  g.strokeStyle = 'rgba(160,220,255,.8)'; g.lineWidth = 2.4; rr(g, 330, 16, 92, 34, 7); g.stroke();
  txt(g, v ? 'TANK 8' : 'TANK 3', 376, 34, 17, '#cfeeff');
  /* bubbles */
  for (const [x, y, r, p] of d.bubbles) {
    const by = ((y - t * 22) % 500 + 500) % 500;
    g.beginPath(); g.arc(x + Math.sin(t * 2 + p) * 3, by, r, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(210,240,255,.75)'; g.lineWidth = 1.4; g.stroke();
    circ(g, x - r * 0.35, by - r * 0.35, r * 0.28, 'rgba(255,255,255,.85)');
  }
}

/* ============================================================
   SCENE 6 — Festival Street
   ============================================================ */
const festDecor = (() => {
  const R = mulberry(606);
  return {
    clouds: Array.from({ length: 6 }, () => [40 + R() * 480, 30 + R() * 90, 0.5 + R() * 0.7]),
    confetti: Array.from({ length: 70 }, () => [R() * 560, R() * 500, R() * 6.28,
      ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b'][Math.floor(R() * 5)]]),
    crowd: Array.from({ length: 13 }, (_, i) => [26 + i * 42 + R() * 14, 458 + R() * 22,
      ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#cdb4db'][i % 6], 0.9 + R() * 0.25]),
  };
})();
function drawFestival(g, v, t) {
  const d = festDecor;
  g.fillStyle = grad(g, 0, 0, 0, 500, [[0, '#7ec8f7'], [0.55, '#bfe6fb'], [1, '#fdf0d5']]);
  g.fillRect(0, 0, 560, 500);
  circ(g, 56, 52, 25, '#ffe97a'); circ(g, 56, 52, 19, '#fff3b0');
  for (const [x, y, s] of d.clouds) cloud(g, x, y, s, 'rgba(255,255,255,.92)');
  /* ferris wheel — difference: one cabin colour */
  g.save(); g.translate(452, 168);
  line(g, 0, 0, -42, 118, '#5e548e', 6); line(g, 0, 0, 42, 118, '#5e548e', 6);
  g.beginPath(); g.arc(0, 0, 86, 0, Math.PI * 2); g.strokeStyle = '#7b6fb8'; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.strokeStyle = 'rgba(123,111,184,.6)'; g.lineWidth = 3; g.stroke();
  const cabCols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#c77dff', '#ff8fa3', '#90be6d'];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * 86, y = Math.sin(a) * 86;
    line(g, 0, 0, x, y, 'rgba(94,84,142,.55)', 2.4);
    let c = cabCols[i];
    if (v && i === 2) c = '#22223b';
    fillRR(g, x - 13, y - 2, 26, 20, 6, c);
    tri(g, x - 15, y - 2, x + 15, y - 2, x, y - 14, c);
    fillRR(g, x - 8, y + 3, 16, 9, 3, 'rgba(255,255,255,.75)');
  }
  circ(g, 0, 0, 11, '#ffd166'); star4(g, 0, 0, 8, '#f4842c');
  g.restore();
  /* buildings */
  const blds = [
    [8, 208, 78, 196, '#f4a261', '#9c4a2f'], [92, 238, 66, 166, '#e9c46a', '#7f5539'],
    [164, 196, 72, 208, '#90be6d', '#386641'], [242, 230, 64, 174, '#f28482', '#843b4d'],
    [312, 252, 60, 152, '#84a8d8', '#33507a'],
  ];
  for (const [x, y, w, h, b, r] of blds) {
    house(g, x, y, w, h, b, r, false);
    fillRR(g, x + 8, y + 44, w - 16, 16, 3, 'rgba(255,255,255,.55)');
    for (let i = 0; i < 4; i++) circ(g, x + 14 + i * (w - 28) / 3, y + 52, 3.4, ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'][i]);
  }
  /* clock on green building — difference: hands */
  clockFace(g, 200, 232, 16, v ? 1.2 : -2.6, v ? -1.57 : 0.6);
  /* bunting strings */
  const buntCols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#c77dff'];
  for (let row = 0; row < 3; row++) {
    const y0 = 92 + row * 52, sag = 52 - row * 6;
    g.beginPath(); g.moveTo(-6, y0);
    g.quadraticCurveTo(280, y0 + sag * 2, 566, y0 - 14);
    g.strokeStyle = 'rgba(70,50,90,.85)'; g.lineWidth = 2.2; g.stroke();
    for (let i = 0; i < 15; i++) {
      const u = (i + 0.5) / 15, x = lerp(-6, 566, u);
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + sag * 2) + u * u * (y0 - 14);
      /* difference: one flag on the top string changes colour */
      let c = buntCols[(i + row * 2) % 6];
      if (v && row === 0 && i === 3) c = '#22223b';
      poly(g, [[x - 11, y], [x + 11, y], [x, y + 24]], c);
    }
  }
  /* banner — difference: year */
  fillRR(g, 168, 128, 224, 42, 9, '#fff8ea');
  g.strokeStyle = '#e63946'; g.lineWidth = 3.4; rr(g, 168, 128, 224, 42, 9); g.stroke();
  txt(g, v ? 'FESTA 2029' : 'FESTA 2026', 280, 150, 27, '#c62f4d');
  star4(g, 188, 149, 8, '#ffd166'); star4(g, 372, 149, 8, '#ffd166');
  /* street */
  g.fillStyle = grad(g, 0, 404, 0, 500, [[0, '#e8c39a'], [1, '#d1a878']]);
  g.fillRect(0, 404, 560, 96);
  for (let i = 0; i < 9; i++) line(g, i * 70, 404, i * 70 - 26, 500, 'rgba(150,105,60,.4)', 3);
  line(g, 0, 452, 560, 452, 'rgba(150,105,60,.35)', 3);
  /* street crowd, behind the performers */
  for (const [x, y, c, s] of d.crowd) {
    if (x > 220 && x < 320) continue;
    circ(g, x, y, 8 * s, '#f2c49b');
    fillRR(g, x - 8 * s, y + 7 * s, 16 * s, 24 * s, 7 * s, c);
  }
  /* ice-cream cart — difference: scoops count */
  g.save(); g.translate(96, 420);
  fillRR(g, -44, -34, 88, 52, 7, '#fff3d6');
  for (let i = 0; i < 6; i++) poly(g, [[-48 + i * 16, -34], [-32 + i * 16, -34], [-36 + i * 16, -58], [-44 + i * 16, -58]], i % 2 ? '#ef476f' : '#fff');
  line(g, 0, -58, 0, -34, '#8a5a3b', 4);
  circ(g, -28, 26, 11, '#5b3a29'); circ(g, 28, 26, 11, '#5b3a29');
  circ(g, -28, 26, 4.5, '#c9a87c'); circ(g, 28, 26, 4.5, '#c9a87c');
  tri(g, -38, 2, -22, 2, -30, 26, '#e0aa6e');
  circ(g, -30, -2, 10, '#ff8fa3');
  circ(g, -30, -15, 8.5, '#fff3d6');
  if (!v) circ(g, -30, -26, 7, '#8a5a3b');
  txt(g, 'GELATO', 14, -8, 13, '#c62f4d');
  g.restore();
  /* juggler — difference: balls in the air */
  g.save(); g.translate(268, 438);
  circ(g, 0, -52, 11, '#8a5a3b');
  ell(g, 0, -62, 15, 5, '#ffd166'); fillRR(g, -9, -74, 18, 13, 5, '#ffd166');
  fillRR(g, -11, -42, 22, 34, 8, '#7209b7');
  line(g, -10, -34, -30, -50, '#7209b7', 7); line(g, 10, -34, 30, -50, '#7209b7', 7);
  circ(g, -32, -52, 5.5, '#8a5a3b'); circ(g, 32, -52, 5.5, '#8a5a3b');
  line(g, -6, -8, -13, 22, '#2b2d42', 8); line(g, 6, -8, 14, 22, '#2b2d42', 8);
  ell(g, -15, 25, 9, 4, '#e63946'); ell(g, 16, 25, 9, 4, '#e63946');
  const balls = v ? 3 : 4;
  const ballPos = [[-32, -78], [-11, -96], [12, -96], [32, -78]];
  const ballCols = ['#ef476f', '#06d6a0', '#ffd166', '#4cc9f0'];
  for (let i = 0; i < balls; i++) {
    const [bx, by] = ballPos[i];
    circ(g, bx, by + Math.sin(t * 3 + i * 1.7) * 4, 8.5, ballCols[i]);
    circ(g, bx - 3, by - 3 + Math.sin(t * 3 + i * 1.7) * 4, 2.6, 'rgba(255,255,255,.8)');
  }
  g.restore();
  /* balloons bunch — difference: one balloon missing */
  const blns = [[392, 356, '#ef476f'], [418, 338, '#ffd166'], [444, 356, '#06d6a0'], [405, 322, '#4cc9f0'], [432, 320, '#c77dff']];
  blns.forEach(([x, y, c], i) => {
    if (v && i === 3) return;
    line(g, 418, 446, x, y + 20, 'rgba(90,70,90,.65)', 1.4);
    ell(g, x, y, 16, 20, c);
    ell(g, x - 5, y - 7, 4.6, 7.5, 'rgba(255,255,255,.6)', -0.4);
    tri(g, x - 4, y + 20, x + 4, y + 20, x, y + 26, c);
  });
  /* difference: balloon seller's shirt */
  circ(g, 418, 452, 9, '#f2c49b'); fillRR(g, 408, 460, 20, 26, 6, v ? '#4361ee' : '#e76f51');
  /* dog with bandana — difference: bandana colour */
  g.save(); g.translate(496, 462);
  ell(g, 0, 0, 24, 13, '#e8c39a');
  circ(g, 24, -12, 11, '#e8c39a');
  ell(g, 18, -20, 5.5, 10, '#b07d4f', 0.5);
  circ(g, 28, -14, 1.9, '#222'); circ(g, 34, -9, 3, '#333');
  poly(g, [[12, -8], [28, -6], [19, 6]], v ? '#06d6a0' : '#e63946');
  for (const lx of [-16, -7, 12, 20]) line(g, lx, 10, lx, 26, '#d9ae7e', 5.4);
  g.beginPath(); g.arc(-26, -8, 11, Math.PI * 0.7, Math.PI * 1.6);
  g.strokeStyle = '#e8c39a'; g.lineWidth = 5.4; g.stroke();
  circ(g, -8, -4, 6.5, '#b07d4f');
  g.restore();
  /* popcorn stand sign pole */
  fillRR(g, 168, 392, 6, 62, 2, '#8a5a3b');
  /* difference: popcorn sign colour */
  fillRR(g, 132, 356, 78, 38, 7, v ? '#2a9d8f' : '#e63946');
  txt(g, 'POP!', 171, 368, 16, '#fff');
  txt(g, 'CORN', 171, 384, 13, '#ffe9a8');
  /* confetti (crowd is drawn earlier, behind the performers) */
  for (const [x, y, p, c] of d.confetti) {
    const cy = ((y + t * 26) % 500);
    g.save(); g.translate(x + Math.sin(t * 2 + p) * 6, cy); g.rotate(p + t * 2.4);
    g.fillStyle = c; g.fillRect(-3.4, -1.8, 6.8, 3.6); g.restore();
  }
}

/* ============================================================
   Scene registry: differences are panel-local (560 x 500).
   ============================================================ */
const SCENES = [
  { name: 'Dawn Harbour', sub: 'Picture 1 · gentle warm-up', time: 150, draw: drawHarbour, diffs: [
    { x: 438, y: 118, r: 46, label: 'the sun shrank' },
    { x: 186, y: 84, r: 32, label: 'an extra gull' },
    { x: 94, y: 144, r: 30, label: 'the lighthouse flag' },
    { x: 313, y: 220, r: 32, label: 'the clock hands' },
    { x: 226, y: 357, r: 44, label: 'the pier number' },
    { x: 336, y: 378, r: 56, label: 'the sail colours' },
    { x: 144, y: 422, r: 30, label: 'a barrel changed colour' },
    { x: 472, y: 448, r: 48, label: 'the little rowboat' },
  ] },
  { name: 'Lantern Night Market', sub: 'Picture 2 · mind the crowds', time: 140, draw: drawMarket, diffs: [
    { x: 492, y: 62, r: 40, label: 'the moon filled in' },
    { x: 402, y: 137, r: 30, label: 'a green bulb' },
    { x: 98, y: 313, r: 48, label: 'the noodle sign' },
    { x: 98, y: 364, r: 32, label: "the vendor's hat" },
    { x: 286, y: 364, r: 34, label: 'a missing lantern' },
    { x: 468, y: 318, r: 36, label: 'the fruit price' },
    { x: 376, y: 382, r: 36, label: 'the stack of bowls' },
    { x: 166, y: 392, r: 38, label: 'the market cat' },
    { x: 514, y: 354, r: 36, label: 'a balloon colour' },
  ] },
  { name: 'The Glasshouse', sub: 'Picture 3 · among the ferns', time: 135, draw: drawGlasshouse, diffs: [
    { x: 322, y: 112, r: 44, label: 'a hanging planter' },
    { x: 354, y: 238, r: 36, label: 'a flowerpot colour' },
    { x: 392, y: 176, r: 38, label: 'the butterfly' },
    { x: 494, y: 272, r: 36, label: 'the little bird' },
    { x: 168, y: 450, r: 50, label: 'the watering can' },
    { x: 291, y: 381, r: 32, label: 'the fern arrow' },
    { x: 404, y: 466, r: 34, label: 'an extra mushroom' },
    { x: 464, y: 448, r: 34, label: "the snail's shell" },
    { x: 531, y: 372, r: 38, label: 'the thermometer' },
  ] },
  { name: 'Snowy Cabin Village', sub: 'Picture 4 · wrap up warm', time: 125, draw: drawSnowVillage, diffs: [
    { x: 300, y: 66, r: 66, label: 'the aurora colour' },
    { x: 330, y: 220, r: 46, label: 'the chimney smoke' },
    { x: 478, y: 326, r: 58, label: 'the dark cabin windows' },
    { x: 182, y: 306, r: 32, label: 'the tree-top star' },
    { x: 207, y: 436, r: 32, label: 'a gift wrap colour' },
    { x: 368, y: 356, r: 36, label: 'the lamp went out' },
    { x: 300, y: 420, r: 54, label: 'the deer' },
    { x: 478, y: 409, r: 34, label: "the snowman's scarf" },
  ] },
  { name: 'The Great Aquarium', sub: 'Picture 5 · hold your breath', time: 115, draw: drawAquarium, diffs: [
    { x: 376, y: 34, r: 50, label: 'the tank number' },
    { x: 150, y: 168, r: 54, label: 'the angelfish colour' },
    { x: 392, y: 132, r: 54, label: "the turtle's spots" },
    { x: 500, y: 96, r: 42, label: 'an extra jellyfish' },
    { x: 238, y: 330, r: 40, label: 'the seahorse turned' },
    { x: 118, y: 440, r: 52, label: 'the treasure chest lid' },
    { x: 300, y: 472, r: 34, label: 'the starfish colour' },
    { x: 392, y: 424, r: 52, label: "the octopus's hat" },
    { x: 486, y: 356, r: 36, label: 'the baby clownfish' },
    { x: 66, y: 448, r: 42, label: 'the pink coral' },
  ] },
  { name: 'Festival Street', sub: 'Picture 6 · the grand finale', time: 105, draw: drawFestival, diffs: [
    { x: 280, y: 149, r: 62, label: 'the festival year' },
    { x: 200, y: 232, r: 34, label: 'the tower clock' },
    { x: 127, y: 140, r: 34, label: 'a bunting flag' },
    { x: 435, y: 258, r: 40, label: 'a ferris cabin' },
    { x: 66, y: 396, r: 40, label: 'the gelato scoops' },
    { x: 268, y: 356, r: 46, label: "the juggler's balls" },
    { x: 405, y: 322, r: 36, label: 'a missing balloon' },
    { x: 171, y: 375, r: 44, label: 'the popcorn sign' },
    { x: 418, y: 452, r: 34, label: 'the balloon seller' },
    { x: 512, y: 454, r: 40, label: "the dog's bandana" },
  ] },
];

/* ============================================================
   Audio — everything synthesized with WebAudio
   ============================================================ */
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gn.gain.setValueAtTime(0.0001, t0);
  gn.gain.exponentialRampToValueAtTime(vol || 0.16, t0 + 0.015);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn); gn.connect(ac.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.10); },
  found(streak) {
    const base = 523 * Math.pow(1.059, Math.min(streak, 8));
    tone(base, 0.16, 'sine', 0.18); tone(base * 1.25, 0.18, 'sine', 0.18, 0.07);
    tone(base * 1.5, 0.26, 'sine', 0.20, 0.14); tone(base * 2, 0.3, 'triangle', 0.10, 0.2);
  },
  wrong() { tone(160, 0.22, 'sawtooth', 0.10, 0, 110); tone(120, 0.24, 'square', 0.05, 0.02, 90); },
  hint() { tone(1180, 0.3, 'sine', 0.10, 0, 1760); tone(1560, 0.34, 'sine', 0.08, 0.1, 2090); },
  tick() { tone(980, 0.05, 'square', 0.045); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.14, i * 0.17)); },
};

/* ============================================================
   Game state
   ============================================================ */
const PANEL_W = 560, PANEL_H = 500;
const PANELS = [
  { x: 36, y: 118, label: 'PICTURE A' },
  { x: 684, y: 118, label: 'PICTURE B' },
];
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SHOT_SEED = parseInt(params.get('seed') || '7', 10) || 7;

const G = {
  screen: 'title',           // title | levels | play | win | complete | timeout
  level: 0,
  found: new Set(),
  score: 0, levelScore: 0, streak: 0, bestStreak: 0,
  wrong: 0, hintsLeft: 3, hintsUsed: 0,
  timeLeft: 0, timeTotal: 0, paused: false,
  message: '', messageUntil: 0,
  marks: [],                 // {x,y,side,at,kind} transient fx
  hintAt: -1, hintIdx: -1,
  shakeUntil: 0, shakeSide: 0,
  lastTickSec: -1,
  stars: [0, 0, 0, 0, 0, 0],
  winInfo: null,
  mouse: { x: -99, y: -99 },
  buttons: [],
  t: 0,
};
try {
  const saved = JSON.parse(localStorage.getItem('double-take-atelier-v1') || 'null');
  if (saved && Array.isArray(saved.stars)) G.stars = saved.stars.slice(0, 6);
} catch (e) { /* fresh start */ }
function saveProgress() {
  try { localStorage.setItem('double-take-atelier-v1', JSON.stringify({ stars: G.stars })); } catch (e) { /* private mode */ }
}

function startLevel(i, keepScore) {
  G.level = i;
  G.found = new Set();
  G.streak = 0; G.bestStreak = 0; G.wrong = 0;
  G.hintsLeft = 3; G.hintsUsed = 0;
  G.levelScore = 0;
  if (!keepScore) G.score = 0;
  G.timeTotal = SCENES[i].time;
  G.timeLeft = G.timeTotal;
  G.paused = false; G.marks = []; G.hintAt = -1; G.hintIdx = -1; G.lastTickSec = -1;
  G.screen = 'play';
  say(SCENES[i].name + ' — find ' + SCENES[i].diffs.length + ' differences!', 2.6);
}
function say(msg, secs) { G.message = msg; G.messageUntil = G.t + (secs || 2.2); }

function foundCount() { return G.found.size; }
function remaining() { return SCENES[G.level].diffs.length - G.found.size; }

function clickPanel(side, lx, ly) {
  if (G.screen !== 'play' || G.paused) return;
  const scene = SCENES[G.level];
  let best = -1, bestDist = 1e9;
  scene.diffs.forEach((df, i) => {
    if (G.found.has(i)) return;
    const dist = Math.hypot(lx - df.x, ly - df.y);
    if (dist <= df.r && dist < bestDist) { best = i; bestDist = dist; }
  });
  if (best >= 0) {
    G.found.add(best);
    G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
    const pts = 100 + (G.streak - 1) * 25;
    G.score += pts; G.levelScore += pts;
    const df = scene.diffs[best];
    G.marks.push({ x: df.x, y: df.y, at: G.t, kind: 'ring' });
    sfx.found(G.streak);
    if (remaining() === 0) { winLevel(); return; }
    say('Found it — ' + df.label + '!  +' + pts + (G.streak >= 3 ? '  ·  streak x' + G.streak : '') +
        '  ·  ' + remaining() + ' to go', 2.4);
  } else {
    G.wrong++; G.streak = 0;
    G.score = Math.max(0, G.score - 25);
    G.levelScore = Math.max(0, G.levelScore - 25);
    G.timeLeft = Math.max(0, G.timeLeft - 5);
    G.shakeUntil = G.t + 0.32; G.shakeSide = side;
    G.marks.push({ x: lx, y: ly, side, at: G.t, kind: 'x' });
    sfx.wrong();
    say('Not there — minus 5 seconds. Keep looking…', 1.8);
    if (G.timeLeft <= 0) timeoutLevel();
  }
}
function useHint() {
  if (G.screen !== 'play' || G.paused || G.hintsLeft <= 0) return;
  const scene = SCENES[G.level];
  const open = scene.diffs.map((_, i) => i).filter(i => !G.found.has(i));
  if (!open.length) return;
  G.hintsLeft--; G.hintsUsed++;
  G.score = Math.max(0, G.score - 50);
  G.levelScore = Math.max(0, G.levelScore - 50);
  G.hintIdx = open[Math.floor(Math.random() * open.length)];
  G.hintAt = G.t;
  sfx.hint();
  say('Hint: look inside the dashed circle (−50 pts)', 2.4);
}
function winLevel() {
  const timeBonus = Math.round(G.timeLeft) * 10;
  G.score += timeBonus; G.levelScore += timeBonus;
  const frac = G.timeLeft / G.timeTotal;
  let stars = 1;
  if (G.wrong <= 3 && G.hintsUsed <= 1) stars = 2;
  if (G.wrong === 0 && G.hintsUsed === 0 && frac > 0.25) stars = 3;
  else if (G.wrong <= 1 && G.hintsUsed === 0 && frac > 0.45) stars = 3;
  G.stars[G.level] = Math.max(G.stars[G.level], stars);
  saveProgress();
  G.winInfo = { stars, timeBonus, timeLeft: Math.ceil(G.timeLeft), score: G.levelScore, wrong: G.wrong, hints: G.hintsUsed, streak: G.bestStreak };
  G.screen = G.level === SCENES.length - 1 ? 'complete' : 'win';
  sfx.win();
}
function timeoutLevel() {
  G.screen = 'timeout';
  sfx.lose();
}

/* ============================================================
   Rendering — play screen
   ============================================================ */
function bgFill() {
  ctx.fillStyle = grad(ctx, 0, 0, 0, H, [[0, '#2a1b4d'], [0.6, '#1d1338'], [1, '#150d2b']]);
  ctx.fillRect(0, 0, W, H);
  const R = mulberry(99);
  for (let i = 0; i < 60; i++) {
    circ(ctx, R() * W, R() * H, 0.8 + R() * 1.4, 'rgba(255,255,255,' + (0.05 + R() * 0.16) + ')');
  }
}
function button(x, y, w, h, label, action, opts) {
  opts = opts || {};
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const c1 = opts.primary ? '#ffb703' : (hover ? '#4a3577' : '#38265c');
  const c2 = opts.primary ? '#fb8500' : (hover ? '#3d2b66' : '#2c1e4a');
  ctx.fillStyle = grad(ctx, x, y, x, y + h, [[0, c1], [1, c2]]);
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = opts.primary ? 'rgba(255,240,200,.9)' : 'rgba(200,180,255,.45)';
  ctx.lineWidth = 1.6; rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  txt(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.primary ? '#4a2a00' : '#f3edff');
  G.buttons.push({ x, y, w, h, action });
}
function drawPanel(side, t) {
  const p = PANELS[side];
  const scene = SCENES[G.level];
  let ox = 0;
  if (G.t < G.shakeUntil && G.shakeSide === side) ox = Math.sin((G.shakeUntil - G.t) * 55) * 5;
  ctx.save();
  ctx.translate(ox, 0);
  /* frame + shadow */
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  fillRR(ctx, p.x - 6, p.y - 6, PANEL_W + 12, PANEL_H + 12, 14, '#f7f2e4');
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.save();
  rr(ctx, p.x, p.y, PANEL_W, PANEL_H, 9); ctx.clip();
  ctx.translate(p.x, p.y);
  scene.draw(ctx, side, t);
  /* hint circle */
  if (G.hintIdx >= 0 && G.t - G.hintAt < 2.6 && !G.found.has(G.hintIdx)) {
    const df = scene.diffs[G.hintIdx];
    const pulse = 1 + Math.sin((G.t - G.hintAt) * 7) * 0.1;
    ctx.beginPath(); ctx.arc(df.x, df.y, (df.r + 26) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,214,64,.95)'; ctx.lineWidth = 4;
    ctx.setLineDash([12, 9]); ctx.lineDashOffset = -(G.t - G.hintAt) * 40; ctx.stroke();
    ctx.setLineDash([]);
  }
  /* found rings on BOTH panels */
  for (const i of G.found) {
    const df = scene.diffs[i];
    const ringR = Math.max(24, df.r * 0.78);
    ctx.beginPath(); ctx.arc(df.x, df.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.beginPath(); ctx.arc(df.x, df.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff2e7e'; ctx.lineWidth = 4.4; ctx.stroke();
    const bx = df.x + ringR * 0.72, by = df.y - ringR * 0.72;
    circ(ctx, bx, by, 12, '#06d6a0');
    ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.stroke();
    line(ctx, bx - 5, by + 0.5, bx - 1.4, by + 4.6, '#fff', 3.2);
    line(ctx, bx - 1.4, by + 4.6, bx + 5.6, by - 4.6, '#fff', 3.2);
  }
  /* transient fx */
  for (const m of G.marks) {
    const age = G.t - m.at;
    if (m.kind === 'ring' && age < 0.7) {
      const df = m;
      ctx.beginPath(); ctx.arc(df.x, df.y, 20 + age * 90, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(6,214,160,' + (0.85 * (1 - age / 0.7)) + ')'; ctx.lineWidth = 5; ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + age * 3;
        star4(ctx, df.x + Math.cos(a) * (26 + age * 70), df.y + Math.sin(a) * (26 + age * 70), 6, 'rgba(255,214,64,' + (1 - age / 0.7) + ')');
      }
    }
    if (m.kind === 'x' && m.side === side && age < 0.8) {
      ctx.globalAlpha = 1 - age / 0.8;
      circ(ctx, m.x, m.y, 17, 'rgba(230,57,70,.92)');
      line(ctx, m.x - 8, m.y - 8, m.x + 8, m.y + 8, '#fff', 4.4);
      line(ctx, m.x + 8, m.y - 8, m.x - 8, m.y + 8, '#fff', 4.4);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  /* label chip */
  fillRR(ctx, p.x + 12, p.y + 10, 104, 27, 13, 'rgba(24,14,48,.78)');
  txt(ctx, p.label, p.x + 64, p.y + 24, 14.5, '#ffe9a8');
  ctx.restore();
}
function drawMagnifier(t) {
  if (G.screen !== 'play' || G.paused || SHOT) return;
  const { x: mx, y: my } = G.mouse;
  for (let side = 0; side < 2; side++) {
    const p = PANELS[side];
    if (mx < p.x || mx > p.x + PANEL_W || my < p.y || my > p.y + PANEL_H) continue;
    const lx = mx - p.x, ly = my - p.y, R = 74, zoom = 1.9;
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#fff'; ctx.fillRect(mx - R, my - R, R * 2, R * 2);
    ctx.translate(mx, my); ctx.scale(zoom, zoom); ctx.translate(-lx, -ly);
    SCENES[G.level].draw(ctx, side, t);
    ctx.restore();
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.arc(mx, my, R + 3, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
    line(ctx, mx + R * 0.72, my + R * 0.72, mx + R * 0.72 + 30, my + R * 0.72 + 30, '#8a5a3b', 11);
    circ(ctx, mx, my, 3.4, 'rgba(255,46,126,.95)');
    return;
  }
}
function drawHUD() {
  const scene = SCENES[G.level];
  /* top bar */
  ctx.fillStyle = grad(ctx, 0, 0, 0, 86, [[0, 'rgba(52,34,92,.96)'], [1, 'rgba(38,24,70,.96)']]);
  rr(ctx, 24, 14, W - 48, 74, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(200,180,255,.35)'; ctx.lineWidth = 1.6; rr(ctx, 24, 14, W - 48, 74, 16); ctx.stroke();
  txt(ctx, 'DOUBLE TAKE', 132, 38, 21, '#ffd166', 'center', 900);
  txt(ctx, 'A T E L I E R', 132, 63, 12.5, '#cdbcf5', 'center', 700);
  line(ctx, 232, 26, 232, 76, 'rgba(200,180,255,.35)', 1.6);
  txt(ctx, 'Picture ' + (G.level + 1) + ' of ' + SCENES.length, 330, 36, 13.5, '#b8a6e8');
  txt(ctx, scene.name, 330, 62, 20, '#ffffff', 'center', 900);
  /* found counter — big and central */
  const total = scene.diffs.length;
  fillRR(ctx, 452, 24, 376, 54, 27, '#170f30');
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.4; rr(ctx, 452, 24, 376, 54, 27); ctx.stroke();
  txt(ctx, 'FOUND  ' + foundCount() + ' / ' + total, 572, 52, 27, '#ffffff', 'center', 900);
  fillRR(ctx, 682, 33, 132, 36, 18, remaining() > 0 ? '#ff2e7e' : '#06d6a0');
  txt(ctx, remaining() + ' LEFT', 748, 52, 21, '#ffffff', 'center', 900);
  /* dots */
  for (let i = 0; i < total; i++) {
    circ(ctx, 640 - (total - 1) * 9 + i * 18, 100, 5.4, i < foundCount() ? '#06d6a0' : 'rgba(255,255,255,.28)');
  }
  /* score / streak */
  txt(ctx, 'SCORE', 884, 34, 12.5, '#b8a6e8');
  txt(ctx, String(G.score), 884, 62, 25, '#ffd166', 'center', 900);
  txt(ctx, 'STREAK', 978, 34, 12.5, '#b8a6e8');
  txt(ctx, G.streak >= 2 ? 'x' + G.streak + ' 🔥' : '—', 978, 62, 22, G.streak >= 2 ? '#ff9e5e' : '#8d7fc0', 'center', 900);
  /* timer */
  const secs = Math.max(0, Math.ceil(G.timeLeft));
  const frac = clamp(G.timeLeft / G.timeTotal, 0, 1);
  txt(ctx, 'TIME', 1092, 34, 12.5, '#b8a6e8');
  txt(ctx, Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), 1092, 62, 25,
      secs <= 15 ? '#ff5d73' : '#ffffff', 'center', 900);
  fillRR(ctx, 1140, 30, 96, 42, 10, 'rgba(255,255,255,.10)');
  fillRR(ctx, 1144, 34, 88 * frac, 34, 8, frac > 0.35 ? '#06d6a0' : (frac > 0.15 ? '#ffb703' : '#ff5d73'));
  /* bottom bar: message + buttons */
  fillRR(ctx, 24, 636, W - 48, 68, 16, 'rgba(38,24,70,.92)');
  ctx.strokeStyle = 'rgba(200,180,255,.3)'; ctx.lineWidth = 1.6; rr(ctx, 24, 636, W - 48, 68, 16); ctx.stroke();
  const msg = G.t < G.messageUntil ? G.message
    : 'Click a difference in either picture — hover to magnify. Wrong clicks cost 5 seconds!';
  txt(ctx, msg, 44, 671, 18.5, '#f3edff', 'left', 700);
  button(772, 650, 128, 40, '💡 Hint (' + G.hintsLeft + ')', useHint, { size: 16 });
  button(910, 650, 104, 40, G.paused ? '▶ Resume' : '⏸ Pause', togglePause, { size: 16 });
  button(1024, 650, 104, 40, '↻ Restart', () => startLevel(G.level, true), { size: 16 });
  button(1138, 650, 104, 40, '☰ Menu', () => { G.screen = 'levels'; sfx.click(); }, { size: 16 });
}
function togglePause() {
  if (G.screen !== 'play') return;
  G.paused = !G.paused; sfx.click();
}
function drawPlay(t) {
  bgFill();
  drawPanel(0, t);
  drawPanel(1, t);
  /* centre divider badge */
  circ(ctx, 640, 368, 30, '#ffb703');
  ctx.beginPath(); ctx.arc(640, 368, 30, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3.4; ctx.stroke();
  txt(ctx, 'vs', 640, 369, 24, '#5b3400', 'center', 900);
  drawHUD();
  drawMagnifier(t);
  if (G.paused) {
    ctx.fillStyle = 'rgba(14,8,32,.72)'; ctx.fillRect(0, 0, W, H);
    fillRR(ctx, 440, 238, 400, 244, 20, '#2c1e4a');
    ctx.strokeStyle = 'rgba(200,180,255,.5)'; ctx.lineWidth = 2; rr(ctx, 440, 238, 400, 244, 20); ctx.stroke();
    txt(ctx, '⏸  Paused', 640, 292, 38, '#ffffff', 'center', 900);
    txt(ctx, 'The twins are waiting for you.', 640, 334, 17, '#cdbcf5');
    button(520, 362, 240, 48, '▶  Keep looking', togglePause, { primary: true, size: 19 });
    button(520, 422, 240, 44, '☰  Picture menu', () => { G.paused = false; G.screen = 'levels'; }, { size: 17 });
  }
}

/* ============================================================
   Rendering — title, picture menu, win / timeout / complete
   ============================================================ */
function drawMiniScene(sceneIdx, variant, x, y, w, h, t, rings) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  fillRR(ctx, x - 5, y - 5, w + 10, h + 10, 12, '#f7f2e4');
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  rr(ctx, x, y, w, h, 8); ctx.clip();
  ctx.translate(x, y); ctx.scale(w / PANEL_W, h / PANEL_H);
  SCENES[sceneIdx].draw(ctx, variant, t);
  if (rings) {
    for (const i of rings) {
      const df = SCENES[sceneIdx].diffs[i];
      ctx.beginPath(); ctx.arc(df.x, df.y, Math.max(26, df.r * 0.8), 0, Math.PI * 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.stroke();
      ctx.beginPath(); ctx.arc(df.x, df.y, Math.max(26, df.r * 0.8), 0, Math.PI * 2);
      ctx.strokeStyle = '#ff2e7e'; ctx.lineWidth = 5.4; ctx.stroke();
    }
  }
  ctx.restore();
}
function drawStars(cx, cy, n, size, gap) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * gap;
    star4(ctx, x, cy, size, i < n ? '#ffd166' : 'rgba(255,255,255,.22)');
    if (i < n) star4(ctx, x, cy, size * 0.55, '#fff3b0');
  }
}
function drawTitle(t) {
  bgFill();
  txt(ctx, '✦  THE TWIN-PICTURE ATELIER PRESENTS  ✦', 640, 52, 16, '#b8a6e8', 'center', 700);
  txt(ctx, 'DOUBLE TAKE', 640, 112, 76, '#ffd166', 'center', 900);
  txt(ctx, 'S P O T   T H E   D I F F E R E N C E', 640, 160, 24, '#ffffff', 'center', 900);
  /* twin preview with two rings already found */
  drawMiniScene(1, 0, 120, 196, 448, 400, t, [0, 4]);
  drawMiniScene(1, 1, 712, 196, 448, 400, t, [0, 4]);
  circ(ctx, 640, 396, 27, '#ffb703');
  ctx.beginPath(); ctx.arc(640, 396, 27, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3.2; ctx.stroke();
  txt(ctx, 'vs', 640, 397, 21, '#5b3400', 'center', 900);
  fillRR(ctx, 452, 608, 376, 40, 20, '#170f30');
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.2; rr(ctx, 452, 608, 376, 40, 20); ctx.stroke();
  txt(ctx, 'FOUND 2 / 9   ·   7 LEFT', 640, 629, 20, '#ffffff', 'center', 900);
  button(470, 656, 160, 46, '▶  Play', () => { sfx.click(); startLevel(0, false); }, { primary: true, size: 20 });
  button(650, 656, 160, 46, '🖼  Pictures', () => { sfx.click(); G.screen = 'levels'; }, { size: 18 });
  txt(ctx, 'Six twin pictures · 8–10 sneaky differences each · click either picture · hover magnifies · H = hint',
      640, 179, 15, '#cdbcf5');
}
function drawLevels(t) {
  bgFill();
  txt(ctx, 'Choose a twin picture', 640, 58, 42, '#ffffff', 'center', 900);
  txt(ctx, 'Every picture hides its differences in plain sight. Earn up to ★★★ on each.',
      640, 94, 17, '#cdbcf5');
  const cw = 368, ch = 238, gx = 34, gy = 26, x0 = (W - cw * 3 - gx * 2) / 2, y0 = 122;
  SCENES.forEach((scene, i) => {
    const x = x0 + (i % 3) * (cw + gx), y = y0 + Math.floor(i / 3) * (ch + gy);
    const hover = G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + ch;
    fillRR(ctx, x, y, cw, ch, 16, hover ? '#3d2b66' : '#2c1e4a');
    ctx.strokeStyle = hover ? '#ffb703' : 'rgba(200,180,255,.4)';
    ctx.lineWidth = hover ? 3 : 1.8; rr(ctx, x, y, cw, ch, 16); ctx.stroke();
    drawMiniScene(i, 0, x + 16, y + 14, 160, 143, t, null);
    drawMiniScene(i, 1, x + 192, y + 14, 160, 143, t, null);
    txt(ctx, (i + 1) + '. ' + scene.name, x + 18, y + 186, 18.5, '#ffffff', 'left', 900);
    txt(ctx, scene.diffs.length + ' differences · ' + Math.floor(scene.time / 60) + ':' +
        String(scene.time % 60).padStart(2, '0'), x + 18, y + 214, 15.5, '#b8a6e8', 'left', 700);
    drawStars(x + cw - 56, y + 202, G.stars[i], 13, 32);
    G.buttons.push({ x, y, w: cw, h: ch, action: () => { sfx.click(); startLevel(i, false); } });
  });
  button(560, 656, 160, 44, '←  Title', () => { sfx.click(); G.screen = 'title'; }, { size: 17 });
}
function overlayCard(w, h) {
  ctx.fillStyle = 'rgba(14,8,32,.66)'; ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  fillRR(ctx, x, y, w, h, 22, '#2c1e4a');
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.6; rr(ctx, x, y, w, h, 22); ctx.stroke();
  return [x, y];
}
function confettiRain(t, n) {
  const R = mulberry(1234);
  const cols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#c77dff'];
  for (let i = 0; i < n; i++) {
    const x = R() * W, speed = 40 + R() * 70, y = ((R() * H + t * speed) % (H + 30)) - 15;
    ctx.save(); ctx.translate(x + Math.sin(t * 2 + i) * 8, y); ctx.rotate(R() * 6.28 + t * 2);
    ctx.fillStyle = cols[i % 6]; ctx.fillRect(-5, -2.6, 10, 5.2); ctx.restore();
  }
}
function drawWin(t) {
  drawPlay(t);
  const info = G.winInfo || { stars: 3, timeBonus: 640, timeLeft: 64, score: 1480, wrong: 0, hints: 0, streak: 8 };
  confettiRain(t, 90);
  const [x, y] = overlayCard(560, 430);
  txt(ctx, '🎉  Picture complete!', 640, y + 56, 38, '#ffffff', 'center', 900);
  txt(ctx, SCENES[G.level].name + ' — every difference found', 640, y + 94, 17, '#cdbcf5');
  drawStars(640, y + 148, info.stars, 34, 84);
  const rows = [
    ['Time to spare', info.timeLeft + 's  (+' + info.timeBonus + ' bonus)'],
    ['Best streak', 'x' + info.streak],
    ['Wrong clicks', String(info.wrong)],
    ['Hints used', String(info.hints)],
    ['Picture score', String(info.score)],
    ['Total score', String(G.score)],
  ];
  rows.forEach(([k, val], i) => {
    const ry = y + 196 + i * 27;
    txt(ctx, k, x + 92, ry, 16.5, '#b8a6e8', 'left', 700);
    txt(ctx, val, x + 468, ry, 16.5, '#ffffff', 'right', 900);
  });
  if (G.level < SCENES.length - 1) {
    button(x + 56, y + 366, 210, 46, 'Next picture  →', () => { sfx.click(); startLevel(G.level + 1, true); }, { primary: true, size: 18 });
  }
  button(x + 286, y + 366, 104, 46, '↻ Replay', () => { sfx.click(); startLevel(G.level, true); }, { size: 16 });
  button(x + 404, y + 366, 104, 46, '☰ Menu', () => { sfx.click(); G.screen = 'levels'; }, { size: 16 });
}
function drawComplete(t) {
  drawPlay(t);
  confettiRain(t, 140);
  const [x, y] = overlayCard(620, 452);
  txt(ctx, '🏆  Master of the Double Take!', 640, y + 58, 36, '#ffd166', 'center', 900);
  txt(ctx, 'All six twin pictures solved. The atelier bows to your eyes.', 640, y + 98, 17, '#cdbcf5');
  const totalStars = G.stars.reduce((a, b) => a + b, 0);
  drawStars(640, y + 150, Math.min(3, Math.round(totalStars / 6)), 32, 80);
  txt(ctx, totalStars + ' of 18 stars collected', 640, y + 196, 18, '#ffffff', 'center', 900);
  SCENES.forEach((scene, i) => {
    const ry = y + 232 + i * 26;
    txt(ctx, (i + 1) + '. ' + scene.name, x + 110, ry, 16, '#e6defc', 'left', 700);
    txt(ctx, '★'.repeat(G.stars[i]) + '☆'.repeat(3 - G.stars[i]), x + 510, ry, 17, '#ffd166', 'right', 900);
  });
  txt(ctx, 'Final score:  ' + G.score, 640, y + 398, 21, '#ffd166', 'center', 900);
  button(x + 110, y + 388, 180, 46, '▶  Play again', () => { sfx.click(); startLevel(0, false); }, { primary: true, size: 18 });
  button(x + 330, y + 388, 180, 46, '☰  Pictures', () => { sfx.click(); G.screen = 'levels'; }, { size: 17 });
}
function drawTimeout(t) {
  drawPlay(t);
  const [x, y] = overlayCard(540, 360);
  txt(ctx, '⏰  Time\'s up!', 640, y + 62, 40, '#ff8fa3', 'center', 900);
  txt(ctx, 'You found ' + foundCount() + ' of ' + SCENES[G.level].diffs.length +
      ' differences in ' + SCENES[G.level].name + '.', 640, y + 108, 18, '#e6defc');
  txt(ctx, 'Still hiding: ' + SCENES[G.level].diffs
      .filter((_, i) => !G.found.has(i)).map(d => d.label).slice(0, 3).join(', ') + '…',
      640, y + 142, 15.5, '#b8a6e8');
  /* reveal rings pulse on the panels behind the card edges */
  button(x + 70, y + 196, 190, 50, '↻  Try again', () => { sfx.click(); startLevel(G.level, true); }, { primary: true, size: 19 });
  button(x + 280, y + 196, 190, 50, '☰  Pictures', () => { sfx.click(); G.screen = 'levels'; }, { size: 18 });
  txt(ctx, 'Tip: hover either picture to magnify it. H spends a hint.', 640, y + 292, 15.5, '#b8a6e8');
}

/* ============================================================
   Input
   ============================================================ */
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX);
  const cy = (e.touches ? e.touches[0].clientY : e.clientY);
  return { x: (cx - r.left) * W / r.width, y: (cy - r.top) * H / r.height };
}
cv.addEventListener('mousemove', e => { G.mouse = canvasPos(e); });
cv.addEventListener('mouseleave', () => { G.mouse = { x: -99, y: -99 }; });
function press(pos) {
  audio();
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) { b.action(); return; }
  }
  if (G.screen === 'play' && !G.paused) {
    for (let side = 0; side < 2; side++) {
      const p = PANELS[side];
      if (pos.x >= p.x && pos.x <= p.x + PANEL_W && pos.y >= p.y && pos.y <= p.y + PANEL_H) {
        clickPanel(side, pos.x - p.x, pos.y - p.y);
        return;
      }
    }
  }
}
cv.addEventListener('mousedown', e => press(canvasPos(e)));
cv.addEventListener('touchstart', e => { e.preventDefault(); G.mouse = canvasPos(e); press(G.mouse); }, { passive: false });
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'h') useHint();
  else if (k === 'p' || k === 'escape') togglePause();
  else if (k === 'r' && (G.screen === 'play' || G.screen === 'timeout' || G.screen === 'win')) startLevel(G.level, true);
  else if (k === 'enter' || k === ' ') {
    e.preventDefault(); audio();
    if (G.screen === 'title') startLevel(0, false);
    else if (G.screen === 'win' && G.level < SCENES.length - 1) startLevel(G.level + 1, true);
    else if (G.screen === 'complete') startLevel(0, false);
    else if (G.screen === 'timeout') startLevel(G.level, true);
  } else if (k === 'm') { G.screen = 'levels'; G.paused = false; }
});

/* ============================================================
   Screenshot staging (?shot=cover|title|play2|win&seed=7)
   ============================================================ */
function stageShot() {
  G.t = 12 + SHOT_SEED * 0.37;
  if (SHOT === 'title') { G.screen = 'title'; return; }
  if (SHOT === 'levels') { G.screen = 'levels'; G.stars = [3, 2, 3, 1, 0, 0]; return; }
  if (SHOT && SHOT.startsWith('scene')) {
    const idx = clamp(parseInt(SHOT.slice(5), 10) - 1 || 0, 0, SCENES.length - 1);
    startLevel(idx, false);
    G.score = 900; G.levelScore = 900; G.streak = 2; G.timeLeft = Math.round(G.timeTotal * 0.62);
    [0, 2, 4].forEach(i => { if (i < SCENES[idx].diffs.length) G.found.add(i); });
    say('Three found — the rest are still hiding…', 99);
    return;
  }
  if (SHOT === 'play2') {
    startLevel(4, false);
    G.score = 2350; G.levelScore = 850; G.streak = 4; G.bestStreak = 5;
    G.timeLeft = 71; G.hintsLeft = 2;
    [1, 2, 5, 7].forEach(i => G.found.add(i));
    say('Found it — the octopus\'s hat!  +175  ·  streak x4  ·  6 to go', 99);
    return;
  }
  if (SHOT === 'win') {
    startLevel(0, false);
    SCENES[0].diffs.forEach((_, i) => G.found.add(i));
    G.score = 1640; G.levelScore = 1640; G.timeLeft = 64; G.streak = 8; G.bestStreak = 8;
    G.winInfo = { stars: 3, timeBonus: 640, timeLeft: 64, score: 1640, wrong: 0, hints: 0, streak: 8 };
    G.screen = 'win';
    return;
  }
  /* cover (default): harbour mid-game, 3 ringed, 5 still hiding */
  startLevel(0, false);
  G.score = 1250; G.levelScore = 1250; G.streak = 3; G.bestStreak = 3;
  G.timeLeft = 98; G.hintsLeft = 3;
  [0, 4, 5].forEach(i => G.found.add(i));
  say('Found it — the sail colours!  +150  ·  streak x3  ·  5 to go', 99);
}

/* ============================================================
   Main loop + responsive fit
   ============================================================ */
function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  cv.style.width = Math.floor(W * scale) + 'px';
  cv.style.height = Math.floor(H * scale) + 'px';
}
window.addEventListener('resize', fit);
fit();

if (SHOT) stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) {
    G.t += dt;
    if (G.screen === 'play' && !G.paused) {
      G.timeLeft -= dt;
      const secs = Math.ceil(G.timeLeft);
      if (secs <= 10 && secs > 0 && secs !== G.lastTickSec) { G.lastTickSec = secs; sfx.tick(); }
      if (G.timeLeft <= 0) { G.timeLeft = 0; timeoutLevel(); }
    }
  }
  G.buttons = [];
  const t = G.t;
  if (G.screen === 'title') drawTitle(t);
  else if (G.screen === 'levels') drawLevels(t);
  else if (G.screen === 'play') drawPlay(t);
  else if (G.screen === 'win') drawWin(t);
  else if (G.screen === 'complete') drawComplete(t);
  else if (G.screen === 'timeout') drawTimeout(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

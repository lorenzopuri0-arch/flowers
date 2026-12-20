const tela = document.getElementById("tela");
const ctx = tela.getContext("2d", { alpha: false });

const CW = 6.5;
const CH = 9.5;
const FONT = 9.5;

const GLYPHS = " .:-=+*#%@";

let cols = 0;
let rows = 0;
let depthBuf;
let charBuf;
let colBuf;
let bgDust = [];

const t0 = performance.now();

// ---------- Matematica 3D ----------
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function rotX(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}
function rotZ(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

const KEY_LIGHT = norm([0.48, 0.78, 0.62]);
const FILL_LIGHT = norm([-0.58, 0.30, 0.55]);

// ---------- Buffer riutilizzati ----------
function allocBuffers() {
  const n = cols * rows;
  depthBuf = new Float32Array(n);
  charBuf = new Array(n);
  colBuf = new Array(n);
}

function clearBuffers() {
  depthBuf.fill(1e9);
  charBuf.fill(" ");
}

function initBgDust() {
  bgDust = [];
  const quanti = Math.min(220, Math.floor((cols * rows) * 0.008));
  const tints = ["228,162,182", "184,166,232", "238,204,132", "242,190,168"];
  for (let i = 0; i < quanti; i++) {
    bgDust.push({
      x: Math.floor(Math.random() * cols) * CW + CW * 0.5,
      y: Math.floor(Math.random() * rows) * CH + CH * 0.5,
      ch: Math.random() > 0.8 ? "+" : ".",
      fase: Math.random() * Math.PI * 2,
      vel: 0.3 + Math.random() * 0.55,
      tint: tints[i % tints.length]
    });
  }
}

function plot3D(p3, normal3, baseRGB, glyphOverride, cy, sy, cp, sp, camZ = 4.15, shadeMult = 1.0, depthBias = 0) {
  const x1 = p3[0] * cy + p3[2] * sy;
  const y1 = p3[1];
  const z1 = -p3[0] * sy + p3[2] * cy;

  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp + camZ + depthBias;
  if (z2 <= 0.35) return;

  const fov = Math.min(cols * CW * 0.92, rows * CH * 1.24);
  const invZ = fov / z2;
  const c = Math.floor((cols * CW * 0.5 + x1 * invZ) / CW);
  const r = Math.floor((rows * CH * 0.62 - y2 * invZ) / CH);
  if (c < 0 || c >= cols || r < 0 || r >= rows) return;

  const idx = r * cols + c;
  if (z2 >= depthBuf[idx]) return;
  depthBuf[idx] = z2;

  const nx1 = normal3[0] * cy + normal3[2] * sy;
  const ny1 = normal3[1];
  const nz1 = -normal3[0] * sy + normal3[2] * cy;
  const ny2 = ny1 * cp - nz1 * sp;
  const nz2 = ny1 * sp + nz1 * cp;
  const nl = Math.hypot(nx1, ny2, nz2) || 1;
  const nx = nx1 / nl, ny = ny2 / nl, nz = nz2 / nl;

  const d1 = nx * KEY_LIGHT[0] + ny * KEY_LIGHT[1] + nz * KEY_LIGHT[2];
  const d2 = nx * FILL_LIGHT[0] + ny * FILL_LIGHT[1] + nz * FILL_LIGHT[2];
  const diff = (d1 > 0 ? d1 : 0) * 0.76 + (d2 > 0 ? d2 : 0) * 0.32;
  const rim = Math.pow(1 - Math.abs(nz), 1.8) * 0.30;
  const shade = clamp01((0.25 + diff * 0.76 + rim) * shadeMult);

  const gi = Math.min(GLYPHS.length - 1, Math.max(1, (shade * (GLYPHS.length - 1)) | 0));
  charBuf[idx] = glyphOverride || GLYPHS[gi];

  const boost = 0.54 + shade * 0.70;
  const rr = Math.min(255, (baseRGB[0] * boost) | 0);
  const gg = Math.min(255, (baseRGB[1] * boost) | 0);
  const bb = Math.min(255, (baseRGB[2] * boost) | 0);

  colBuf[idx] = `rgb(${rr},${gg},${bb})`;
}

// ---------- Steli completi (dietro le corolle) ----------
function drawStem(base, top, radius, grow, cy, sy, cp, sp) {
  const segs = 32;
  const radial = 7;
  const ctrl = [
    (base[0] + top[0]) * 0.5 + top[0] * 0.14,
    (base[1] + top[1]) * 0.5 - 0.12,
    (base[2] + top[2]) * 0.5 + 0.18
  ];

  const maxSeg = segs * grow;
  for (let i = 0; i <= maxSeg; i++) {
    const t = i / segs;
    const omt = 1 - t;
    const center = [
      omt * omt * base[0] + 2 * omt * t * ctrl[0] + t * t * top[0],
      omt * omt * base[1] + 2 * omt * t * ctrl[1] + t * t * top[1],
      omt * omt * base[2] + 2 * omt * t * ctrl[2] + t * t * top[2]
    ];
    const tangent = norm([
      2 * omt * (ctrl[0] - base[0]) + 2 * t * (top[0] - ctrl[0]),
      2 * omt * (ctrl[1] - base[1]) + 2 * t * (top[1] - ctrl[1]),
      2 * omt * (ctrl[2] - base[2]) + 2 * t * (top[2] - ctrl[2])
    ]);
    const ref = Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cross(tangent, ref));
    const v = cross(tangent, u);

    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const nrm = add(scale(u, Math.cos(a)), scale(v, Math.sin(a)));
      const pt = add(center, scale(nrm, radius));
      plot3D(pt, nrm, [44, 182, 102], i % 5 === 0 ? "|" : undefined, cy, sy, cp, sp, 4.15, 0.92, 0.22);
    }
  }
}

// ---------- Foglie in secondo piano ----------
function drawBackLeaf(origin, angleY, len, grow, cy, sy, cp, sp) {
  if (grow <= 0.02) return;
  const steps = 11;
  const ca = Math.cos(angleY), sa = Math.sin(angleY);
  const nrm = norm([ca * 0.25, 0.94, -sa * 0.25]);

  for (let i = 0; i <= steps * grow; i++) {
    const t = i / steps;
    const w = Math.sin(t * Math.PI) * len * 0.36;
    const y = origin[1] + t * len * 0.42 - t * t * 0.22;
    const r = t * len * 0.95;
    for (let s = -3; s <= 3; s++) {
      const f = s / 3;
      const px = origin[0] + ca * r - sa * f * w;
      const pz = origin[2] - sa * r - ca * f * w;
      const isVein = Math.abs(f) < 0.15;
      plot3D(
        [px, y, pz],
        nrm,
        isVein ? [96, 214, 134] : [38, 162, 88],
        isVein ? "-" : undefined,
        cy, sy, cp, sp,
        4.15,
        0.86,
        0.34
      );
    }
  }
}

// ---------- Tipo 1: Rosa ----------
const ROSE_LAYERS = [
  { count: 6, open: 1.08, len: 0.90, wid: 0.56, cup: 0.28, rgb: [188, 28, 66] },
  { count: 6, open: 0.84, len: 0.82, wid: 0.48, cup: 0.24, rgb: [220, 46, 90] },
  { count: 5, open: 0.58, len: 0.72, wid: 0.40, cup: 0.20, rgb: [244, 72, 118] },
  { count: 5, open: 0.34, len: 0.60, wid: 0.31, cup: 0.16, rgb: [255, 114, 156] },
  { count: 4, open: 0.14, len: 0.46, wid: 0.22, cup: 0.12, rgb: [255, 182, 204] }
];

function drawRosePetal(center, angleY, tiltOut, length, width, cup, open, rgb, tiltZ, tiltX, cy, sy, cp, sp) {
  const U = 13;
  const V = 9;
  const cosA = Math.cos(angleY), sinA = Math.sin(angleY);
  const edgeCol = [Math.min(255, rgb[0] + 54), Math.min(255, rgb[1] + 48), Math.min(255, rgb[2] + 52)];
  const sideCol = [Math.min(255, rgb[0] + 30), Math.min(255, rgb[1] + 26), Math.min(255, rgb[2] + 30)];

  for (let iv = 0; iv <= V; iv++) {
    const v = iv / V;
    const arch = Math.sin(v * Math.PI * 0.78) * length;
    const roll = Math.pow(v, 2.6) * cup * (0.45 + open * 0.9);
    const rOut = v * (0.10 + open * tiltOut) + roll;
    const wEnv = Math.pow(Math.sin(v * Math.PI * 0.94), 0.72) * (0.30 + 0.76 * v) + 0.04;
    const isTopEdge = iv === V;

    for (let iu = 0; iu <= U; iu++) {
      const s = (iu / U - 0.5) * 2;
      const w = s * width * wEnv;
      const trough = (1 - s * s) * cup * 0.30 * v;
      const lx = w;
      const ly = arch - trough * 0.38;
      const lz = rOut - Math.abs(s) * 0.08 * v;

      const lp = rotX(rotZ([lx * cosA + lz * sinA, ly, -lx * sinA + lz * cosA], tiltZ), tiltX);
      const ln = rotX(rotZ(norm([
        (lx * 0.5 + s * 0.65) * cosA + (0.62 + open * 0.38) * sinA,
        0.52 - v * 0.25,
        -(lx * 0.5 + s * 0.65) * sinA + (0.62 + open * 0.38) * cosA
      ]), tiltZ), tiltX);

      const isSideEdge = iu === 0 || iu === U;
      const shadeMult = isTopEdge ? 1.35 : isSideEdge ? 1.18 : (0.54 + 0.55 * v);
      let col = rgb;
      let glyph;
      if (isTopEdge) {
        col = edgeCol;
        glyph = s < -0.25 ? "/" : s > 0.25 ? "\\" : "_";
      } else if (isSideEdge && iv % 2 === 0) {
        col = sideCol;
        glyph = s < 0 ? "(" : ")";
      } else if (v < 0.24) {
        glyph = ":";
      }

      plot3D(add(center, lp), ln, col, glyph, cy, sy, cp, sp, 4.15, shadeMult, 0);
    }
  }
}

function drawRose(center, radius, bloom, hueShift, tintScale, tiltZ, tiltX, cy, sy, cp, sp) {
  const g = smoothstep(0.05, 1.0, bloom);
  if (g <= 0.01) return;

  for (let li = 0; li < ROSE_LAYERS.length; li++) {
    const L = ROSE_LAYERS[li];
    const layerGrow = smoothstep(li * 0.13, li * 0.13 + 0.48, g);
    if (layerGrow <= 0) continue;
    const rgb = [
      Math.min(255, Math.round(L.rgb[0] * tintScale[0])),
      Math.min(255, Math.round(L.rgb[1] * tintScale[1])),
      Math.min(255, Math.round(L.rgb[2] * tintScale[2]))
    ];
    for (let i = 0; i < L.count; i++) {
      const a = (i / L.count) * Math.PI * 2 + li * 0.68 + hueShift;
      drawRosePetal(
        center, a,
        L.open * radius * 0.95 * layerGrow,
        L.len * radius * layerGrow,
        L.wid * radius * layerGrow,
        L.cup * radius,
        L.open * layerGrow,
        rgb, tiltZ, tiltX, cy, sy, cp, sp
      );
    }
  }

  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt(i / 18) * radius * 0.22 * g;
    const lp = rotX(rotZ([Math.cos(a) * r, radius * 0.28 * g, Math.sin(a) * r], tiltZ), tiltX);
    plot3D(add(center, lp), [0, 1, 0], [255, 224, 96], i % 2 === 0 ? "@" : "+", cy, sy, cp, sp, 4.15, 1.25, 0);
  }
}

// ---------- Tipo 2: Peonia ----------
function drawPeony(center, radius, bloom, rgb, rimRgb, tiltZ, tiltX, cy, sy, cp, sp) {
  const g = smoothstep(0.05, 1.0, bloom);
  if (g <= 0.01) return;

  const rings = 4;
  for (let ri = 0; ri < rings; ri++) {
    const frac = 1 - ri * 0.20;
    const count = 9 - ri;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ri * 0.42;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let t = 0.25; t <= 1.0; t += 0.16) {
        const wave = Math.sin(t * Math.PI * 2.5 + i) * 0.08 * radius;
        const r = radius * frac * t * g;
        const y = radius * (0.36 * frac * Math.sin(t * Math.PI * 0.68) + wave) * g;
        const lp = rotX(rotZ([ca * r, y, sa * r], tiltZ), tiltX);
        const isRim = t > 0.86;
        plot3D(
          add(center, lp),
          [ca * 0.45, 0.86, sa * 0.45],
          isRim ? rimRgb : rgb,
          isRim ? "~" : undefined,
          cy, sy, cp, sp, 4.15, isRim ? 1.25 : 0.96, 0
        );
      }
    }
  }

  for (let k = 0; k < 22; k++) {
    const a = k * 2.39996;
    const r = Math.sqrt(k / 22) * radius * 0.28 * g;
    const lp = rotX(rotZ([Math.cos(a) * r, radius * 0.28 * g, Math.sin(a) * r], tiltZ), tiltX);
    plot3D(add(center, lp), [0, 1, 0], [255, 214, 112], "*", cy, sy, cp, sp, 4.15, 1.22, 0);
  }
}

// ---------- Tipo 3: Girasole ----------
function drawSunflower(center, radius, bloom, petalRgb, discRgb, tiltZ, tiltX, cy, sy, cp, sp) {
  const g = smoothstep(0.05, 1.0, bloom);
  if (g <= 0.01) return;

  const rays = 16;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let t = 0.34; t <= 1.0; t += 0.12) {
      const r = radius * (0.35 + t * 0.72) * g;
      const arch = Math.sin((t - 0.34) / 0.66 * Math.PI) * 0.16 * radius * g;
      const lp = rotX(rotZ([ca * r, arch, sa * r], tiltZ), tiltX);
      const isTip = t > 0.9;
      plot3D(
        add(center, lp),
        [ca * 0.35, 0.93, sa * 0.35],
        petalRgb,
        isTip ? (i % 2 === 0 ? "/" : "\\") : (t > 0.66 ? "*" : "="),
        cy, sy, cp, sp, 4.15, isTip ? 1.28 : 1.02, 0
      );
    }
  }

  for (let k = 0; k < 34; k++) {
    const a = k * 2.39996;
    const frac = Math.sqrt(k / 34);
    const r = radius * 0.42 * frac * g;
    const dome = (1 - frac * frac) * radius * 0.18 * g;
    const lp = rotX(rotZ([Math.cos(a) * r, dome, Math.sin(a) * r], tiltZ), tiltX);
    plot3D(add(center, lp), [0, 1, 0], discRgb, k % 2 === 0 ? "#" : "@", cy, sy, cp, sp, 4.15, 0.95, 0);
  }
}

// ---------- Tipo 4: Tulipano ----------
function drawTulip(center, radius, bloom, rgb, rimRgb, tiltZ, tiltX, cy, sy, cp, sp) {
  const g = smoothstep(0.05, 1.0, bloom);
  if (g <= 0.01) return;

  const petals = 6;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + (i % 2) * 0.25;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let iv = 0; iv <= 8; iv++) {
      const v = iv / 8;
      const bell = Math.sin(v * Math.PI * 0.86) * radius * 0.56 * g;
      const y = v * radius * 1.15 * g;
      const isTip = iv === 8;
      for (let s = -1; s <= 1; s += 0.5) {
        const px = ca * bell - sa * s * radius * 0.24 * Math.sin(v * Math.PI);
        const pz = sa * bell + ca * s * radius * 0.24 * Math.sin(v * Math.PI);
        const lp = rotX(rotZ([px, y, pz], tiltZ), tiltX);
        plot3D(
          add(center, lp),
          [ca * 0.82, 0.25, sa * 0.82],
          isTip ? rimRgb : rgb,
          isTip ? "^" : (Math.abs(s) > 0.8 ? "|" : undefined),
          cy, sy, cp, sp, 4.15, isTip ? 1.25 : 0.98, 0
        );
      }
    }
  }
}

// ---------- Bouquet variato con gambi completi e foglie in 2° piano ----------
function renderBouquet3D(tSec) {
  const yaw = Math.sin(tSec * 0.45) * 0.24;
  const pitch = 0.22 + Math.sin(tSec * 0.30) * 0.05;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const stemBase = [0, -2.35, 0.14];

  const items = [
    { type: "rose",      pos: [ 0.00,  0.74,  0.14], r: 0.62, delay: 0.3, shift: 0.2, tint: [1.05, 0.95, 1.0], tiltZ:  0.00, tiltX: 0.16 },
    { type: "peony",     pos: [-1.22,  0.48,  0.04], r: 0.58, delay: 0.6, rgb: [182, 134, 232], rim: [238, 214, 255], tiltZ:  0.42, tiltX: 0.24 },
    { type: "sunflower", pos: [ 1.22,  0.48,  0.04], r: 0.56, delay: 0.8, petal: [248, 198, 66], disc: [128, 78, 38], tiltZ: -0.42, tiltX: 0.24 },
    { type: "rose",      pos: [-0.66, -0.06,  0.64], r: 0.58, delay: 1.0, shift: 1.7, tint: [1.08, 1.02, 0.92], tiltZ:  0.26, tiltX: 0.44 },
    { type: "peony",     pos: [ 0.66, -0.06,  0.64], r: 0.58, delay: 1.2, rgb: [236, 132, 174], rim: [255, 218, 234], tiltZ: -0.26, tiltX: 0.44 },
    { type: "tulip",     pos: [-1.76, -0.24, -0.18], r: 0.52, delay: 1.4, rgb: [242, 224, 178], rim: [255, 250, 232], tiltZ:  0.58, tiltX: 0.22 },
    { type: "tulip",     pos: [ 1.76, -0.24, -0.18], r: 0.52, delay: 1.6, rgb: [242, 136, 108], rim: [255, 220, 198], tiltZ: -0.58, tiltX: 0.22 }
  ];

  // 1) Gambi completi fino a sotto ciascun fiore
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const grow = clamp01((tSec - it.delay * 0.28) / 1.7);
    const top = [it.pos[0], it.pos[1] - it.r * 0.32, it.pos[2] + 0.14];
    drawStem(stemBase, top, 0.048, grow, cy, sy, cp, sp);
  }

  // 2) Foglie discrete in secondo piano lungo i rami
  const leafGrow = clamp01((tSec - 0.55) / 1.5);
  drawBackLeaf([-0.85, -0.58, -0.15], 2.78, 0.92, leafGrow, cy, sy, cp, sp);
  drawBackLeaf([ 0.85, -0.58, -0.15], 0.36, 0.92, leafGrow, cy, sy, cp, sp);
  drawBackLeaf([-1.32, -0.92, -0.22], 2.98, 0.78, leafGrow, cy, sy, cp, sp);
  drawBackLeaf([ 1.32, -0.92, -0.22], 0.16, 0.78, leafGrow, cy, sy, cp, sp);

  // 3) Corolle in primo piano (depthBias = 0)
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const bloom = clamp01((tSec - it.delay) / 1.8);
    if (it.type === "rose") {
      drawRose(it.pos, it.r, bloom, it.shift, it.tint, it.tiltZ, it.tiltX, cy, sy, cp, sp);
    } else if (it.type === "peony") {
      drawPeony(it.pos, it.r, bloom, it.rgb, it.rim, it.tiltZ, it.tiltX, cy, sy, cp, sp);
    } else if (it.type === "sunflower") {
      drawSunflower(it.pos, it.r, bloom, it.petal, it.disc, it.tiltZ, it.tiltX, cy, sy, cp, sp);
    } else if (it.type === "tulip") {
      drawTulip(it.pos, it.r, bloom, it.rgb, it.rim, it.tiltZ, it.tiltX, cy, sy, cp, sp);
    }
  }

  for (let i = 0; i < 42; i++) {
    const seed = i * 13.7;
    const cycle = (tSec * 0.11 + seed) % 1;
    const ang = seed + tSec * 0.24;
    const rad = 0.45 + (i % 9) * 0.24;
    const p = [Math.cos(ang) * rad * 1.25, -0.95 + cycle * 2.75, Math.sin(ang) * rad];
    plot3D(p, [0, 0, 1], [255, 224, 128], i % 3 === 0 ? "*" : ".", cy, sy, cp, sp, 4.15, 1.0, 0.1);
  }
}

// ---------- Scritta "I LOVE YOU" in sbarre compatta in alto ----------
const GLYPH_TEXT = {
  I: [" ___ ", "|_ _|", " | | ", " | | ", "|___|"],
  L: [" _   ", "| |  ", "| |  ", "| |__", "|____|"],
  O: [" ___ ", "/ _ \\", "| | |", "| |_|", "\\___/"],
  V: ["_   _", "\\ \\ /", " \\ V ", "  \\ /", "   V "],
  E: [" ____", "|  __", "| |_ ", "|  _|", "|____|"],
  Y: ["_   _", "\\ \\ /", " \\ V ", "  | |", "  |_|"],
  U: ["_   _", "| | |", "| | |", "| |_|", "\\___/"]
};

function renderHeaderText(tSec) {
  const phrase = "I LOVE YOU";
  const fontPx = Math.max(11, Math.min(16, Math.floor(tela.width / 68)));
  const stepX = fontPx * 0.58;
  const stepY = fontPx * 0.96;

  let totalCols = 0;
  for (const ch of phrase) totalCols += ch === " " ? 3.2 : 6.0;
  const startX = (tela.width - totalCols * stepX) * 0.5;
  const startY = 14;

  ctx.font = `700 ${fontPx}px "JetBrains Mono", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";

  let x = startX;
  let letterIdx = 0;
  for (const ch of phrase) {
    if (ch === " ") { x += 3.2 * stepX; continue; }
    const visible = tSec > 0.2 + letterIdx * 0.1;
    letterIdx++;
    if (!visible) { x += 6.0 * stepX; continue; }

    const glyph = GLYPH_TEXT[ch];
    for (let r = 0; r < glyph.length; r++) {
      for (let c = 0; c < glyph[r].length; c++) {
        const g = glyph[r][c];
        if (g !== " ") ctx.fillText(g, x + c * stepX, startY + r * stepY);
      }
    }
    x += 6.0 * stepX;
  }
}

function resize() {
  tela.width = window.innerWidth;
  tela.height = window.innerHeight;
  cols = Math.max(60, Math.floor(tela.width / CW));
  rows = Math.max(40, Math.floor(tela.height / CH));
  allocBuffers();
  initBgDust();
}

function frame(now) {
  const tSec = (now - t0) / 1000;

  ctx.fillStyle = "#060609";
  ctx.fillRect(0, 0, tela.width, tela.height);

  clearBuffers();
  renderBouquet3D(tSec);

  ctx.font = `${FONT}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < bgDust.length; i++) {
    const d = bgDust[i];
    const pulse = 0.22 + 0.18 * Math.sin(tSec * d.vel + d.fase);
    ctx.fillStyle = `rgba(${d.tint},${pulse.toFixed(2)})`;
    ctx.fillText(d.ch, d.x, d.y);
  }

  let lastCol = "";
  for (let r = 0; r < rows; r++) {
    const y = r * CH + CH * 0.5;
    const off = r * cols;
    for (let c = 0; c < cols; c++) {
      const ch = charBuf[off + c];
      if (ch === " ") continue;
      const col = colBuf[off + c];
      if (col !== lastCol) {
        ctx.fillStyle = col;
        lastCol = col;
      }
      ctx.fillText(ch, c * CW + CW * 0.5, y);
    }
  }

  renderHeaderText(tSec);
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(frame);
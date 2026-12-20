const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

const FONT = 16;   // grandezza dei caratteri
const CW = 10;     // larghezza di una cella
const CH = 18;     // altezza di una cella

let cols, rows;
let rose = [];
const inizio = performance.now();

// ---------- Impostazione della griglia ----------
function ridimensiona() {
  tela.width = window.innerWidth;
  tela.height = window.innerHeight;
  cols = Math.floor(tela.width / CW);
  rows = Math.floor(tela.height / CH);
  creaBouquet();
}

// Posizioni relative rispetto al centro del bouquet (dx, dy)
function creaBouquet() {
  const palette = [
    "#ff1e56", // rosso vivo
    "#e60039", // cremisi
    "#ff4d79", // rosa intenso
    "#c9184a", // rosso rubino
    "#ff758f", // rosa corallo
    "#b5173e", // borgogna chiaro
    "#ff3366", // ciliegia
    "#d61a4f", // lampone
    "#ff8fa3"  // rosa cipria
  ];

  // 9 rose disposte a cupola
  const layout = [
    { dx:   0, dy: -16, scala: "grande"  },
    { dx:  -8, dy: -14, scala: "media"   },
    { dx:   8, dy: -14, scala: "media"   },
    { dx: -15, dy: -10, scala: "media"   },
    { dx:  15, dy: -10, scala: "media"   },
    { dx:  -5, dy:  -9, scala: "grande"  },
    { dx:   5, dy:  -9, scala: "grande"  },
    { dx: -11, dy:  -5, scala: "piccola" },
    { dx:  11, dy:  -5, scala: "piccola" }
  ];

  rose = layout.map((r, i) => ({
    ...r,
    colore: palette[i % palette.length],
    ritardo: 400 + i * 320,
    fase: i * 0.9
  }));
}

// ---------- Scrivere un carattere in una cella ----------
function scrivi(c, r, carattere, colore) {
  if (carattere === " " || !carattere) return;
  if (c < 0 || c >= cols || r < 0 || r >= rows) return;
  ctx.fillStyle = colore;
  ctx.fillText(carattere, c * CW + CW / 2, r * CH);
}

// ---------- Disegnare una rosa ASCII ----------
const FORME_ROSA = {
  grande: [
    "  .---.  ",
    " ( (@) ) ",
    "(((@O@)))",
    " \\(@)/  ",
    "  \\_/   "
  ],
  media: [
    " .---. ",
    "((@O@))",
    " \\(@)/ ",
    "  \\_/  "
  ],
  piccola: [
    " .-. ",
    "(@O@)",
    " \\_/ "
  ]
};

function disegnaRosa(cx, cy, tipo, colore, fase, t) {
  const righe = FORME_ROSA[tipo];
  const offY = Math.floor(righe.length / 2);
  const offX = Math.floor(righe[0].length / 2);

  for (let gy = 0; gy < righe.length; gy++) {
    const riga = righe[gy];
    for (let gx = 0; gx < riga.length; gx++) {
      const ch = riga[gx];
      if (ch === " ") continue;
      // Il cuore della rosa ("O") ha una sfumatura oro/rosa chiaro
      let col = colore;
      if (ch === "O") col = "#ffd166";
      else if (ch === "@") {
        const lum = 52 + 8 * Math.sin(t / 700 + fase + gx * 0.4);
        col = colore;
        ctx.globalAlpha = Math.max(0.85, Math.min(1, lum / 55));
      } else {
        col = "#ffb3c1";
      }
      scrivi(cx - offX + gx, cy - offY + gy, ch, col);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------- Disegnare il bouquet ----------
function disegnaBouquet(t) {
  const cx = Math.floor(cols / 2);
  const baseY = rows - 4; // punto in cui si incrociano gli steli (nodo del nastro)
  const sway = Math.round(Math.sin(t / 1200) * 1);

  // 1) Carta avvolgente (sfondo conico)
  const pCarta = Math.min(1, Math.max(0, t / 1800));
  const altCarta = Math.floor(13 * pCarta);
  for (let i = 1; i <= altCarta; i++) {
    const y = baseY - i;
    const largh = Math.floor(i * 1.45) + 2;
    scrivi(cx - largh + Math.round(sway * (i / 13)), y, "/", "#f3d5b5");
    scrivi(cx + largh + Math.round(sway * (i / 13)), y, "\\", "#f3d5b5");
    if (i % 2 === 0 && i > 2) {
      scrivi(cx - largh + 1 + Math.round(sway * (i / 13)), y, ":", "#d4a373");
      scrivi(cx + largh - 1 + Math.round(sway * (i / 13)), y, ":", "#d4a373");
    }
  }

  // 2) Steli e foglie verso ogni rosa
  for (const r of rose) {
    const p = Math.min(1, Math.max(0, (t - r.ritardo) / 2200));
    if (p <= 0) continue;

    const targetX = cx + r.dx + sway;
    const targetY = baseY + r.dy;

    const passi = Math.max(Math.abs(targetX - cx), Math.abs(targetY - baseY));
    const maxPassi = Math.floor(passi * p);

    for (let s = 0; s <= maxPassi; s++) {
      const f = passi === 0 ? 1 : s / passi;
      const sx = Math.round(cx + (targetX - cx) * f);
      const sy = Math.round(baseY + (targetY - baseY) * f);

      let charStelo = "|";
      if (targetX < cx - 3) charStelo = "\\";
      else if (targetX > cx + 3) charStelo = "/";

      scrivi(sx, sy, charStelo, "#2ecc71");

      // Foglie lungo lo stelo
      if (s > 3 && s < passi - 2 && s % 4 === 0) {
        scrivi(sx - 1, sy, "\\", "#27ae60");
        scrivi(sx + 1, sy, "/", "#27ae60");
      }
    }

    // Parte bassa degli steli sotto il nodo
    if (p > 0.3) {
      const gx = Math.round(r.dx * 0.18);
      for (let k = 1; k <= 3; k++) {
        const chBasso = gx < 0 ? "/" : gx > 0 ? "\\" : "|";
        scrivi(cx + Math.round(gx * (k / 2)), baseY + k, chBasso, "#1e8449");
      }
    }
  }

  // 3) Foglie di contorno del bouquet
  if (t > 1600) {
    const foglie = [
      [-17, -7, "\\"], [-16, -6, "_"], [-15, -5, "\\"],
      [ 17, -7, "/"],  [ 16, -6, "_"], [ 15, -5, "/"],
      [-12, -13, "/"], [ 12, -13, "\\"],
      [ -4, -18, "\\"], [ 4, -18, "/"]
    ];
    for (const [dx, dy, ch] of foglie) {
      scrivi(cx + dx + sway, baseY + dy, ch, "#2ecc71");
    }
  }

  // 4) Rose (disegnate sopra steli e carta)
  for (const r of rose) {
    const p = Math.min(1, Math.max(0, (t - r.ritardo) / 2200));
    if (p > 0.85) {
      const rSway = Math.round(Math.sin(t / 1200 + r.fase * 0.3) * 1);
      disegnaRosa(cx + r.dx + rSway, baseY + r.dy, r.scala, r.colore, r.fase, t);
    }
  }

  // 5) Nastro e fiocco al centro del bouquet
  if (t > 800) {
    const fiocco = [
      "===X===",
      " /   \\ "
    ];
    scrivi(cx - 3, baseY, "=", "#ff4d79");
    scrivi(cx - 2, baseY, "=", "#ff4d79");
    scrivi(cx - 1, baseY, "=", "#ff4d79");
    scrivi(cx,     baseY, "X", "#ffd166");
    scrivi(cx + 1, baseY, "=", "#ff4d79");
    scrivi(cx + 2, baseY, "=", "#ff4d79");
    scrivi(cx + 3, baseY, "=", "#ff4d79");

    // Nastri che scendono dal fiocco
    for (let gx = 0; gx < fiocco[1].length; gx++) {
      scrivi(cx - 3 + gx, baseY + 1, fiocco[1][gx], "#ff4d79");
    }
  }
}

// ---------- La scritta "I LOVE YOU" fatta di sbarre (| _ / \) ----------
const LETTERE = {
  I: [
    " ___ ",
    "|_ _|",
    " | | ",
    " | | ",
    "|___|"
  ],
  L: [
    " _   ",
    "| |  ",
    "| |  ",
    "| |__",
    "|____|"
  ],
  O: [
    " ___ ",
    "/ _ \\",
    "| | |",
    "| |_|",
    "\\___/"
  ],
  V: [
    "_   _",
    "\\ \\ /",
    " \\ V /",
    "  \\ / ",
    "   V  "
  ],
  E: [
    " ____",
    "|  __|",
    "| |_  ",
    "|  _| ",
    "|____|"
  ],
  Y: [
    "_   _",
    "\\ \\ /",
    " \\ V ",
    "  | | ",
    "  |_| "
  ],
  U: [
    "_   _",
    "| | |",
    "| | |",
    "| |_|",
    "\\___/"
  ]
};

const RIGHE_TESTO = ["I LOVE", "YOU"];

function disegnaScritta(t) {
  let indice = 0;
  let rigaY = Math.max(2, Math.floor(rows * 0.06));

  for (const riga of RIGHE_TESTO) {
    let larghezza = 0;
    for (const ch of riga) larghezza += (ch === " " ? 3 : 7);
    larghezza -= 1;
    let x = Math.floor((cols - larghezza) / 2);

    for (const ch of riga) {
      if (ch === " ") { x += 3; continue; }
      const apparsa = t > 3800 + indice * 380;
      indice++;
      if (apparsa) {
        const glifo = LETTERE[ch];
        for (let gy = 0; gy < glifo.length; gy++) {
          for (let gx = 0; gx < glifo[gy].length; gx++) {
            const c = glifo[gy][gx];
            if (c !== " ") {
              const tinta = (x + gx) * 6 + gy * 10 + t / 18;
              const pulsa = 62 + 12 * Math.sin(t / 350 + gx * 0.6);
              scrivi(x + gx, rigaY + gy, c, `hsl(${(tinta % 60) + 320}, 95%, ${pulsa}%)`);
            }
          }
        }
      }
      x += 7;
    }
    rigaY += 6;
  }
}

// ---------- Il ciclo di animazione ----------
function frame(ora) {
  const t = ora - inizio;
  ctx.fillStyle = "#0b0b1a";
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.font = `${FONT}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  disegnaBouquet(t);
  disegnaScritta(t);

  requestAnimationFrame(frame);
}

window.addEventListener("resize", ridimensiona);
ridimensiona();
requestAnimationFrame(frame);
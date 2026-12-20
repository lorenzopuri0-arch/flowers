const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

const FONT = 16;   // grandezza dei caratteri
const CW = 10;     // larghezza di una cella
const CH = 18;     // altezza di una cella

let cols, rows, fiori = [];
const inizio = performance.now();

// ---------- Impostazione della griglia ----------
function ridimensiona() {
  tela.width = window.innerWidth;
  tela.height = window.innerHeight;
  cols = Math.floor(tela.width / CW);
  rows = Math.floor(tela.height / CH);
  creaFiori();
}

function creaFiori() {
  fiori = [];
  const quanti = Math.floor(cols / 7);
  for (let i = 0; i < quanti; i++) {
    fiori.push({
      col: 3 + Math.floor(Math.random() * (cols - 6)),
      altezza: Math.floor(rows * (0.2 + Math.random() * 0.3)),
      colore: `hsl(${Math.floor(Math.random() * 360)}, 90%, 65%)`,
      ritardo: Math.random() * 4000,
      fase: Math.random() * 6
    });
  }
}

// ---------- Scrivere un carattere in una cella ----------
function scrivi(c, r, carattere, colore) {
  ctx.fillStyle = colore;
  ctx.fillText(carattere, c * CW + CW / 2, r * CH);
}

// ---------- Disegnare un fiore ----------
function disegnaFiore(f, t) {
  const p = Math.min(1, Math.max(0, (t - f.ritardo) / 3000)); // crescita da 0 a 1
  const alt = Math.floor(f.altezza * p);
  const base = rows - 1;
  let swayTop = 0;

  for (let i = 0; i < alt; i++) {
    const r = base - i;
    const sway = Math.round(Math.sin(t / 800 + i * 0.2 + f.fase) * Math.min(1, i / 6));
    swayTop = sway;
    scrivi(f.col + sway, r, "|", "#2ecc71");
    if (i % 4 === 2) {
      const sinistra = i % 8 === 2;
      scrivi(f.col + sway + (sinistra ? -1 : 1), r, sinistra ? "\\" : "/", "#27ae60");
    }
  }

  // la corolla compare quasi a fine crescita
  if (p > 0.9) {
    const cx = f.col + swayTop;
    const top = base - alt;
    scrivi(cx - 1, top - 2, "*", f.colore);
    scrivi(cx,     top - 2, "@", f.colore);
    scrivi(cx + 1, top - 2, "*", f.colore);
    scrivi(cx - 1, top - 1, "@", f.colore);
    scrivi(cx,     top - 1, "O", "#f1c40f");
    scrivi(cx + 1, top - 1, "@", f.colore);
  }
}

// ---------- La scritta "I LOVE YOU" ----------
const LETTERE = {
  I: ["#####", "..#..", "..#..", "..#..", "#####"],
  L: ["#....", "#....", "#....", "#....", "#####"],
  O: [".###.", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", ".#.#.", "..#.."],
  E: ["#####", "#....", "####.", "#....", "#####"],
  Y: ["#...#", ".#.#.", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", ".###."]
};

const RIGHE_TESTO = ["I LOVE", "YOU"];

function disegnaScritta(t) {
  let indice = 0; // conta le lettere per farle apparire una alla volta
  let rigaY = Math.floor(rows * 0.1);

  for (const riga of RIGHE_TESTO) {
    // larghezza totale della riga, per centrarla
    let larghezza = 0;
    for (const ch of riga) larghezza += (ch === " " ? 3 : 6);
    larghezza -= 1;
    let x = Math.floor((cols - larghezza) / 2);

    for (const ch of riga) {
      if (ch === " ") { x += 3; continue; }
      const apparsa = t > 5000 + indice * 450;
      indice++;
      if (apparsa) {
        const glifo = LETTERE[ch];
        for (let gy = 0; gy < 5; gy++) {
          for (let gx = 0; gx < 5; gx++) {
            if (glifo[gy][gx] === "#") {
              const tinta = (x + gx) * 12 + gy * 8 + t / 12;   // arcobaleno che scorre
              const pulsa = 55 + 15 * Math.sin(t / 300 + gx);   // luminosità che pulsa
              scrivi(x + gx, rigaY + gy, "♥", `hsl(${tinta % 360}, 100%, ${pulsa}%)`);
            }
          }
        }
      }
      x += 6;
    }
    rigaY += 7;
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

  fiori.forEach(f => disegnaFiore(f, t));
  disegnaScritta(t);

  requestAnimationFrame(frame);
}

window.addEventListener("resize", ridimensiona);
ridimensiona();
requestAnimationFrame(frame);
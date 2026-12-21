/**
 * scripts/audit-contrast.cjs
 * Calcula el ratio de contraste WCAG 2.2 AA para los pares reales de la paleta Rockola
 * (derivados de los tokens OKLCH declarados en src/styles/global.css).
 */

const fs = require('node:fs');
const path = require('node:path');

function oklchToSrgb(L, C, Hdeg) {
  const H = (Hdeg * Math.PI) / 180;
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  return [clamp01(rLin), clamp01(gLin), clamp01(bLin)];
}

function relativeLuminance(rgb) {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(fgOklch, bgOklch) {
  const l1 = relativeLuminance(oklchToSrgb(...fgOklch));
  const l2 = relativeLuminance(oklchToSrgb(...bgOklch));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles', 'global.css'), 'utf8');
const tokens = {};
for (const m of css.matchAll(/(--color-[a-z0-9-]+):\s*oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\);/g)) {
  tokens[m[1]] = [parseFloat(m[2]) / 100, parseFloat(m[3]), parseFloat(m[4])];
}

const pairs = [
  ['--color-ink', '--color-paper', 'Texto principal sobre fondo base', 4.5],
  ['--color-ink-2', '--color-paper', 'Texto secundario sobre fondo base', 4.5],
  ['--color-muted', '--color-paper', 'Texto meta sobre fondo base', 4.5],
  ['--color-ink', '--color-paper-2', 'Texto principal sobre banda elevada', 4.5],
  ['--color-ink-2', '--color-paper-2', 'Texto secundario sobre banda elevada', 4.5],
  ['--color-muted', '--color-paper-2', 'Texto meta sobre banda elevada', 4.5],
  ['--color-ink', '--color-paper-3', 'Texto destacado en columna tabla', 4.5],
  ['--color-ink-inverse', '--color-ink', 'Texto del botón primario alabastro', 4.5],
  ['--color-accent', '--color-paper-2', 'Números de paso sobre banda elevada', 3.0],
  ['--color-focus', '--color-paper', 'Focus ring sobre fondo base', 3.0],
  ['--color-ink', '--color-avatar-a', 'Inicial en avatar A', 4.5],
  ['--color-ink', '--color-avatar-b', 'Inicial en avatar B', 4.5],
  ['--color-ink', '--color-avatar-c', 'Inicial en avatar C', 4.5],
  ['--color-ink', '--color-avatar-d', 'Inicial en avatar D', 4.5],
];

let failed = 0;
console.log('--- WCAG 2.2 AA Contrast Audit (OKLCH tokens) ---');
for (const [fg, bg, desc, minRatio] of pairs) {
  if (!tokens[fg] || !tokens[bg]) {
    console.error(`[FAIL] Token faltante: ${fg} o ${bg}`);
    failed++;
    continue;
  }
  const ratio = contrastRatio(tokens[fg], tokens[bg]);
  const ok = ratio >= minRatio;
  console.log(`${ok ? '[PASS]' : '[FAIL]'} ${ratio.toFixed(2)}:1 (min ${minRatio}:1) — ${desc} (${fg} on ${bg})`);
  if (!ok) failed++;
}

if (failed > 0) process.exit(1);
console.log('Contrast audit passed.');

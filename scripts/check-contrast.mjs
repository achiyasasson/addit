// Mathematical WCAG 2.1 AA Contrast Auditor for theme.css
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const themePath = path.resolve(__dirname, '..', 'client', 'src', 'styles', 'theme.css');
const css = fs.readFileSync(themePath, 'utf8');

function extractVars(block) {
  const map = {};
  for (const m of block.matchAll(/(--color-[a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})/g)) {
    map[m[1]] = m[2];
  }
  return map;
}

const lightBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] || '';
const darkBlock = css.match(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/)?.[1] || '';

const light = extractVars(lightBlock);
const dark = extractVars(darkBlock);

function relLum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(hex1, hex2) {
  const l1 = relLum(hex1);
  const l2 = relLum(hex2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS = [
  ['--color-text', '--color-bg', 4.5, 'Body text on page bg'],
  ['--color-text', '--color-surface', 4.5, 'Body text on surface'],
  ['--color-text', '--color-surface-2', 4.5, 'Body text on subtle surface'],
  ['--color-text-2', '--color-bg', 4.5, 'Secondary text on bg'],
  ['--color-text-2', '--color-surface', 4.5, 'Secondary text on surface'],
  ['--color-on-primary', '--color-primary', 4.5, 'Primary CTA label on primary'],
  ['--color-primary', '--color-surface', 4.5, 'Primary link/accent on surface'],
  ['--color-primary', '--color-primary-soft', 4.5, 'Primary text on soft tint'],
  ['--color-success', '--color-surface', 4.5, 'Success text on surface'],
  ['--color-success', '--color-success-soft', 4.5, 'Success text on success soft'],
  ['--color-on-success', '--color-success', 4.5, 'Label on success fill'],
  ['--color-warning', '--color-surface', 4.5, 'Warning text on surface'],
  ['--color-warning', '--color-warning-soft', 4.5, 'Warning text on warning soft'],
  ['--color-error', '--color-surface', 4.5, 'Error text on surface'],
  ['--color-error', '--color-error-soft', 4.5, 'Error text on error soft'],
  ['--color-inverse-text', '--color-inverse-bg', 4.5, 'Toast text on inverse bg'],
];

let failed = 0;
for (const [label, palette] of [['LIGHT', light], ['DARK', dark]]) {
  console.log(`\n=== WCAG AA Contrast Audit: ${label} ===`);
  for (const [fg, bg, min, desc] of PAIRS) {
    const r = ratio(palette[fg], palette[bg]);
    const ok = r >= min;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1 (min ${min}:1)  ${desc} [${palette[fg]} on ${palette[bg]}]`);
  }
}

if (failed > 0) {
  console.error(`\nContrast audit FAILED: ${failed} pair(s) below threshold.`);
  process.exit(1);
}
console.log('\nAll Light & Dark WCAG AA contrast pairs PASSED!');

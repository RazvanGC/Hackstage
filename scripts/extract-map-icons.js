#!/usr/bin/env node
/**
 * Generează src/features/map/engine/iconPaths.js din iconițele lucide.
 *
 * De ce: harta e desenată cu Skia, care nu poate randa componentele
 * <Icon/> din lucide-react-native. Extragem geometria (path/circle/rect/line…)
 * și o transformăm într-un singur string SVG per iconiță, pe care Skia îl
 * parsează cu Skia.Path.MakeFromSVGString.
 *
 * Folosire:  node scripts/extract-map-icons.js
 * Pentru o iconiță nouă: adaugă numele (kebab-case, ca pe lucide.dev) în ICONS
 * și rulează din nou scriptul.
 */
const fs = require('fs');
const path = require('path');

const ICONS = [
  'music', 'utensils', 'beer', 'coffee', 'toilet', 'shopping-bag', 'ferris-wheel',
  'cross', 'info', 'log-in', 'square-parking', 'bus', 'tent', 'train-front', 'ticket',
  'wallet', 'lock', 'crown', 'users', 'dumbbell', 'mic', 'sparkles', 'accessibility',
  'rocket', 'orbit', 'shield', 'recycle', 'credit-card', 'gamepad-2', 'drama',
  'party-popper', 'flag', 'star', 'trees',
];

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'node_modules/lucide-react-native/dist/esm/icons');
const OUT = path.join(ROOT, 'src/features/map/engine/iconPaths.js');

const n = (v) => Number(v);

function circle(cx, cy, r) {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

function ellipse(cx, cy, rx, ry) {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
}

function rect(x, y, w, h, rx = 0, ry = rx) {
  if (!rx) return `M${x} ${y}h${w}v${h}h${-w}Z`;
  return (
    `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}v${h - 2 * ry}` +
    `a${rx} ${ry} 0 0 1 ${-rx} ${ry}h${-(w - 2 * rx)}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}` +
    `v${-(h - 2 * ry)}a${rx} ${ry} 0 0 1 ${rx} ${-ry}Z`
  );
}

function toPath([tag, a]) {
  switch (tag) {
    case 'path':
      return a.d;
    case 'circle':
      return circle(n(a.cx), n(a.cy), n(a.r));
    case 'ellipse':
      return ellipse(n(a.cx), n(a.cy), n(a.rx), n(a.ry));
    case 'rect':
      return rect(n(a.x ?? 0), n(a.y ?? 0), n(a.width), n(a.height), n(a.rx ?? 0), n(a.ry ?? a.rx ?? 0));
    case 'line':
      return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
    case 'polyline':
    case 'polygon': {
      const pts = a.points.trim().split(/[\s,]+/).map(Number);
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i < pts.length; i += 2) d += `L${pts[i]} ${pts[i + 1]}`;
      return tag === 'polygon' ? `${d}Z` : d;
    }
    default:
      throw new Error(`Element SVG necunoscut: ${tag}`);
  }
}

function readNode(name) {
  const src = fs.readFileSync(path.join(SRC, `${name}.mjs`), 'utf8');
  // Unele nume sunt alias-uri: `export { default } from './eighth-notes.mjs'`.
  const alias = src.match(/from '\.\/([a-z0-9-]+)\.mjs'/);
  if (alias && !src.includes('node:')) return readNode(alias[1]);
  const match = src.match(/node:\s*(\[[\s\S]*?\])\s*,\s*\n\s*aliases/) || src.match(/node:\s*(\[[\s\S]*?\])\s*\n\s*};/);
  if (!match) throw new Error(`Nu găsesc datele iconiței ${name}`);
  // Literal JS dintr-un pachet local (lucide), deci sigur de evaluat.
  return new Function(`return ${match[1]};`)();
}

const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

const entries = ICONS.map((name) => `  ${camel(name)}: '${readNode(name).map(toPath).join(' ')}',`);

const out = `// FIȘIER GENERAT de scripts/extract-map-icons.js — nu edita manual.
// Iconițe lucide (ISC License) convertite în căi SVG pentru Skia (grilă 24×24, stroke).
export const ICON_PATHS = {
${entries.join('\n')}
};
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out);
console.log(`✓ ${ICONS.length} iconițe scrise în ${path.relative(ROOT, OUT)}`);

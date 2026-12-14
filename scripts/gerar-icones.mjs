// Gera os ícones do app (PWA / tela de início do iPhone) a partir de um SVG.
// Uso: node scripts/gerar-icones.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp');

const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#111"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 24})" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <rect x="2" y="3" width="20" height="5" rx="1"/>
    <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/>
    <path d="M10 12h4"/>
  </g>
</svg>`;

const out = new URL('../web/public/icons/', import.meta.url);
const targets = [
  ['icon-192.png', 192, 120],
  ['icon-512.png', 512, 120],
  ['icon-maskable-512.png', 512, 150],
  ['apple-touch-icon.png', 180, 110],
];
for (const [name, size, pad] of targets) {
  await sharp(Buffer.from(svg(pad))).resize(size, size).png().toFile(fileURLToPath(new URL(name, out)));
}
console.log('ícones gerados');

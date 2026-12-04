export type ArtKind = 'ring' | 'necklace' | 'earrings' | 'bangle' | 'pendant' | 'bracelet' | 'mangalsutra' | 'nosepin';

export interface ArtOptions {
  kind: ArtKind;
  metal: 'yellow' | 'rose' | 'white';
  gem: 'diamond' | 'ruby' | 'emerald' | 'sapphire' | 'pearl' | 'none';
  variant: 0 | 1;
  seed: number;
}

const METAL = {
  yellow: ['#F6E2A1', '#D9B25A', '#A67C2E'],
  rose: ['#F7D3C3', '#D99A82', '#A8644F'],
  white: ['#F4F6F8', '#C9CED6', '#8B929C'],
};

const GEM = {
  diamond: ['#FFFFFF', '#DCEBFA', '#9DB8D6'],
  ruby: ['#FF8FA3', '#C8102E', '#7A0A1C'],
  emerald: ['#8FE3B5', '#1B8A5A', '#0B4D31'],
  sapphire: ['#9BB8FF', '#1F4FBF', '#0E2766'],
  pearl: ['#FFFFFF', '#F3EEE6', '#CFC6B8'],
  none: ['#000000', '#000000', '#000000'],
};

const BG = [
  ['#FBF8F2', '#EFE6D6'],
  ['#F6F1E8', '#E4D8C4'],
  ['#F9F5EE', '#EADFCF'],
];

function defs(o: ArtOptions) {
  const m = METAL[o.metal];
  const g = GEM[o.gem];
  const bg = BG[(o.seed + o.variant) % BG.length]!;
  return `
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="75%">
      <stop offset="0%" stop-color="${bg[0]}"/>
      <stop offset="100%" stop-color="${bg[1]}"/>
    </radialGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${m[0]}"/>
      <stop offset="45%" stop-color="${m[1]}"/>
      <stop offset="100%" stop-color="${m[2]}"/>
    </linearGradient>
    <linearGradient id="metal2" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${m[0]}"/>
      <stop offset="60%" stop-color="${m[1]}"/>
      <stop offset="100%" stop-color="${m[2]}"/>
    </linearGradient>
    <radialGradient id="gem" cx="40%" cy="35%" r="70%">
      <stop offset="0%" stop-color="${g[0]}"/>
      <stop offset="55%" stop-color="${g[1]}"/>
      <stop offset="100%" stop-color="${g[2]}"/>
    </radialGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="14"/>
      <feOffset dy="18"/>
      <feComponentTransfer><feFuncA type="linear" slope="0.18"/></feComponentTransfer>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`;
}

function gemCut(cx: number, cy: number, r: number, o: ArtOptions) {
  if (o.gem === 'none') return '';
  if (o.gem === 'pearl') return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#gem)" stroke="#BDB2A0" stroke-width="2"/><circle cx="${cx - r / 3}" cy="${cy - r / 3}" r="${r / 4}" fill="#fff" opacity=".8"/>`;
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(' ');
  const inner = Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i;
    return `${cx + r * 0.55 * Math.cos(a)},${cy + r * 0.55 * Math.sin(a)}`;
  }).join(' ');
  return `<polygon points="${pts}" fill="url(#gem)" stroke="#ffffff" stroke-opacity=".7" stroke-width="2"/>
    <polygon points="${inner}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5"/>
    <circle cx="${cx - r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.14}" fill="#fff" opacity=".9"/>`;
}

function ring(o: ArtOptions) {
  const tilt = o.variant ? 'rotate(-14 500 560)' : '';
  return `<g filter="url(#shadow)" transform="${tilt}">
    <ellipse cx="500" cy="600" rx="230" ry="210" fill="none" stroke="url(#metal)" stroke-width="46"/>
    <ellipse cx="500" cy="600" rx="230" ry="210" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6" transform="translate(-8 -10)"/>
    <path d="M430 400 L500 330 L570 400 Z" fill="url(#metal2)"/>
    ${gemCut(500, 335, 78, o)}
    ${o.gem !== 'none' ? [-1, 1].map((s) => gemCut(500 + s * 125, 395, 22, o)).join('') : ''}
  </g>`;
}

function necklace(o: ArtOptions) {
  const beads = Array.from({ length: 23 }, (_, i) => {
    const t = i / 22;
    const x = 200 + 600 * t;
    const y = 260 + 330 * Math.sin(Math.PI * t);
    const r = 14 + 8 * Math.sin(Math.PI * t);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#metal)"/>${o.gem !== 'none' && i % 3 === 1 ? gemCut(x, y + 34, 13, o) : ''}`;
  }).join('');
  return `<g filter="url(#shadow)">
    <path d="M170 220 Q500 ${o.variant ? 720 : 680} 830 220" fill="none" stroke="url(#metal)" stroke-width="10"/>
    ${beads}
    <path d="M440 640 Q500 760 560 640 Q500 700 440 640 Z" fill="url(#metal2)"/>
    ${gemCut(500, 690, 44, o)}
  </g>`;
}

function earrings(o: ArtOptions) {
  const one = (cx: number) => `
    <circle cx="${cx}" cy="300" r="26" fill="url(#metal)"/>
    <path d="M${cx} 326 L${cx} 400" stroke="${METAL[o.metal][1]}" stroke-width="10"/>
    <path d="M${cx - 90} 420 Q${cx} ${o.variant ? 760 : 720} ${cx + 90} 420 Z" fill="url(#metal2)" opacity=".95"/>
    ${gemCut(cx, 520, 46, o)}
    ${Array.from({ length: 5 }, (_, i) => `<circle cx="${cx - 72 + i * 36}" cy="${640 + (i % 2) * 18}" r="11" fill="url(#metal)"/>`).join('')}`;
  return `<g filter="url(#shadow)">${one(330)}${one(670)}</g>`;
}

function bangle(o: ArtOptions) {
  const offs = o.variant ? [-60, 60] : [-30, 30];
  return `<g filter="url(#shadow)">
    ${offs
      .map(
        (dx, k) => `<ellipse cx="${500 + dx}" cy="${560 + k * 20}" rx="270" ry="230" fill="none" stroke="url(#${k ? 'metal2' : 'metal'})" stroke-width="40"/>
      ${o.gem !== 'none' ? Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI + (Math.PI / 8) * i;
        return gemCut(500 + dx + 270 * Math.cos(a), 560 + k * 20 + 230 * Math.sin(a), 12, o);
      }).join('') : ''}`,
      )
      .join('')}
  </g>`;
}

function pendant(o: ArtOptions) {
  return `<g filter="url(#shadow)">
    <path d="M260 160 L500 ${o.variant ? 470 : 440} L740 160" fill="none" stroke="url(#metal)" stroke-width="7"/>
    <circle cx="500" cy="470" r="22" fill="none" stroke="url(#metal)" stroke-width="9"/>
    <path d="M500 500 C380 560 380 720 500 800 C620 720 620 560 500 500 Z" fill="url(#metal2)"/>
    <path d="M500 535 C420 585 420 700 500 760 C580 700 580 585 500 535 Z" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="4"/>
    ${gemCut(500, 645, 58, o)}
  </g>`;
}

function bracelet(o: ArtOptions) {
  const links = Array.from({ length: 11 }, (_, i) => {
    const x = 170 + i * 66;
    const y = 520 + (o.variant ? 40 : 0) * Math.sin(i / 2);
    return `<ellipse cx="${x}" cy="${y}" rx="38" ry="26" fill="none" stroke="url(#${i % 2 ? 'metal2' : 'metal'})" stroke-width="12"/>${o.gem !== 'none' && i % 2 === 0 ? gemCut(x, y, 12, o) : ''}`;
  }).join('');
  return `<g filter="url(#shadow)">${links}<rect x="860" y="505" width="40" height="30" rx="8" fill="url(#metal)"/></g>`;
}

function mangalsutra(o: ArtOptions) {
  const beads = Array.from({ length: 30 }, (_, i) => {
    const t = i / 29;
    const x = 210 + 580 * t;
    const y = 220 + 330 * Math.sin(Math.PI * t);
    return `<circle cx="${x}" cy="${y}" r="9" fill="${i % 5 === 0 ? 'url(#metal)' : '#1F1D1A'}"/>`;
  }).join('');
  return `<g filter="url(#shadow)">${beads}
    <circle cx="440" cy="${o.variant ? 640 : 620}" r="48" fill="url(#metal)"/>
    <circle cx="560" cy="${o.variant ? 640 : 620}" r="48" fill="url(#metal2)"/>
    ${gemCut(500, 700, 30, o)}
  </g>`;
}

function nosepin(o: ArtOptions) {
  return `<g filter="url(#shadow)">
    <circle cx="500" cy="480" r="120" fill="url(#metal)"/>
    ${Array.from({ length: 8 }, (_, i) => {
      const a = (Math.PI / 4) * i;
      return gemCut(500 + 80 * Math.cos(a), 480 + 80 * Math.sin(a), 22, o);
    }).join('')}
    ${gemCut(500, 480, 44, o)}
    <path d="M500 600 Q${o.variant ? 560 : 520} 720 500 800" stroke="url(#metal)" stroke-width="12" fill="none"/>
  </g>`;
}

const DRAW: Record<ArtKind, (o: ArtOptions) => string> = { ring, necklace, earrings, bangle, pendant, bracelet, mangalsutra, nosepin };

export function jewelleryArt(o: ArtOptions, label: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  ${defs(o)}
  <rect width="1000" height="1000" fill="url(#bg)"/>
  <ellipse cx="500" cy="880" rx="330" ry="34" fill="#000" opacity=".06"/>
  ${DRAW[o.kind](o)}
  <text x="40" y="960" font-family="Georgia, serif" font-size="22" fill="#8B8172" opacity=".75">${label} · Demo illustration</text>
</svg>`;
}

export function logoArt(initials: string, name: string, color = '#A67C2E') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
  <rect width="480" height="480" rx="96" fill="#1F1D1A"/>
  <circle cx="240" cy="210" r="120" fill="none" stroke="${color}" stroke-width="6"/>
  <text x="240" y="250" text-anchor="middle" font-family="Georgia, serif" font-size="120" fill="${color}">${initials}</text>
  <text x="240" y="400" text-anchor="middle" font-family="Georgia, serif" font-size="34" letter-spacing="6" fill="#F3E9D2">${name.toUpperCase()}</text>
</svg>`;
}

export function coverArt(title: string, subtitle: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1F1D1A"/><stop offset="100%" stop-color="#3A3026"/></linearGradient>
  <linearGradient id="au" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#F6E2A1"/><stop offset="100%" stop-color="#A67C2E"/></linearGradient></defs>
  <rect width="1600" height="900" fill="url(#g)"/>
  <circle cx="1250" cy="450" r="280" fill="none" stroke="url(#au)" stroke-width="10" opacity=".8"/>
  <circle cx="1250" cy="450" r="210" fill="none" stroke="url(#au)" stroke-width="3" opacity=".5"/>
  <text x="120" y="400" font-family="Georgia, serif" font-size="84" fill="#F3E9D2">${title}</text>
  <text x="120" y="480" font-family="Georgia, serif" font-size="36" fill="#D9B25A" letter-spacing="4">${subtitle.toUpperCase()}</text>
  <text x="120" y="820" font-family="Georgia, serif" font-size="22" fill="#8B8172">Demo illustration</text>
</svg>`;
}

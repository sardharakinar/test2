const path = require('path');
const sharp = require(path.join(__dirname, '../../apps/backend/node_modules/sharp'));

const W = 1200, H = 1600;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function chain(d, width, id) {
  return `<path d="${d}" fill="none" stroke="#2a1d08" stroke-opacity=".55" stroke-width="${width + 6}" stroke-linecap="round" filter="url(#soft)" transform="translate(6 10)"/>
  <path d="${d}" fill="none" stroke="url(#${id})" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="0.1 ${width * 1.25}"/>
  <path d="${d}" fill="none" stroke="#fff6d6" stroke-opacity=".75" stroke-width="${width * 0.32}" stroke-linecap="round" stroke-dasharray="0.1 ${width * 1.25}" transform="translate(-${width * 0.18} -${width * 0.2})"/>`;
}

function gem(cx, cy, r, c1, c2) {
  const pts = [];
  for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i + Math.PI / 8; pts.push(`${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`); }
  const inner = [];
  for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i + Math.PI / 8; inner.push(`${cx + r * 0.55 * Math.cos(a)},${cy + r * 0.55 * Math.sin(a)}`); }
  return `<circle cx="${cx}" cy="${cy}" r="${r * 1.28}" fill="url(#gold)" />
  <circle cx="${cx}" cy="${cy}" r="${r * 1.28}" fill="none" stroke="#5a3d0c" stroke-width="3"/>
  <polygon points="${pts.join(' ')}" fill="${c1}"/>
  <polygon points="${inner.join(' ')}" fill="${c2}" opacity=".85"/>
  ${pts.map((p, i) => `<line x1="${p.split(',')[0]}" y1="${p.split(',')[1]}" x2="${inner[i].split(',')[0]}" y2="${inner[i].split(',')[1]}" stroke="#ffffff" stroke-opacity=".25" stroke-width="2"/>`).join('')}
  <ellipse cx="${cx - r * 0.3}" cy="${cy - r * 0.35}" rx="${r * 0.28}" ry="${r * 0.14}" fill="#fff" opacity=".7" transform="rotate(-30 ${cx - r * 0.3} ${cy - r * 0.35})"/>
  <circle cx="${cx + r * 0.42}" cy="${cy + r * 0.3}" r="${r * 0.07}" fill="#fff" opacity=".9"/>`;
}

function sparkle(x, y, s) {
  return `<g transform="translate(${x} ${y})" opacity=".9"><path d="M0 -${s} L${s * 0.12} -${s * 0.12} L${s} 0 L${s * 0.12} ${s * 0.12} L0 ${s} L-${s * 0.12} ${s * 0.12} L-${s} 0 L-${s * 0.12} -${s * 0.12}Z" fill="#fffbe8"/><circle r="${s * 0.18}" fill="#fff"/></g>`;
}

let bokeh = '';
for (let i = 0; i < 26; i++) {
  const x = rnd() * W, y = rnd() * H, r = 18 + rnd() * 70;
  const c = rnd() > 0.5 ? '#f3c96b' : '#8fb4ff';
  bokeh += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}" fill="${c}" opacity="${(0.05 + rnd() * 0.12).toFixed(2)}"/>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="bg" cx="58%" cy="38%" r="85%">
    <stop offset="0" stop-color="#2b3358"/><stop offset=".45" stop-color="#1a1f38"/><stop offset="1" stop-color="#0b0d19"/>
  </radialGradient>
  <linearGradient id="fold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".06"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff1b8"/><stop offset=".3" stop-color="#e7b54a"/><stop offset=".6" stop-color="#b9832a"/><stop offset=".85" stop-color="#f6d27a"/><stop offset="1" stop-color="#8a5c17"/>
  </linearGradient>
  <linearGradient id="g1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8741f"/><stop offset=".5" stop-color="#f5cf6e"/><stop offset="1" stop-color="#b98428"/></linearGradient>
  <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8923a"/><stop offset=".5" stop-color="#ffe39a"/><stop offset="1" stop-color="#9a6a1c"/></linearGradient>
  <linearGradient id="pearl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e9e3d6"/><stop offset="1" stop-color="#a9a291"/></linearGradient>
  <linearGradient id="ringband" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#7a5013"/><stop offset=".2" stop-color="#f7d982"/><stop offset=".45" stop-color="#b47f27"/><stop offset=".7" stop-color="#ffe9a8"/><stop offset="1" stop-color="#6e4810"/>
  </linearGradient>
  <filter id="blur"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .05 0"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<path d="M-100 300 C 300 200, 700 520, 1300 380 L1300 640 C 800 760, 400 460, -100 600Z" fill="url(#fold)"/>
<path d="M-100 1050 C 400 950, 800 1250, 1300 1100 L1300 1300 C 800 1420, 400 1150, -100 1260Z" fill="url(#fold)"/>
<g filter="url(#blur)">${bokeh}</g>

${chain('M 120 -40 C 260 520, 520 760, 640 780 C 760 760, 1020 520, 1140 -40', 20, 'g1')}
${chain('M 40 -40 C 160 700, 480 1010, 640 1020 C 800 1010, 1120 700, 1180 -40', 16, 'g2')}
<g>${(() => { let s = ''; const n = 56; for (let i = 0; i <= n; i++) { const t = i / n; const x = 260 + 760 * t; const y = -40 + 1120 * Math.sin(Math.PI * t) * 0.9 + 60 * Math.sin(Math.PI * t); s += `<circle cx="${(x + 6).toFixed(1)}" cy="${(y + 10).toFixed(1)}" r="12" fill="#000" opacity=".35" filter="url(#soft)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="url(#pearl)"/><circle cx="${(x - 5).toFixed(1)}" cy="${(y - 5).toFixed(1)}" r="3.5" fill="#fff" opacity=".9"/>`; } return s; })()}</g>

<path d="M640 780 L640 840" stroke="url(#gold)" stroke-width="6"/>
${gem(640, 900, 62, '#1f56c9', '#5c9efc')}

<g transform="translate(330 1300) rotate(-14)">
  <ellipse cx="0" cy="24" rx="190" ry="70" fill="#000" opacity=".45" filter="url(#soft)"/>
  <ellipse cx="0" cy="0" rx="180" ry="62" fill="none" stroke="url(#ringband)" stroke-width="34"/>
  <ellipse cx="0" cy="-6" rx="180" ry="62" fill="none" stroke="#fff4cc" stroke-opacity=".5" stroke-width="5"/>
</g>
<g transform="translate(345 1210)">${gem(0, 0, 48, '#e8f1ff', '#ffffff')}</g>

<g transform="translate(900 1330) rotate(18)">
  <ellipse cx="0" cy="18" rx="120" ry="44" fill="#000" opacity=".45" filter="url(#soft)"/>
  <ellipse cx="0" cy="0" rx="112" ry="40" fill="none" stroke="url(#ringband)" stroke-width="22"/>
  ${Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (Math.PI / 8) * i; return `<circle cx="${(112 * Math.cos(a)).toFixed(1)}" cy="${(40 * Math.sin(a)).toFixed(1)}" r="9" fill="#f4f8ff" stroke="#c9a14a" stroke-width="2"/>`; }).join('')}
</g>

${sparkle(612, 862, 26)}${sparkle(318, 1182, 30)}${sparkle(860, 300, 14)}${sparkle(520, 640, 12)}${sparkle(980, 1300, 16)}
<rect width="${W}" height="${H}" filter="url(#grain)"/>
</svg>`;

const out = path.join(__dirname, '../../apps/admin/public/login-photo.webp');
sharp(Buffer.from(svg)).webp({ quality: 82 }).toFile(out).then((i) => console.log(out, i.width, i.height, i.size));

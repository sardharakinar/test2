const fs = require('node:fs');
const path = require('node:path');
const PDFDocument = require('pdfkit');
const PptxGenJS = require('pptxgenjs');
const { parseSvg, drawSvg, topOf, hex, writePptx } = require('./pptx-kit.cjs');

const root = path.resolve(__dirname, '..', '..');
const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'guides.json'), 'utf8'));
const out = path.join(root, config.output.replace(/\.pdf$/, '.pptx'));
const FONTS = path.join(__dirname, 'fonts');

const C = {
  ink: '#161618',
  muted: '#6F6F79',
  subtle: '#76767F',
  gold: '#C48C1F',
  goldLight: '#D9B25A',
  ivory: '#FAF9F8',
  border: '#E4E4E4',
};

const SPLITS = { 'change-effects': [1160, 1705] };
const PX_W = 1800;
const PX_H = 1240;
const SW = 13.333;
const SH = (SW * PX_H) / PX_W;
const S = SW / PX_W;

const meter = new PDFDocument({ autoFirstPage: false });
meter.registerFont('body', path.join(FONTS, 'Poppins-Regular.ttf'));
meter.registerFont('semi', path.join(FONTS, 'Poppins-Medium.ttf'));
meter.registerFont('bold', path.join(FONTS, 'Poppins-SemiBold.ttf'));
meter.registerFont('display', path.join(FONTS, 'CormorantGaramond-SemiBold.ttf'));
meter.registerFont('displayItalic', path.join(FONTS, 'CormorantGaramond-Medium.ttf'));
const measure = (key, size, str, spacing) => {
  meter.font(key).fontSize(size);
  return {
    width: meter.widthOfString(str, { characterSpacing: spacing || 0 }),
    ascent: (meter._font.ascender / 1000) * size,
    lineHeight: meter.currentLineHeight(true),
  };
};

const pres = new PptxGenJS();
pres.defineLayout({ name: 'GUIDE', width: SW, height: SH });
pres.layout = 'GUIDE';
pres.title = config.title;

const text = (slide, str, o) => slide.addText(str, { margin: 0, valign: 'top', isTextBox: true, fit: 'none', ...o });

function cover() {
  const s = pres.addSlide();
  s.background = { color: hex(C.ink) };
  s.addShape(pres.ShapeType.ellipse, { x: SW - 5.6, y: SH / 2 - 3.4, w: 6.8, h: 6.8, fill: { type: 'none' }, line: { color: hex(C.goldLight), width: 3, transparency: 40 } });
  s.addShape(pres.ShapeType.ellipse, { x: SW - 4.9, y: SH / 2 - 2.7, w: 5.4, h: 5.4, fill: { type: 'none' }, line: { color: hex(C.goldLight), width: 1, transparency: 65 } });
  text(s, 'JEWELLERYHUB', { x: 0.9, y: 2.2, w: 6, h: 0.35, fontFace: 'Poppins', fontSize: 14, color: hex(C.goldLight), charSpacing: 5 });
  text(s, config.title, { x: 0.9, y: 2.65, w: 7, h: 1.1, fontFace: 'Cormorant Garamond SemiBold', fontSize: 54, color: hex(C.ivory) });
  text(s, config.subtitle.replace(/ — plus the original project requirements\./, '.'), { x: 0.9, y: 3.9, w: 6.6, h: 1.8, fontFace: 'Poppins', fontSize: 17, color: 'D6D6DA', lineSpacingMultiple: 1.2 });
  text(s, `Updated ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`, { x: 0.9, y: SH - 1.1, w: 6, h: 0.35, fontFace: 'Poppins', fontSize: 12, color: 'A4A4AC' });
}

function contents(entries) {
  const s = pres.addSlide();
  s.background = { color: hex(C.ivory) };
  text(s, 'CONTENTS', { x: 0.9, y: 0.8, w: 4, h: 0.3, fontFace: 'Poppins Medium', fontSize: 12, color: hex(C.gold), charSpacing: 4 });
  text(s, 'What is inside', { x: 0.9, y: 1.15, w: 8, h: 0.8, fontFace: 'Cormorant Garamond SemiBold', fontSize: 40, color: hex(C.ink) });
  let y = 2.3;
  for (const e of entries) {
    text(s, e.title, { x: 0.9, y, w: 6.2, h: 0.4, fontFace: 'Poppins', fontSize: 16, color: hex(C.ink) });
    text(s, e.audience, { x: 7.3, y: y + 0.04, w: 3.6, h: 0.4, fontFace: 'Poppins', fontSize: 13, color: hex(C.subtle) });
    text(s, String(e.slide), { x: 11.2, y, w: 1.2, h: 0.4, fontFace: 'Poppins SemiBold', fontSize: 16, color: hex(C.ink), align: 'right' });
    s.addShape(pres.ShapeType.line, { x: 0.9, y: y + 0.5, w: 11.5, h: 0, line: { color: hex(C.border), width: 0.75 } });
    y += 0.68;
  }
}

function guideSlides(g) {
  const svgFile = path.join(root, g.image.replace(/\.png$/, '.svg'));
  const { root: svgRoot, items } = parseSvg(fs.readFileSync(svgFile, 'utf8'));
  const W = parseFloat(svgRoot.width);
  const H = parseFloat(svgRoot.height);
  const bgIndex = items.findIndex((el) => el.tag === 'rect' && parseFloat(el.width) >= W && parseFloat(el.height) >= H);
  const bg = bgIndex >= 0 ? items[bgIndex].fill : C.ivory;
  const rest = items.filter((_, i) => i !== bgIndex);
  const name = path.basename(svgFile, '.svg');
  const cuts = SPLITS[name];
  const parts = [];
  if (!cuts) {
    parts.push({ els: rest, dy: 0 });
  } else {
    const header = rest.filter((el) => topOf(el) < 150);
    const body = rest.filter((el) => topOf(el) >= 150);
    const edges = [150, ...cuts, Infinity];
    for (let i = 0; i < edges.length - 1; i++) {
      const slice = body.filter((el) => topOf(el) >= edges[i] && topOf(el) < edges[i + 1]);
      if (i === 0) parts.push({ els: [...header, ...slice], dy: 0 });
      else parts.push({ els: [...header, ...slice], dy: 175 - edges[i], keepHeader: header });
    }
  }
  for (const p of parts) {
    const s = pres.addSlide();
    s.background = { color: hex(bg) };
    if (p.keepHeader) {
      drawSvg(pres, s, p.keepHeader, { scale: S, measure });
      drawSvg(pres, s, p.els.filter((el) => !p.keepHeader.includes(el)), { scale: S, dy: p.dy, measure });
    } else {
      drawSvg(pres, s, p.els, { scale: S, dy: p.dy, measure });
    }
    s.addNotes(`${g.title} — for: ${g.audience}. Diagram source: docs/images/${name}.py (regenerate the SVG/PNG from it) or edit the shapes here.`);
  }
}

function build() {
  cover();
  let next = 3;
  const plan = config.guides.map((g) => {
    const count = (SPLITS[path.basename(g.image, '.png')]?.length ?? 0) + 1;
    const e = { title: g.title, audience: g.audience, slide: next };
    next += count;
    return e;
  });
  contents(plan);
  for (const g of config.guides) guideSlides(g);
  return writePptx(pres, out).then(() => console.log(`Wrote ${path.relative(root, out)}`));
}

module.exports = build;
if (require.main === module) build().catch((e) => { console.error(e); process.exit(1); });

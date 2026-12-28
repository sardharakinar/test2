const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const PDFDocument = require('pdfkit');

const config = require('./guides.json');
const out = path.join(root, config.output);

const BRAND_FONTS = path.join(__dirname, 'fonts');
const FONT_DIR = process.env.FONT_DIR || 'C:/Windows/Fonts';
const fonts = {
  body: path.join(BRAND_FONTS, 'Poppins-Regular.ttf'),
  bold: path.join(BRAND_FONTS, 'Poppins-SemiBold.ttf'),
  display: path.join(BRAND_FONTS, 'CormorantGaramond-SemiBold.ttf'),
  displayBold: path.join(BRAND_FONTS, 'CormorantGaramond-SemiBold.ttf'),
  mono: path.join(FONT_DIR, 'consola.ttf'),
};

const C = {
  ink: '#161618',
  muted: '#6F6F79',
  subtle: '#76767F',
  gold: '#C48C1F',
  goldLight: '#D9B25A',
  ivory: '#FAF9F8',
  soft: '#F5F5F6',
  border: '#E4E4E4',
};

const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40, bufferPages: true, autoFirstPage: false, info: { Title: config.title, Author: 'JewelleryHub' } });
for (const [name, file] of Object.entries(fonts)) {
  if (!fs.existsSync(file)) throw new Error(`Font not found: ${file}. Brand fonts live in tools/guide-pdf/fonts; set FONT_DIR to a folder containing consola.ttf.`);
  doc.registerFont(name, file);
}
doc.pipe(fs.createWriteStream(out));

const tocEntries = [];

function cover() {
  doc.addPage({ size: 'A4', layout: 'landscape', margin: 0 });
  const W = doc.page.width;
  const H = doc.page.height;
  doc.rect(0, 0, W, H).fill(C.ink);
  doc.circle(W - 170, H / 2, 190).lineWidth(3).strokeColor(C.goldLight).strokeOpacity(0.6).stroke();
  doc.circle(W - 170, H / 2, 140).lineWidth(1).strokeOpacity(0.35).stroke();
  doc.strokeOpacity(1);
  doc.font('body').fontSize(12).fillColor(C.goldLight).text('JEWELLERYHUB', 70, 150, { characterSpacing: 4 });
  doc.font('display').fontSize(44).fillColor(C.ivory).text(config.title, 70, 180, { width: W - 420 });
  doc.font('body').fontSize(15).fillColor('#D6D6DA').text(config.subtitle, 70, doc.y + 14, { width: W - 420 });
  doc.font('body').fontSize(11).fillColor('#A4A4AC').text(`Generated ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`, 70, H - 90);
}

function contents() {
  doc.addPage({ size: 'A4', layout: 'portrait', margin: 60 });
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.ivory);
  doc.font('body').fontSize(11).fillColor(C.gold).text('CONTENTS', 60, 70, { characterSpacing: 3 });
  doc.font('display').fontSize(30).fillColor(C.ink).text('What is inside', 60, 92);
  return doc.bufferedPageRange().count - 1;
}

function fillContents(pageIndex) {
  doc.switchToPage(pageIndex);
  let y = 160;
  let section = null;
  for (const e of tocEntries) {
    if (e.section !== section) {
      section = e.section;
      y += 10;
      doc.font('bold').fontSize(11).fillColor(C.gold).text(section.toUpperCase(), 60, y, { characterSpacing: 2, lineBreak: false });
      y += 24;
    }
    doc.font('body').fontSize(12).fillColor(C.ink).text(e.title, 76, y + 1, { width: 258, lineBreak: false, ellipsis: true });
    doc.font('body').fontSize(10).fillColor(C.subtle).text(e.audience ?? '', 340, y + 2, { width: 140, lineBreak: false, ellipsis: true });
    doc.font('bold').fontSize(12).fillColor(C.ink).text(String(e.page), 480, y, { width: 55, align: 'right', lineBreak: false });
    doc.moveTo(76, y + 20).lineTo(535, y + 20).lineWidth(0.5).strokeColor(C.border).stroke();
    y += 30;
  }
}

function imagePage(g) {
  const img = path.join(root, g.image);
  const meta = doc.openImage(img);
  doc.addPage({ size: 'A4', layout: meta.height > meta.width ? 'portrait' : 'landscape', margin: 30 });
  const W = doc.page.width;
  const H = doc.page.height;
  doc.rect(0, 0, W, H).fill(C.ivory);
  doc.font('display').fontSize(18).fillColor(C.ink).text(g.title, 30, 22, { lineBreak: false });
  doc.font('body').fontSize(10).fillColor(C.muted).text(`For: ${g.audience}`, 30, 46, { lineBreak: false });
  const top = 66;
  doc.image(meta, 30, top, { fit: [W - 60, H - top - 36], align: 'center', valign: 'top' });
  tocEntries.push({ section: 'Guides', title: g.title, audience: g.audience, page: doc.bufferedPageRange().count });
}

function renderInline(text, opts) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  parts.forEach((p, i) => {
    const bold = p.startsWith('**') && p.endsWith('**');
    const clean = (bold ? p.slice(2, -2) : p).replace(/`([^`]+)`/g, '$1');
    doc.font(bold ? 'bold' : opts.font ?? 'body').text(clean, { ...opts, continued: i < parts.length - 1 });
  });
}

function appendix(a) {
  doc.addPage({ size: 'A4', layout: 'portrait', margin: 56 });
  const startPage = doc.bufferedPageRange().count;
  tocEntries.push({ section: 'Appendix', title: a.title, audience: a.audience, page: startPage });
  const left = 56;
  const width = doc.page.width - 112;
  const lines = fs.readFileSync(path.join(root, a.file), 'utf8').replace(/\r\n/g, '\n').split('\n');
  let inCode = false;
  let code = [];
  const ensure = (h) => {
    if (doc.y + h > doc.page.height - 70) doc.addPage({ size: 'A4', layout: 'portrait', margin: 56 });
  };
  const flushCode = () => {
    if (!code.length) return;
    doc.font('mono').fontSize(8.5);
    const h = doc.heightOfString(code.join('\n'), { width: width - 20 }) + 16;
    ensure(Math.min(h, 200));
    const y0 = doc.y;
    doc.fillColor(C.ink).text(code.join('\n'), left + 10, y0 + 8, { width: width - 20 });
    const y1 = doc.y + 8;
    if (doc.bufferedPageRange().count === doc.bufferedPageRange().count && y1 > y0) {
      doc.save().rect(left, y0, width, y1 - y0).fillOpacity(0.08).fill(C.gold).restore();
    }
    doc.y = y1 + 6;
    code = [];
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.startsWith('```')) {
      if (inCode) flushCode();
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    if (!line.trim()) {
      doc.moveDown(0.35);
      continue;
    }
    if (/^---+$/.test(line.trim())) {
      ensure(16);
      doc.moveTo(left, doc.y + 4).lineTo(left + width, doc.y + 4).lineWidth(0.5).strokeColor(C.border).stroke();
      doc.y += 12;
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const size = [0, 20, 15, 12.5, 11][level];
      ensure(size * 3);
      doc.moveDown(level <= 2 ? 0.8 : 0.4);
      doc.font(level <= 2 ? 'displayBold' : 'bold').fontSize(size).fillColor(level === 1 ? C.gold : C.ink).text(h[2].replace(/\*\*/g, ''), left, doc.y, { width });
      doc.moveDown(0.25);
      continue;
    }
    if (line.trim().startsWith('|')) {
      ensure(14);
      if (/^\|[\s:|-]+\|$/.test(line.trim())) continue;
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim().replace(/\*\*/g, ''));
      doc.font('body').fontSize(9.5).fillColor(C.ink).text(cells.join('   ·   '), left + 12, doc.y, { width: width - 12 });
      continue;
    }
    const bullet = line.match(/^(\s*)[-*]\s+(.*)$/);
    const num = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
    doc.fontSize(10).fillColor(C.ink);
    if (bullet || num) {
      const indent = left + 10 + Math.min(3, Math.floor((bullet ?? num)[1].length / 2)) * 14;
      ensure(14);
      const marker = bullet ? '•' : `${num[2]}.`;
      const y = doc.y;
      doc.font('body').fillColor(C.gold).text(marker, indent, y, { width: 18, lineBreak: false });
      doc.fillColor(C.ink);
      doc.x = indent + 18;
      doc.y = y;
      renderInline(bullet ? bullet[2] : num[3], { width: width - (indent - left) - 18 });
      continue;
    }
    ensure(14);
    doc.x = left;
    renderInline(line.trim(), { width });
  }
  flushCode();
}

function footers() {
  const range = doc.bufferedPageRange();
  for (let i = 1; i < range.count; i++) {
    doc.switchToPage(i);
    const W = doc.page.width;
    const H = doc.page.height;
    const m = doc.page.margins;
    doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };
    doc.font('body').fontSize(8.5).fillColor(C.subtle);
    doc.text('JewelleryHub · Guides', 30, H - 22, { lineBreak: false });
    doc.text(`${i + 1} / ${range.count}`, W - 130, H - 22, { width: 100, align: 'right', lineBreak: false });
    doc.page.margins = m;
  }
}

cover();
const tocIndex = contents();
for (const g of config.guides) imagePage(g);
for (const a of config.appendix ?? []) appendix(a);
fillContents(tocIndex);
footers();
doc.end();
console.log(`Wrote ${path.relative(root, out)}`);
require('./guides-pptx.cjs')().catch((e) => {
  console.error(e);
  process.exit(1);
});

const fs = require('node:fs');
const JSZip = require('jszip');
const PptxGenJS = require('pptxgenjs');

const FACES = {
  body: { face: 'Poppins' },
  bold: { face: 'Poppins SemiBold' },
  semi: { face: 'Poppins Medium' },
  display: { face: 'Cormorant Garamond SemiBold' },
  displayBold: { face: 'Cormorant Garamond SemiBold' },
  displayItalic: { face: 'Cormorant Garamond Medium', italic: true },
  mono: { face: 'Consolas' },
};

const hex = (c) => String(c || '#000000').replace('#', '').toUpperCase().replace(/^([0-9A-F])([0-9A-F])([0-9A-F])$/, '$1$1$2$2$3$3');
const PT = 1 / 72;

function recorder(pdf, sharp) {
  const pages = [];
  let page = null;
  let pending = [];
  let st = { fill: '#000000', stroke: '#000000', fillOpacity: 1, strokeOpacity: 1, lineWidth: 1, font: 'body', size: 12, clip: null };
  const stack = [];
  const push = (op) => page && page.ops.push(op);

  const intersect = (a, b) => {
    if (!a) return b;
    if (!b) return a;
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) };
  };
  const bounds = (s) => (s.kind === 'circle' ? { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 } : { x: s.x, y: s.y, w: s.w, h: s.h });

  const hooks = {
    addPage: () => {
      page = { ops: [], bg: null };
      pages.push(page);
    },
    font: (a) => { st.font = a[0]; if (a[1]) st.size = a[1]; },
    fontSize: (a) => { st.size = a[0]; },
    fillColor: (a) => { st.fill = a[0]; if (a[1] != null) st.fillOpacity = a[1]; },
    strokeColor: (a) => { st.stroke = a[0]; if (a[1] != null) st.strokeOpacity = a[1]; },
    fillOpacity: (a) => { st.fillOpacity = a[0]; },
    strokeOpacity: (a) => { st.strokeOpacity = a[0]; },
    opacity: (a) => { st.fillOpacity = a[0]; st.strokeOpacity = a[0]; },
    lineWidth: (a) => { st.lineWidth = a[0]; },
    save: () => { stack.push({ ...st }); },
    restore: () => { st = stack.pop() || st; },
    rect: (a) => pending.push({ kind: 'rect', x: a[0], y: a[1], w: a[2], h: a[3], r: 0 }),
    roundedRect: (a) => pending.push({ kind: 'rect', x: a[0], y: a[1], w: a[2], h: a[3], r: a[4] || 0 }),
    circle: (a) => pending.push({ kind: 'circle', cx: a[0], cy: a[1], r: a[2] }),
    moveTo: (a) => pending.push({ kind: 'poly', pts: [[a[0], a[1]]] }),
    lineTo: (a) => { const last = pending[pending.length - 1]; if (last && last.kind === 'poly') last.pts.push([a[0], a[1]]); },
    clip: () => {
      const b = pending.filter((s) => s.kind !== 'poly').map(bounds)[0];
      st.clip = intersect(st.clip, b);
      pending = [];
    },
    fill: (a) => {
      if (typeof a[0] === 'string') st.fill = a[0];
      for (const s of pending) {
        if (s.kind === 'poly') continue;
        let b = bounds(s);
        if (st.clip) b = intersect(st.clip, b);
        if (!b.w || !b.h) continue;
        const full = s.kind === 'rect' && !s.r && s.x <= 0 && s.y <= 0 && pdf.page && s.w >= pdf.page.width && s.h >= pdf.page.height;
        if (full && st.fillOpacity >= 1) { page.bg = st.fill; page.ops.length = 0; continue; }
        push({ t: 'shape', kind: s.kind, ...b, r: st.clip && s.kind === 'rect' ? 0 : s.r, fill: st.fill, fillOpacity: st.fillOpacity });
      }
      pending = [];
    },
    stroke: () => {
      for (const s of pending) {
        if (s.kind === 'poly') {
          for (let i = 1; i < s.pts.length; i++) push({ t: 'line', x1: s.pts[i - 1][0], y1: s.pts[i - 1][1], x2: s.pts[i][0], y2: s.pts[i][1], color: st.stroke, width: st.lineWidth, opacity: st.strokeOpacity });
          continue;
        }
        push({ t: 'shape', kind: s.kind, ...bounds(s), r: s.r || 0, line: st.stroke, lineWidth: st.lineWidth, lineOpacity: st.strokeOpacity });
      }
      pending = [];
    },
    image: (a) => {
      const [src, x, y, o = {}] = a;
      push({ t: 'image', src, x: x ?? pdf.x, y: y ?? pdf.y, w: o.width, clip: st.clip });
    },
  };

  const proxy = new Proxy(pdf, {
    get(target, key) {
      const v = target[key];
      if (typeof v !== 'function') return v;
      return (...a) => {
        if (key === 'text') {
          const [str, x, y, o = {}] = typeof a[1] === 'object' ? [a[0], undefined, undefined, a[1]] : a;
          const opts = { ...o };
          const px = x ?? target.x;
          const py = y ?? target.y;
          const single = opts.lineBreak === false && !opts.width;
          const width = opts.width ?? target.widthOfString(String(str), opts) + 2;
          const height = target.heightOfString(String(str), { ...opts, width });
          push({ t: 'text', str: String(str), x: px, y: py, w: width, h: height, font: st.font, size: st.size, color: st.fill, opacity: st.fillOpacity, align: opts.align, spacing: opts.characterSpacing, lineGap: opts.lineGap ?? 0, lineHeight: target.currentLineHeight(true), single: opts.lineBreak === false || single });
        } else if (hooks[key]) {
          hooks[key](a);
        }
        const r = v.apply(target, a);
        return r === target ? proxy : r;
      };
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  });

  async function save(file, { width, height, title }) {
    const pres = new PptxGenJS();
    pres.defineLayout({ name: 'DOC', width: width * PT, height: height * PT });
    pres.layout = 'DOC';
    pres.title = title;
    for (const p of pages) {
      const slide = pres.addSlide();
      if (p.bg) slide.background = { color: hex(p.bg) };
      for (const op of p.ops) {
        if (op.t === 'shape') {
          const o = { x: op.x * PT, y: op.y * PT, w: op.w * PT, h: op.h * PT };
          if (op.fill) o.fill = { color: hex(op.fill), transparency: Math.round((1 - op.fillOpacity) * 100) };
          else o.fill = { type: 'none' };
          if (op.line) o.line = { color: hex(op.line), width: op.lineWidth, transparency: Math.round((1 - op.lineOpacity) * 100) };
          else o.line = { type: 'none' };
          if (op.kind === 'circle') slide.addShape(pres.ShapeType.ellipse, o);
          else if (op.r) slide.addShape(pres.ShapeType.roundRect, { ...o, rectRadius: Math.min(op.r, op.w / 2, op.h / 2) * PT });
          else slide.addShape(pres.ShapeType.rect, o);
        } else if (op.t === 'line') {
          slide.addShape(pres.ShapeType.line, { x: Math.min(op.x1, op.x2) * PT, y: Math.min(op.y1, op.y2) * PT, w: Math.abs(op.x2 - op.x1) * PT, h: Math.abs(op.y2 - op.y1) * PT, flipH: op.x2 < op.x1, flipV: op.y2 < op.y1, line: { color: hex(op.color), width: op.width, transparency: Math.round((1 - op.opacity) * 100) } });
        } else if (op.t === 'image') {
          const meta = await sharp(op.src).metadata();
          const scale = op.w / meta.width;
          const full = { x: op.x, y: op.y, w: op.w, h: meta.height * scale };
          const vis = op.clip ? intersect(op.clip, full) : full;
          if (!vis.w || !vis.h) continue;
          const left = Math.round((vis.x - full.x) / scale);
          const top = Math.round((vis.y - full.y) / scale);
          const cw = Math.min(meta.width - left, Math.round(vis.w / scale));
          const ch = Math.min(meta.height - top, Math.round(vis.h / scale));
          const buf = await sharp(op.src).extract({ left, top, width: cw, height: ch }).jpeg({ quality: 88 }).toBuffer();
          slide.addImage({ data: 'image/jpeg;base64,' + buf.toString('base64'), x: vis.x * PT, y: vis.y * PT, w: vis.w * PT, h: vis.h * PT });
        } else if (op.t === 'text') {
          const f = FACES[op.font] || FACES.body;
          slide.addText(op.str, {
            x: op.x * PT,
            y: op.y * PT,
            w: op.w * PT,
            h: Math.max(op.h, op.lineHeight) * PT,
            margin: 0,
            fontFace: f.face,
            italic: !!f.italic,
            fontSize: op.size,
            color: hex(op.color),
            transparency: Math.round((1 - op.opacity) * 100),
            align: op.align === 'right' ? 'right' : op.align === 'center' ? 'center' : 'left',
            valign: 'top',
            charSpacing: op.spacing || undefined,
            lineSpacing: op.lineHeight + op.lineGap,
            wrap: !op.single,
            fit: 'none',
            isTextBox: true,
          });
        }
      }
    }
    await writePptx(pres, file);
  }

  return { proxy, save };
}

async function writePptx(pres, file) {
  const zip = await JSZip.loadAsync(await pres.write({ outputType: 'nodebuffer' }));
  const clean = new JSZip();
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    clean.file(entry.name, await entry.async('nodebuffer'), { createFolders: false });
  }
  fs.writeFileSync(file, await clean.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

function parseAttrs(s) {
  const o = {};
  for (const m of s.matchAll(/([\w:-]+)="([^"]*)"/g)) o[m[1]] = m[2];
  return o;
}

const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&amp;/g, '&');

function parseSvg(svg) {
  const items = [];
  const stack = [{}];
  let inDefs = false;
  let text = null;
  const inherit = ['font-size', 'font-weight', 'font-family', 'fill', 'filter', 'text-anchor', 'letter-spacing', 'font-style', 'opacity'];
  const re = /<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  let root = null;
  while ((m = re.exec(svg))) {
    if (m[5] != null) {
      if (text) text.str += m[5];
      continue;
    }
    const [, close, tag, rawAttrs, self] = m;
    if (tag === 'defs') { inDefs = !close; continue; }
    if (inDefs) continue;
    if (close) {
      if (tag === 'g') stack.pop();
      if (tag === 'text' && text) { text.str = unescape(text.str); items.push(text); text = null; }
      continue;
    }
    const attrs = parseAttrs(rawAttrs);
    const ctx = stack[stack.length - 1];
    const merged = { ...ctx };
    for (const k of inherit) if (attrs[k] != null) merged[k] = attrs[k];
    if (tag === 'svg') { root = attrs; stack.push(merged); continue; }
    if (tag === 'g') { if (!self) stack.push(merged); continue; }
    const el = { tag, ...merged, ...attrs, shadow: merged.filter ? true : false };
    if (tag === 'text') {
      if (self) continue;
      text = { ...el, str: '' };
      continue;
    }
    items.push(el);
  }
  return { root, items };
}

function topOf(el) {
  const n = (k) => parseFloat(el[k] || 0);
  if (el.tag === 'rect') return n('y');
  if (el.tag === 'circle') return n('cy') - n('r');
  if (el.tag === 'line') return Math.min(n('y1'), n('y2'));
  if (el.tag === 'text') return n('y') - n('font-size');
  if (el.tag === 'path') return Math.min(...(el.d.match(/-?[\d.]+/g) || [0]).filter((_, i) => i % 2 === 1).map(Number));
  return 0;
}

function svgFaces(el) {
  const fam = el['font-family'] || '';
  const w = parseInt(el['font-weight'] || '400', 10);
  if (/Cormorant/i.test(fam)) return { face: w >= 600 ? 'Cormorant Garamond SemiBold' : 'Cormorant Garamond Medium', key: w >= 600 ? 'display' : 'displayItalic', italic: el['font-style'] === 'italic' };
  if (w >= 600) return { face: 'Poppins SemiBold', key: 'bold' };
  if (w >= 500) return { face: 'Poppins Medium', key: 'semi' };
  return { face: 'Poppins', key: 'body' };
}

function drawSvg(pres, slide, items, { scale, dx = 0, dy = 0, measure }) {
  const X = (v) => (parseFloat(v) + dx) * scale;
  const Y = (v) => (parseFloat(v) + dy) * scale;
  const L = (v) => parseFloat(v) * scale;
  const ptPerPx = scale * 72;
  const transp = (el, k) => {
    const o = parseFloat(el[k] ?? el.opacity ?? '1');
    return Math.round((1 - o) * 100);
  };
  const shadow = () => ({ type: 'outer', blur: 4, offset: 2, angle: 90, color: '161618', opacity: 0.1 });
  const fillOf = (el) => (!el.fill || el.fill === 'none' ? { type: 'none' } : { color: hex(el.fill), transparency: transp(el, 'fill-opacity') });
  const lineOf = (el) => (!el.stroke || el.stroke === 'none' ? { type: 'none' } : { color: hex(el.stroke), width: parseFloat(el['stroke-width'] || '1') * ptPerPx, dashType: el['stroke-dasharray'] ? 'dash' : 'solid', endArrowType: el['marker-end'] ? 'triangle' : undefined, transparency: transp(el, 'stroke-opacity') });
  for (const el of items) {
    if (el.tag === 'rect') {
      const w = parseFloat(el.width);
      const h = parseFloat(el.height);
      const r = Math.min(parseFloat(el.rx || 0), w / 2, h / 2);
      const o = { x: X(el.x || 0), y: Y(el.y || 0), w: L(w), h: L(h), fill: fillOf(el), line: lineOf(el) };
      if (el.shadow) o.shadow = shadow();
      if (r) slide.addShape(pres.ShapeType.roundRect, { ...o, rectRadius: L(r) });
      else slide.addShape(pres.ShapeType.rect, o);
    } else if (el.tag === 'circle') {
      const r = parseFloat(el.r);
      const o = { x: X(parseFloat(el.cx) - r), y: Y(parseFloat(el.cy) - r), w: L(r * 2), h: L(r * 2), fill: fillOf(el), line: lineOf(el) };
      if (el.shadow) o.shadow = shadow();
      slide.addShape(pres.ShapeType.ellipse, o);
    } else if (el.tag === 'line' || el.tag === 'path') {
      let x1, y1, x2, y2;
      if (el.tag === 'line') [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => parseFloat(el[k]));
      else {
        const n = (el.d.match(/-?[\d.]+/g) || []).map(Number);
        if (n.length < 4) continue;
        [x1, y1] = n;
        [x2, y2] = n.slice(-2);
      }
      slide.addShape(pres.ShapeType.line, { x: X(Math.min(x1, x2)), y: Y(Math.min(y1, y2)), w: L(Math.abs(x2 - x1)), h: L(Math.abs(y2 - y1)), flipH: x2 < x1, flipV: y2 < y1, line: lineOf(el) });
    } else if (el.tag === 'text') {
      const size = parseFloat(el['font-size'] || '16');
      const f = svgFaces(el);
      const spacing = parseFloat(el['letter-spacing'] || '0');
      const { width, ascent, lineHeight } = measure(f.key, size, el.str, spacing);
      const w = width + size * 0.6;
      const anchor = el['text-anchor'] || 'start';
      let x = parseFloat(el.x);
      if (anchor === 'middle') x -= w / 2;
      else if (anchor === 'end') x -= w;
      else x -= size * 0.05;
      slide.addText(el.str, {
        x: X(x),
        y: Y(parseFloat(el.y) - ascent),
        w: L(w),
        h: L(lineHeight),
        margin: 0,
        fontFace: f.face,
        italic: !!f.italic,
        fontSize: size * ptPerPx,
        color: hex(el.fill || '#000000'),
        align: anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left',
        valign: 'top',
        charSpacing: spacing ? spacing * ptPerPx : undefined,
        lineSpacing: lineHeight * ptPerPx,
        wrap: false,
        fit: 'none',
        isTextBox: true,
      });
    }
  }
}

module.exports = { writePptx, recorder, parseSvg, drawSvg, topOf, hex, FACES };

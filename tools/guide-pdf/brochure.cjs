const fs = require('node:fs');
const path = require('node:path');
const PDFDocument = require('pdfkit');
const { recorder } = require('./pptx-kit.cjs');

const root = path.resolve(__dirname, '..', '..');
const shots = path.join(root, 'marketing', 'screenshots');
const out = path.join(root, 'marketing', 'JewelleryHub-Brochure.pdf');
const sharp = require(path.join(root, 'apps', 'backend', 'node_modules', 'sharp'));

const CONTACT = {
  phone: process.env.BROCHURE_PHONE || '[YOUR PHONE]',
  email: process.env.BROCHURE_EMAIL || '[YOUR EMAIL]',
  website: process.env.BROCHURE_WEBSITE || '[YOUR WEBSITE]',
  demo: process.env.BROCHURE_DEMO || '[DEMO LINK]',
};

const FONT_DIR = path.join(__dirname, 'fonts');
const fonts = {
  body: 'Poppins-Regular.ttf',
  bold: 'Poppins-SemiBold.ttf',
  semi: 'Poppins-Medium.ttf',
  display: 'CormorantGaramond-SemiBold.ttf',
  displayBold: 'CormorantGaramond-SemiBold.ttf',
  displayItalic: 'CormorantGaramond-MediumItalic.ttf',
};

const C = {
  ink: '#161618',
  muted: '#6F6F79',
  subtle: '#76767F',
  gold: '#C48C1F',
  goldStrong: '#8C6210',
  goldLight: '#D9B25A',
  goldSoft: '#F5EDDC',
  ivory: '#FAF9F8',
  soft: '#F5F5F6',
  border: '#E4E4E4',
  white: '#FFFFFF',
  green: '#1F7A4D',
  red: '#B42318',
  onDark: '#D6D6DA',
  onDarkMuted: '#A4A4AC',
};

async function jpeg(name, width) {
  return sharp(path.join(shots, `${name}.png`)).resize({ width }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}

(async () => {
  const img = {
    product: await jpeg('store-product', 1500),
    overview: await jpeg('admin-stock-overview', 1500),
    dashboard: await jpeg('admin-dashboard', 1500),
    enquiries: await jpeg('admin-enquiries', 1500),
    mProduct: await jpeg('mobile-product', 560),
    mEnquiry: await jpeg('mobile-enquiry', 560),
    mHome: await jpeg('mobile-home', 560),
  };

  const pdf = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: false, info: { Title: 'JewelleryHub brochure', Author: 'JewelleryHub' } });
  const rec = recorder(pdf, sharp);
  const doc = rec.proxy;
  for (const [name, file] of Object.entries(fonts)) {
    const p = path.join(FONT_DIR, file);
    if (!fs.existsSync(p)) throw new Error(`Font not found: ${p}`);
    doc.registerFont(name, p);
  }
  doc.pipe(fs.createWriteStream(out));

  const W = 595.28;
  const H = 841.89;
  const M = 48;
  const CW = W - M * 2;

  const page = (bg = C.ivory) => {
    doc.addPage({ size: 'A4', margin: 0 });
    doc.rect(0, 0, W, H).fill(bg);
  };

  const eyebrow = (t, x, y, color = C.gold) => doc.font('semi').fontSize(8.5).fillColor(color).text(t.toUpperCase(), x, y, { characterSpacing: 2.2, lineBreak: false });

  const heading = (t, x, y, w, size = 28, color = C.ink) => {
    doc.font('display').fontSize(size).fillColor(color).text(t, x, y, { width: w, lineGap: 2 });
    return doc.y;
  };

  const para = (t, x, y, w, size = 10.5, color = C.muted) => {
    doc.font('body').fontSize(size).fillColor(color).text(t, x, y, { width: w, lineGap: 3 });
    return doc.y;
  };

  const shot = (buf, x, y, w, h, r = 10) => {
    doc.save().roundedRect(x + 2, y + 4, w, h, r).fillOpacity(0.08).fill(C.ink).restore();
    doc.save().roundedRect(x, y, w, h, r).clip();
    doc.image(buf, x, y, { width: w });
    doc.restore();
    doc.roundedRect(x, y, w, h, r).lineWidth(0.8).strokeColor(C.border).stroke();
  };

  const browser = (buf, x, y, w, h) => {
    const bar = 18;
    doc.save().roundedRect(x + 2, y + 5, w, h + bar, 10).fillOpacity(0.1).fill(C.ink).restore();
    doc.roundedRect(x, y, w, h + bar, 10).fill(C.white);
    doc.save().roundedRect(x, y, w, bar + 10, 10).clip().rect(x, y, w, bar).fill('#F5F5F6').restore();
    [0, 1, 2].forEach((i) => doc.circle(x + 12 + i * 9, y + bar / 2, 2.6).fill(['#E5A49B', '#E8C77D', '#A8C99A'][i]));
    doc.save().roundedRect(x, y + bar, w, h, 0).clip();
    doc.image(buf, x, y + bar, { width: w });
    doc.restore();
    doc.roundedRect(x, y, w, h + bar, 10).lineWidth(0.8).strokeColor(C.border).stroke();
  };

  const phone = (buf, x, y, w) => {
    const h = w * 2.05;
    const b = 6;
    doc.save().roundedRect(x + 3, y + 6, w, h, 22).fillOpacity(0.14).fill(C.ink).restore();
    doc.roundedRect(x, y, w, h, 22).fill(C.ink);
    doc.save().roundedRect(x + b, y + b, w - b * 2, h - b * 2, 17).clip();
    doc.image(buf, x + b, y + b, { width: w - b * 2 });
    doc.restore();
    return h;
  };

  const footer = (n, dark = false) => {
    doc.font('body').fontSize(8).fillColor(dark ? C.onDarkMuted : C.subtle);
    doc.text('JewelleryHub · Website, catalogue & branch stock for jewellery wholesalers', M, H - 30, { lineBreak: false });
    doc.text(String(n), W - M - 40, H - 30, { width: 40, align: 'right', lineBreak: false });
  };

  const check = (x, y, color = C.gold) => {
    doc.circle(x + 6, y + 6, 6).fill(color);
    doc.moveTo(x + 3.2, y + 6.2).lineTo(x + 5.3, y + 8.3).lineTo(x + 9, y + 4).lineWidth(1.4).strokeColor(C.white).stroke();
  };

  page(C.ink);
  doc.circle(W - 40, 170, 190).lineWidth(1.2).strokeColor(C.goldLight).strokeOpacity(0.45).stroke();
  doc.circle(W - 40, 170, 140).lineWidth(0.6).strokeOpacity(0.3).stroke();
  doc.strokeOpacity(1);
  doc.roundedRect(M, 58, 34, 34, 8).lineWidth(1).strokeColor(C.goldLight).stroke();
  doc.font('display').fontSize(15).fillColor(C.goldLight).text('JH', M, 67, { width: 34, align: 'center' });
  doc.font('display').fontSize(18).fillColor(C.ivory).text('JewelleryHub', M + 46, 66, { lineBreak: false });
  eyebrow('For jewellery wholesalers', M, 150, C.goldLight);
  doc.font('display').fontSize(40).fillColor(C.ivory).text('Your brand.', M, 172, { width: 400 });
  doc.font('display').fontSize(40).fillColor(C.goldLight).text('Your website.', M, doc.y - 4, { width: 400 });
  doc.font('display').fontSize(40).fillColor(C.ivory).text('Every branch on WhatsApp.', M, doc.y - 4, { width: 430 });
  para('Show every design online with its code, size and price. Let retailers choose your branch, see that branch\'s stock, and send a ready-made enquiry to that branch\'s WhatsApp.', M, doc.y + 16, 380, 12, C.onDark);
  browser(img.product, M, 470, CW, CW * 0.625 * 0.83);
  doc.font('body').fontSize(8.5).fillColor(C.onDarkMuted).text('Screenshot from the demo store (Surana Jewellery is a fictional demo business).', M, H - 52, { width: CW });
  footer(1, true);

  page();
  eyebrow('The problem', M, 60);
  heading('Selling jewellery to retailers still runs on photo dumps and phone calls', M, 78, CW - 40, 26);
  const rows = [
    ['Hundreds of photos on WhatsApp, with no code, size or price', 'Every design on your own website with its code, sizes, purity and price'],
    ['"Is this piece available? At which branch?" all day', 'Retailers choose a branch and see its stock before they call'],
    ['Every branch keeps its own register', 'One screen for stock across all branches, with approved transfers'],
    ['A new PDF catalogue every season', 'Catalogues built in minutes, shared as a link or PDF, reused next season'],
    ['Enquiries lost in staff phones', 'Every enquiry saved in the admin and routed to the right branch'],
    ['Marketplaces and generic website builders that don\'t understand jewellery', 'Made for wholesale: variants, branch prices, staff roles, your own domain'],
  ];
  let y = doc.y + 26;
  const colW = (CW - 16) / 2;
  doc.roundedRect(M, y, colW, 30, 8).fill(C.soft);
  doc.roundedRect(M + colW + 16, y, colW, 30, 8).fill(C.ink);
  doc.font('semi').fontSize(10).fillColor(C.muted).text('TODAY', M + 16, y + 10, { characterSpacing: 1.5, lineBreak: false });
  doc.font('semi').fontSize(10).fillColor(C.goldLight).text('WITH JEWELLERYHUB', M + colW + 32, y + 10, { characterSpacing: 1.5, lineBreak: false });
  y += 40;
  for (const [a, b] of rows) {
    doc.font('body').fontSize(10);
    const h = Math.max(doc.heightOfString(a, { width: colW - 46, lineGap: 2 }), doc.heightOfString(b, { width: colW - 60, lineGap: 2 })) + 24;
    doc.roundedRect(M, y, colW, h, 8).fill(C.white);
    doc.roundedRect(M + colW + 16, y, colW, h, 8).fill(C.white);
    doc.circle(M + 20, y + 19, 6).fill('#FBE9E7');
    doc.moveTo(M + 17.5, y + 16.5).lineTo(M + 22.5, y + 21.5).moveTo(M + 22.5, y + 16.5).lineTo(M + 17.5, y + 21.5).lineWidth(1.2).strokeColor(C.red).stroke();
    doc.font('body').fontSize(10).fillColor(C.muted).text(a, M + 34, y + 13, { width: colW - 46, lineGap: 2 });
    check(M + colW + 30, y + 13);
    doc.font('body').fontSize(10).fillColor(C.ink).text(b, M + colW + 50, y + 13, { width: colW - 60, lineGap: 2 });
    y += h + 10;
  }
  y += 14;
  doc.roundedRect(M, y, CW, 92, 12).fill(C.goldSoft);
  doc.font('displayItalic').fontSize(17).fillColor(C.ink).text('"Retailers still send a WhatsApp — only now it already has the product code, size and quantity, and it reaches the right branch."', M + 24, y + 20, { width: CW - 48, lineGap: 3 });
  footer(2);

  page();
  eyebrow('For your retailers', M, 60);
  heading('Four taps from browsing to a ready enquiry', M, 78, CW, 26);
  para('No app to download and no account to create. It works on any phone, tablet or computer.', M, doc.y + 6, CW, 11);
  const steps = [
    ['Choose a branch', 'From "Your branch" at the top. The address, phone and WhatsApp change to that branch.'],
    ['Find designs', 'By category, search by name or code, price filters and "in stock at my branch".'],
    ['Check the piece', 'Photos, sizes and purity, and the price and stock at the selected branch.'],
    ['Send on WhatsApp', 'The message is written for them: branch, product, code, size and quantity. They just press Send.'],
  ];
  y = 170;
  const sx = M;
  const sw = 230;
  steps.forEach(([t, b], i) => {
    doc.circle(sx + 14, y + 14, 14).fill(C.ink);
    doc.font('display').fontSize(13).fillColor(C.goldLight).text(String(i + 1), sx, y + 6, { width: 28, align: 'center' });
    doc.font('bold').fontSize(12.5).fillColor(C.ink).text(t, sx + 40, y + 4, { width: sw - 40 });
    doc.font('body').fontSize(9.5).fillColor(C.muted).text(b, sx + 40, doc.y + 2, { width: sw - 40, lineGap: 1.5 });
    y = doc.y + 12;
  });
  const msgY = y + 4;
  doc.roundedRect(sx, msgY, sw, Math.min(140, 638 - msgY), 10).fill('#E5F2EC');
  doc.font('semi').fontSize(8.5).fillColor(C.green).text('AUTO-WRITTEN WHATSAPP MESSAGE', sx + 14, msgY + 14, { characterSpacing: 1, width: sw - 28, lineBreak: false });
  doc.font('body').fontSize(9).fillColor(C.ink).text('Hello Surana Jewellery,\nI am interested in the following products.\nBranch: Mumbai Branch\nProduct: Diamond Ring\nCode: RING001 · Variant: Size 8\nQuantity: 2\nPlease share availability and further details.', sx + 14, msgY + 32, { width: sw - 28, lineGap: 1.5 });
  const pw = 118;
  phone(img.mProduct, M + 254, 170, pw);
  phone(img.mEnquiry, M + 254 + pw + 10, 230, pw);
  doc.font('body').fontSize(8.5).fillColor(C.subtle).text('Demo store screens: product page with branch price and stock, and the enquiry list.', M + 254, 230 + pw * 2.05 + 14, { width: pw * 2 + 10 });
  const ly = 650;
  doc.roundedRect(M, ly, CW, 120, 12).fill(C.ink);
  eyebrow('Share a link, get an enquiry', M + 24, ly + 22, C.goldLight);
  doc.font('display').fontSize(17).fillColor(C.ivory).text('Send a catalogue or product link on WhatsApp. Retailers open it, pick designs, and the enquiry comes back to the right branch.', M + 24, ly + 42, { width: CW - 48, lineGap: 2 });
  footer(3);

  page();
  eyebrow('For you and your team', M, 60);
  heading('Every branch, every product, one admin', M, 78, CW, 26);
  para('See stock across all your showrooms, move pieces between branches, and follow up every enquiry. Owners see everything; branch staff see only their own branch.', M, doc.y + 6, CW, 11);
  const bh = CW * 0.625 * 0.72;
  browser(img.overview, M, doc.y + 18, CW, bh);
  y = 78 + 100 + bh + 34;
  const feats = [
    ['All branches overview', 'Stock of every product in every branch, with totals.'],
    ['Stock transfers', 'Request, approve and move stock between branches. Everything recorded.'],
    ['Low-stock alerts', 'See what is running out, branch by branch.'],
    ['Branch prices & visibility', 'Give a branch its own price, or hide a product at one branch.'],
    ['Enquiry tracking', 'New, contacted, in progress, converted, with notes for each enquiry.'],
    ['Staff roles', 'Owner, central admin, branch manager and branch staff.'],
  ];
  const fw = (CW - 20) / 2;
  feats.forEach(([t, b], i) => {
    const fx = M + (i % 2) * (fw + 20);
    const fy = y + Math.floor(i / 2) * 62;
    check(fx, fy + 1);
    doc.font('bold').fontSize(11).fillColor(C.ink).text(t, fx + 20, fy, { width: fw - 20 });
    doc.font('body').fontSize(9.5).fillColor(C.muted).text(b, fx + 20, doc.y + 1, { width: fw - 20, lineGap: 1.5 });
  });
  const ry0 = y + 3 * 62 + 10;
  doc.roundedRect(M, ry0, CW, 64, 12).fill(C.goldSoft);
  doc.font('displayItalic').fontSize(15).fillColor(C.ink).text('Your Mumbai staff see Mumbai. Your Surat staff see Surat. You see everything.', M + 24, ry0 + 22, { width: CW - 48 });
  footer(4);

  page();
  eyebrow('Everything included', M, 60);
  heading('Made for how jewellery wholesale really works', M, 78, CW, 26);
  const gTop = doc.y + 22;
  const grid = [
    ['Your own website', 'Your logo, colours and domain (yourbrand.com), not a marketplace listing.'],
    ['Jewellery variants', 'Size, purity, colour, length or weight, each with its own SKU, price and stock.'],
    ['Online catalogues', 'Group designs into collections, and share them as a link or PDF on WhatsApp.'],
    ['Excel import & export', 'Bring in your existing product list, and export stock any time.'],
    ['Photos & videos', 'Product images and videos, with fast thumbnails for mobile.'],
    ['Price on request', 'Hide prices, or show stock as "In stock" instead of exact numbers. You choose.'],
    ['Branch WhatsApp numbers', 'Each branch has its own WhatsApp, phone, address and opening hours.'],
    ['Activity log', 'Who changed what, and when.'],
    ['Private & secure', 'Every business\'s data is separate. Access is checked on the server for every request.'],
  ];
  const gw = (CW - 24) / 3;
  const gh = 118;
  grid.forEach(([t, b], i) => {
    const gx = M + (i % 3) * (gw + 12);
    const gy = gTop + Math.floor(i / 3) * (gh + 12);
    doc.roundedRect(gx, gy, gw, gh, 10).fill(C.white);
    doc.roundedRect(gx, gy, gw, gh, 10).lineWidth(0.6).strokeColor(C.border).stroke();
    doc.font('display').fontSize(12).fillColor(C.gold).text(String(i + 1).padStart(2, '0'), gx + 14, gy + 12, { lineBreak: false });
    doc.font('bold').fontSize(10.8).fillColor(C.ink).text(t, gx + 14, gy + 32, { width: gw - 28 });
    doc.font('body').fontSize(8.8).fillColor(C.muted).text(b, gx + 14, doc.y + 3, { width: gw - 28, lineGap: 1.5 });
  });
  y = gTop + 3 * (gh + 12) + 6;
  doc.roundedRect(M, y, CW, 168, 12).fill(C.ink);
  phone(img.mHome, M + CW - 100, y + 14, 68);
  eyebrow('No commission. No online payment.', M + 24, y + 24, C.goldLight);
  doc.font('display').fontSize(19).fillColor(C.ivory).text('Retailers deal directly with your branch, the way the trade already works.', M + 24, y + 44, { width: CW - 170, lineGap: 2 });
  doc.font('body').fontSize(10).fillColor(C.onDark).text('JewelleryHub doesn\'t take orders or payments for you. It brings structured enquiries to your branches.', M + 24, doc.y + 8, { width: CW - 170, lineGap: 2 });
  footer(5);

  page();
  eyebrow('Plans', M, 60);
  heading('Simple monthly plans', M, 78, CW, 26);
  para('Prices in Indian Rupees, plus GST. Yearly billing = 2 months free. Upgrade any time; your products and branches are always kept.', M, doc.y + 6, CW, 9.5);
  const plans = [
    { name: 'Starter', price: '1,999', who: 'One showroom starting online', rows: [['Products', '500'], ['Branches', '1'], ['Staff accounts', '1'], ['Storage', '10 GB']], feats: ['Website & WhatsApp enquiries', 'Custom domain'] },
    { name: 'Professional', price: '2,999', who: 'Growing wholesalers with a few branches', hot: true, rows: [['Products', '2,000'], ['Branches', '3'], ['Staff accounts', '3'], ['Storage', '25 GB']], feats: ['Everything in Starter', 'Variants', 'Catalogues & PDF sharing', 'Excel import / export', 'Branch prices', 'Enquiry management', 'Product videos'] },
    { name: 'Premium', price: '4,999', who: 'Multi-city wholesalers', rows: [['Products', '10,000'], ['Branches', '10'], ['Staff accounts', '10'], ['Storage', '100 GB']], feats: ['Everything in Professional', 'Stock transfers & low-stock alerts', 'Advanced analytics', 'Priority support'] },
  ];
  const pw2 = (CW - 24) / 3;
  const py = 160;
  const ph = 400;
  plans.forEach((p, i) => {
    const x = M + i * (pw2 + 12);
    if (p.hot) {
      doc.roundedRect(x, py, pw2, ph, 12).fill(C.white);
      doc.roundedRect(x, py, pw2, ph, 12).lineWidth(1.6).strokeColor(C.gold).stroke();
      doc.roundedRect(x + 14, py - 10, 84, 20, 10).fill(C.gold);
      doc.font('semi').fontSize(8).fillColor(C.white).text('RECOMMENDED', x + 14, py - 4, { width: 84, align: 'center', characterSpacing: 1 });
    } else {
      doc.roundedRect(x, py, pw2, ph, 12).fill(C.white);
      doc.roundedRect(x, py, pw2, ph, 12).lineWidth(0.6).strokeColor(C.border).stroke();
    }
    const ix = x + 16;
    const iw = pw2 - 32;
    doc.font('display').fontSize(20).fillColor(C.ink).text(p.name, ix, py + 20, { width: iw });
    doc.font('body').fontSize(9).fillColor(C.muted).text(p.who, ix, doc.y + 2, { width: iw });
    const priceY = py + 82;
    doc.font('display').fontSize(28).fillColor(C.ink).text(`₹${p.price}`, ix, priceY, { lineBreak: false });
    doc.font('body').fontSize(9).fillColor(C.muted).text('per month + GST', ix, priceY + 34, { lineBreak: false });
    let ry = priceY + 58;
    doc.moveTo(ix, ry).lineTo(ix + iw, ry).lineWidth(0.5).strokeColor(C.border).stroke();
    ry += 8;
    for (const [k, v] of p.rows) {
      doc.font('body').fontSize(9.5).fillColor(C.muted).text(k, ix, ry, { lineBreak: false });
      doc.font('bold').fontSize(9.5).fillColor(C.ink).text(v, ix, ry, { width: iw, align: 'right', lineBreak: false });
      ry += 17;
    }
    ry += 4;
    doc.moveTo(ix, ry).lineTo(ix + iw, ry).lineWidth(0.5).strokeColor(C.border).stroke();
    ry += 12;
    for (const f of p.feats) {
      check(ix, ry, p.hot ? C.gold : C.goldLight);
      doc.font('body').fontSize(9.3).fillColor(C.ink).text(f, ix + 18, ry, { width: iw - 18 });
      ry = doc.y + 6;
    }
  });
  y = py + ph + 24;
  doc.roundedRect(M, y, CW, 168, 12).fill(C.ink);
  eyebrow('Start in 3 steps', M + 24, y + 22, C.goldLight);
  const start = ['See the demo store on your phone', 'Free 14-day trial with your logo. We set it up.', 'Choose a plan and go live on your own domain'];
  start.forEach((s, i) => {
    doc.font('display').fontSize(13).fillColor(C.goldLight).text(`${i + 1}`, M + 24, y + 48 + i * 30, { lineBreak: false });
    doc.font('body').fontSize(10).fillColor(C.ivory).text(s, M + 44, y + 50 + i * 30, { width: CW - 250, lineBreak: false, ellipsis: true });
  });
  const cx = M + CW - 190;
  doc.font('semi').fontSize(8.5).fillColor(C.goldLight).text('CONTACT', cx, y + 22, { characterSpacing: 2 });
  const contact = [['WhatsApp', CONTACT.phone], ['Email', CONTACT.email], ['Website', CONTACT.website], ['Demo store', CONTACT.demo]];
  contact.forEach(([k, v], i) => {
    doc.font('body').fontSize(8.5).fillColor(C.onDarkMuted).text(k, cx, y + 44 + i * 28, { lineBreak: false });
    doc.font('bold').fontSize(10).fillColor(C.ivory).text(v, cx, y + 55 + i * 28, { width: 170, lineBreak: false, ellipsis: true });
  });
  footer(6);

  doc.end();
  console.log(`Wrote ${path.relative(root, out)}`);
  const pptx = out.replace(/\.pdf$/, '.pptx');
  await rec.save(pptx, { width: W, height: H, title: 'JewelleryHub brochure' });
  console.log(`Wrote ${path.relative(root, pptx)}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

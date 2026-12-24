/* Makes the printed QR book (A4 PDF) for the back end. Rates are never printed. */
'use strict';
window.makeBook = async function ({ name, link, cats, products, looks, photo, lang, step }) {
  const K = 10, W = 210, H = 297, INK = '#14213D', SUN = '#FFC928', GREY = '#55627A';
  const L = ['hi', 'as', 'bn'].indexOf(lang), FONT = '"Figtree","Noto Sans Devanagari","Noto Sans Bengali",sans-serif';
  /* ---- names in the second language, from lang.js ---- */
  const at = (o, k) => L >= 0 && o && Object.hasOwn(o, k) ? o[k][L] : '';
  const N = (s) => {
    s = String(s || '').trim(); const low = s.toLowerCase(), whole = at(window.PHRASES, low); if (whole || L < 0) return whole;
    const j = s.match(/^(.+?) (without|with) (.+)$/i); if (j) { const a = N(j[1]), b = N(j[3]); return a && b ? at(window.JOIN, j[2].toLowerCase()).replace('{0}', () => a).replace('{1}', () => b) : ''; }
    let all = /[a-z]/i.test(s); const t = s.replace(/[A-Za-z][A-Za-z-]*/g, (w) => at(window.NAMES, w.toLowerCase()) || (all = false, w)); return all ? t : '';
  };
  const SAY = {
    book: ['Order book', 'ऑर्डर बुक', 'অৰ্ডাৰ বুক', 'অর্ডার বুক'],
    s1: ['Scan this QR code to open the catalogue', 'यह QR कोड स्कैन करके कैटलॉग खोलें', 'এই QR ক’ড স্কেন কৰি কেটেলগ খোলক', 'এই QR কোড স্ক্যান করে ক্যাটালগ খুলুন'],
    s2: ['Tap the QR sign, then scan any item', 'QR निशान दबाएँ, फिर सामान स्कैन करें', 'QR চিনটো টিপক, তাৰ পিছত বস্তু স্কেন কৰক', 'QR চিহ্নে চাপুন, তারপর জিনিস স্ক্যান করুন'],
    s3: ['Choose how many and place the order', 'कितना चाहिए चुनें और ऑर्डर करें', 'কিমান লাগে বাছি অৰ্ডাৰ দিয়ক', 'কত লাগবে বেছে অর্ডার দিন'],
    all: ['Scan to see all', 'सब देखने के लिए स्कैन करें', 'সকলো চাবলৈ স্কেন কৰক', 'সব দেখতে স্ক্যান করুন'],
    list: ['What is inside', 'इसमें क्या है', 'ইয়াত কি আছে', 'এতে কী আছে'], page: ['Page {0}', 'पेज {0}', 'পৃষ্ঠা {0}', 'পৃষ্ঠা {0}']
  };
  const say = (k) => SAY[k][0], too = (k) => L < 0 ? '' : SAY[k][L + 1];

  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W * K; cv.height = H * K;
  const box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const font = (mm, w) => { g.font = `${w} ${mm}px ${FONT}`; };
  function fit(s, w) { if (g.measureText(s).width <= w) return s; while (s && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; }
  function text(s, x, y, mm, w, c, max, al = 'left') { font(mm, w); g.fillStyle = c; g.textAlign = al; g.fillText(max ? fit(s, max) : s, x, y); }
  function wrap(s, x, y, mm, w, c, max, rows, lead = 1.18) {
    font(mm, w); const out = ['']; for (const t of s.split(/\s+/)) { const n = (out[out.length - 1] + ' ' + t).trim(); if (g.measureText(n).width <= max || !out[out.length - 1]) out[out.length - 1] = n; else out.push(t); }
    if (out.length > rows) out.splice(rows - 1, out.length, out.slice(rows - 1).join(' ')); g.fillStyle = c; g.textAlign = 'left'; out.forEach((t, i) => g.fillText(fit(t, max), x, y + i * mm * lead)); return out.length;
  }
  /* The QR sign as the customer sees it in the app. */
  function sign(x, y, s, c) { g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.strokeStyle = c; g.lineWidth = 2.4; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(new Path2D('M3.5 3.5h6.5v6.5H3.5zM14 3.5h6.5v6.5H14zM3.5 14h6.5v6.5H3.5zM14 14h2.6v2.6M20.5 13v4M14 20.5h2.5M19.6 20.5h.9')); g.restore(); }
  function rings(x, y, c) { g.strokeStyle = c; g.lineWidth = 1; for (let r = 13; r < 330; r += 13) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } }
  async function picture(p, x, y, w, h) {
    if (!p || !p.photo) return; let b; try { b = await createImageBitmap(await (await fetch(photo(p.photo))).blob()); } catch { return; }
    const s = Math.min(w / b.width, h / b.height), a = b.width * s, d = b.height * s; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (p.photo_cut) g.globalCompositeOperation = 'multiply'; g.imageSmoothingQuality = 'high'; g.drawImage(b, x + (w - a) / 2, y + (h - d) / 2, a, d); g.restore(); b.close();
  }

  /* ---- a small PDF writer: each page is one picture, with sharp QR codes drawn over it ---- */
  const enc = new TextEncoder(), parts = [], offs = []; let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, f) => { offs[n] = size; put(n + ' 0 obj\n'); f(); put('\nendobj\n'); }, PT = 72 / 25.4, f2 = (n) => +n.toFixed(3);
  let next = 4, marks; const pages = []; put('%PDF-1.4\n');
  function qr(q, x, y, s) {
    const c = window.qrcode(0, 'M'); c.addData(link + q); c.make(); const n = c.getModuleCount(), m = s / (n + 8), d = []; box(x, y, s, s, 2.4, '#fff');
    for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (c.isDark(r, i)) { let j = i; while (j < n && c.isDark(r, j)) j++; d.push(`${f2((x + (4 + i) * m) * PT)} ${f2((H - y - (5 + r) * m) * PT)} ${f2((j - i) * m * PT)} ${f2(m * PT)} re`); i = j; }
    marks.push({ d: d.join('\n'), x, y, s, u: link + q });
  }
  const start = (bg) => { marks = []; g.setTransform(K, 0, 0, K, 0, 0); g.textBaseline = 'alphabetic'; g.fillStyle = bg; g.fillRect(0, 0, W, H); };
  async function finish() {
    const jpg = new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .87))).arrayBuffer()), [pg, im, ct] = [next, next + 1, next + 2]; next += 3; pages.push(pg);
    const body = `q ${f2(W * PT)} 0 0 ${f2(H * PT)} 0 0 cm /I Do Q\n0 g\n${marks.map((m) => m.d).join('\n')}\nf\n`;
    obj(im, () => { put(`<</Type/XObject/Subtype/Image/Width ${W * K}/Height ${H * K}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); put(jpg); put('\nendstream'); });
    obj(ct, () => put(`<</Length ${body.length}>>\nstream\n${body}\nendstream`));
    obj(pg, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f2(W * PT)} ${f2(H * PT)}]/Resources<</XObject<</I ${im} 0 R>>>>/Contents ${ct} 0 R/Annots[${marks.map((m) => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${f2(m.x * PT)} ${f2((H - m.y - m.s) * PT)} ${f2((m.x + m.s) * PT)} ${f2((H - m.y) * PT)}]/A<</S/URI/URI(${m.u.replace(/[()\\]/g, '\\$&')})>>>>`).join('')}]>>`));
    await step(pages.length, total); await new Promise((ok) => setTimeout(ok));
  }

  /* ---- what goes on which page ---- */
  const own = (p) => p.photo ? p : p.sizes.find((z) => z.photo) || p, groups = cats.map((c) => ({ c, xs: products.filter((p) => p.category_id === c.id).sort((a, b) => a.no - b.no) })).filter((x) => x.xs.length);
  const PER = 9, ROW = 15, front = 1 + Math.ceil(groups.length / ROW); let at0 = front + 1; groups.forEach((x) => { x.page = at0; at0 += Math.ceil(x.xs.length / PER); }); const total = at0 - 1;
  const sample = 'Aक কৰ'; try { await Promise.all(['500', '700', '800'].map((w) => document.fonts.load(`${w} 20px ${FONT}`, sample))); } catch {}
  await document.fonts.ready;
  const foot = (n) => { const y = 290; let x = 10; const a = `Open ${link.replace(/^https?:\/\/|\/$/g, '')}, tap`; text(a, x, y, 4, 700, INK); font(4, 700); x += g.measureText(a).width + 1.6; sign(x, y - 4.3, 5.6, INK); text('and scan', x + 7.2, y, 4, 700, INK); text(String(n), W - 10, y, 4.4, 800, INK, 0, 'right'); };

  /* cover */
  start(SUN); rings(W + 4, 118, '#FBBF12'); let big = 62; font(big, 800); while (g.measureText(name).width > 184 && big > 14) { big -= 1; font(big, 800); } g.letterSpacing = -big * .04 + 'px'; text(name, 11, 92, big, 800, INK); g.letterSpacing = '0px';
  text(say('book') + (too('book') ? '  ' + too('book') : ''), 13, 109, 10, 700, INK);
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 128, W, 200, [14, 14, 0, 0]); g.fill();
  [['s1', 146], ['s2', 196], ['s3', 246]].forEach(([k, y], i) => { box(13, y, 14, 14, 7, INK); text(String(i + 1), 20, y + 10.2, 9, 800, SUN, 0, 'center'); const n = wrap(say(k), 34, y + 7.6, 8, 700, INK, 98, 2); if (too(k)) wrap(too(k), 34, y + 7.6 + n * 9.6 + 1, 7, 500, GREY, 98, 2, 1.35); });
  g.strokeStyle = '#D5DCE6'; g.lineWidth = .5; g.beginPath(); g.roundRect(147, 140, 50, 50, 4); g.stroke(); qr('', 149, 142, 46); box(158, 199, 28, 28, 14, '#EEF1F5'); sign(163, 204, 18, INK);
  g.fillStyle = '#0E7A56'; g.beginPath(); g.roundRect(149, 247, 46, 16, 8); g.fill(); text('+', 184, 259.4, 13, 700, '#fff', 0, 'center'); text('−', 160, 259.4, 13, 700, '#fff', 0, 'center'); text('12', 172, 258.6, 9, 800, '#fff', 0, 'center'); await finish();

  /* what is inside: one QR for every category */
  for (let i = 0; i < groups.length; i += ROW) {
    start('#fff'); text(say('list'), 10, 21, 11, 800, INK); if (too('list')) text(too('list'), W - 10, 20.4, 8, 600, GREY, 0, 'right');
    for (const [j, x] of groups.slice(i, i + ROW).entries()) {
      const X = 9 + (j % 3) * 65, Y = 29 + Math.floor(j / 3) * 50.5, [tint, dark] = looks[x.c.color % looks.length]; box(X, Y, 62, 47.5, 3.5, tint); const p = x.xs.map(own).find((y) => y.photo); await picture(p, X + 3, Y + 3, 26, 27); qr('?c=' + x.c.no, X + 31, Y + 2.5, 28.5);
      text(x.c.name, X + 3, Y + 37, 5, 800, INK, 56); if (N(x.c.name)) text(N(x.c.name), X + 3, Y + 43.4, 4.2, 600, GREY, 42); text(say('page').replace('{0}', x.page), X + 59, Y + 43.4, 4, 700, dark, 0, 'right');
    }
    foot(pages.length + 1); await finish();
  }

  /* products, nine on a page: the photo and its QR code are one picture */
  for (const { c, xs } of groups) for (let i = 0; i < xs.length; i += PER) {
    const [tint, dark] = looks[c.color % looks.length]; start('#fff'); g.fillStyle = dark; g.fillRect(0, 0, W, 37); const loc = N(c.name);
    text(c.name, 10, loc ? 17 : 23, 12, 800, '#fff', 118); if (loc) text(loc, 10, 29.5, 8.4, 600, '#fff', 118);
    wrap(too('all') || say('all'), 135, 17, 4.6, 700, '#fff', 30, 3, 1.35); qr('?c=' + c.no, 170, 3.5, 30);
    const cell = xs.slice(i, i + PER);
    for (const [j, p] of cell.entries()) {
      const X = 9 + (j % 3) * 65, Y = 41 + Math.floor(j / 3) * 81.5, z = own(p), l = N(p.name); g.strokeStyle = '#C3CCD9'; g.lineWidth = .4; g.beginPath(); g.roundRect(X, Y, 62, 79, 4); g.stroke();
      g.save(); g.beginPath(); g.roundRect(X + .2, Y + .2, 61.6, 60, [3.8, 3.8, 0, 0]); g.clip(); g.fillStyle = z.photo && !z.photo_cut ? '#fff' : tint; g.fillRect(X, Y, 62, 61); g.restore(); await picture(z, X + 2, Y + 3, 45, 55);
      qr('?p=' + p.no, X + 37.5, Y + 35.7, 23.5); font(8.4, 800); const nw = g.measureText(String(p.no)).width; box(X + 60 - nw - 5, Y + 2, nw + 5, 10.4, 5.2, INK); text(String(p.no), X + 57.5, Y + 10.1, 8.4, 800, SUN, 0, 'right');
      const n = wrap(p.name, X + 3, Y + 66, 4.6, 700, INK, 56, 2); if (l) text(l, X + 3, Y + 66 + n * 5.43 + .5, 4.2, 500, GREY, 56);
    }
    foot(pages.length + 1); await finish();
  }
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => put(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((n) => n + ' 0 R').join(' ')}]>>`)); obj(3, () => put('<</Title(Order book)>>'));
  const x0 = size; put(`xref\n0 ${next}\n0000000000 65535 f \n${Array.from({ length: next - 1 }, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${next}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x0}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
};

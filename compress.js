/* On-device compressor for certificates (PDF and photos). Nothing is sent anywhere to be compressed.
   PDFs: photos are re-encoded, data is packed harder, and Coursera's background wave pattern is simplified. Text is never touched.
   Anything it cannot safely shrink (signed, locked, unusual) is returned unchanged. */
(() => {
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load')); document.head.appendChild(s); });
  let libs; const load = () => libs = libs || Promise.all([window.PDFLib || script('vendor/pdf/pdf-lib.min.js'), window.fflate || script('vendor/pdf/fflate.js')]).catch(e => { libs = null; throw e; });
  const toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* ---- Coursera's wave pattern: join chains of tiny curves into fewer long ones (max error 0.3 pt) ---- */
  const hyp = Math.hypot, TOL = .3;
  const at = (P, t) => { const m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t; return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]]; };
  const unit = (x, y) => { const n = hyp(x, y); return n > 1e-6 ? [x / n, y / n] : null; };
  const startT = g => unit(g[2] - g[0], g[3] - g[1]) || unit(g[4] - g[0], g[5] - g[1]);
  const endT = g => unit(g[4] - g[6], g[5] - g[7]) || unit(g[2] - g[6], g[3] - g[7]);
  function fit(segs) {
    const f = segs[0], l = segs[segs.length - 1], t1 = startT(f), t2 = endT(l); if (!t1 || !t2) return null;
    for (let i = 1; i < segs.length; i++) { const u = unit(segs[i - 1][6] - segs[i - 1][4], segs[i - 1][7] - segs[i - 1][5]), v = unit(segs[i][2] - segs[i][0], segs[i][3] - segs[i][1]); if (u && v && u[0] * v[0] + u[1] * v[1] < .9) return null; }
    const pts = []; segs.forEach((g, i) => { for (let k = i ? 1 : 0; k < 7; k++) pts.push(at(g, k / 6)); });
    const u = [0]; for (let i = 1; i < pts.length; i++) u.push(u[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = u[u.length - 1]; if (len < 1e-6) return null; for (let i = 0; i < u.length; i++) u[i] /= len;
    const A = pts[0], B = pts[pts.length - 1]; let best = null;
    for (let it = 0; it < 5; it++) {
      let a11 = 0, a12 = 0, a22 = 0, r1 = 0, r2 = 0; const dot = t1[0] * t2[0] + t1[1] * t2[1];
      for (let i = 0; i < pts.length; i++) { const t = u[i], m = 1 - t, b0 = m * m * m, b1 = 3 * t * m * m, b2 = 3 * t * t * m, b3 = t * t * t, X = pts[i][0] - (b0 + b1) * A[0] - (b2 + b3) * B[0], Y = pts[i][1] - (b0 + b1) * A[1] - (b2 + b3) * B[1]; a11 += b1 * b1; a12 += b1 * b2 * dot; a22 += b2 * b2; r1 += b1 * (t1[0] * X + t1[1] * Y); r2 += b2 * (t2[0] * X + t2[1] * Y); }
      const det = a11 * a22 - a12 * a12; if (Math.abs(det) < 1e-12) return best;
      const p = (r1 * a22 - r2 * a12) / det, q = (a11 * r2 - a12 * r1) / det; if (!(p > 0 && q > 0) || Math.max(p, q) > 2 * len) return best;
      const P = [A[0], A[1], A[0] + p * t1[0], A[1] + p * t1[1], B[0] + q * t2[0], B[1] + q * t2[1], B[0], B[1]]; let e = 0;
      for (let i = 0; i < pts.length; i++) {
        const t = u[i], m = 1 - t, Q = at(P, t), dx = Q[0] - pts[i][0], dy = Q[1] - pts[i][1]; e = Math.max(e, hyp(dx, dy));
        const d1 = k => 3 * m * m * (P[2 + k] - P[k]) + 6 * m * t * (P[4 + k] - P[2 + k]) + 3 * t * t * (P[6 + k] - P[4 + k]), d2 = k => 6 * m * (P[4 + k] - 2 * P[2 + k] + P[k]) + 6 * t * (P[6 + k] - 2 * P[4 + k] + P[2 + k]);
        const x1 = d1(0), y1 = d1(1), den = x1 * x1 + y1 * y1 + dx * d2(0) + dy * d2(1); if (Math.abs(den) > 1e-9) u[i] = Math.min(1, Math.max(0, t - (dx * x1 + dy * y1) / den));
      }
      if (!best || e < best.e) best = { P, e };
    }
    return best;
  }
  function merge(segs) { const out = []; for (let i = 0; i < segs.length;) { let k = 1, cur = segs[i]; while (i + k < segs.length && k < 12) { const b = fit(segs.slice(i, i + k + 1)); if (!b || b.e > TOL) break; cur = b.P; k++; } out.push(cur); i += k; } return out; }
  const WAVES = ['.9961 .9373 .8745', '.9647 .5725 .1176'];
  const hasWave = s => WAVES.some(w => s.includes(w));
  function simplify(src) {
    // coordinates in small units keep more decimals, so little logos stay exact
    let big = 0; for (const m of src.matchAll(/^([-\d.]+) ([-\d.]+) m$/gm)) big = Math.max(big, Math.abs(+m[1]), Math.abs(+m[2]));
    const dec = big > 300 ? 1 : big > 40 ? 2 : 3, num = x => String(+(+x).toFixed(dec)).replace(/^(-?)0\./, '$1.');
    const out = []; let wave = false, segs = [], cp = null;
    const flush = () => { if (segs.length) for (const g of merge(segs)) out.push(g.slice(2).map(Math.round).join(' ') + ' c'); segs = []; };
    for (const ln of src.split('\n')) {
      const L = ln.trim(); if (/(RG|rg)$/.test(L)) wave = WAVES.some(w => L.startsWith(w));
      if (wave && /^[-\d. ]+ [cml]$/.test(L)) { const v = L.slice(0, -2).split(' ').map(Number), op = L.slice(-1); if (op === 'c') { segs.push([cp[0], cp[1], ...v]); cp = v.slice(4); continue; } flush(); cp = v; out.push(Math.round(v[0]) + ' ' + Math.round(v[1]) + ' ' + op); continue; }
      flush(); out.push(/^[-\d. ]+ (c|l|m|re|v|y)$/.test(L) ? L.replace(/-?\d*\.\d+/g, num) : ln);
    }
    flush(); return out.join('\n');
  }

  function unpredict(d, p, bpp, w) { // undo PNG row filters
    const row = w * bpp, h = Math.floor(d.length / (row + 1)), o = new Uint8Array(row * h);
    for (let y = 0; y < h; y++) { const f = d[y * (row + 1)], s = y * (row + 1) + 1, t = y * row;
      for (let x = 0; x < row; x++) { const a = x >= bpp ? o[t + x - bpp] : 0, b = y ? o[t + x - row] : 0, c = y && x >= bpp ? o[t + x - row - bpp] : 0; let q = 0;
        if (f === 1) q = a; else if (f === 2) q = b; else if (f === 3) q = (a + b) >> 1; else if (f === 4) { const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        o[t + x] = d[s + x] + q; } }
    return o;
  }

  async function pdf(bytes) {
    await load();
    const { PDFDocument, PDFName: N, PDFRawStream, PDFDict, PDFArray, PDFRef, PDFNumber } = window.PDFLib, { unzlibSync, zlibSync } = window.fflate;
    const doc = await PDFDocument.load(bytes, { updateMetadata: false }), cx = doc.context, pages = doc.getPageCount(); // throws when locked
    const latin = new TextDecoder('latin1'), get = (d, k) => d.lookup(N.of(k)), has = (d, k) => d.has(N.of(k)), nameOf = v => v instanceof N ? v.asString() : '', int = (d, k) => { const v = get(d, k); return v instanceof PDFNumber ? v.asNumber() : 0; };
    const enc = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
    const bin = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };
    const objs = cx.enumerateIndirectObjects();
    if (objs.some(([, o]) => o instanceof PDFDict && has(o, 'ByteRange'))) return bytes; // digitally signed: must not change
    const flate = d => nameOf(get(d, 'Filter')) === '/FlateDecode', plain = d => !(get(d, 'DecodeParms') instanceof PDFDict);
    const S = objs.filter(([, o]) => o instanceof PDFRawStream), masks = new Set(S.map(([, o]) => o.dict.get(N.of('SMask'))).filter(r => r instanceof PDFRef).map(String));
    const forms = S.filter(([, o]) => nameOf(get(o.dict, 'Subtype')) === '/Form' && flate(o.dict) && plain(o.dict)).map(([r, o]) => [r, o, bin(unzlibSync(o.contents))]);
    const coursera = forms.some(([, , s]) => hasWave(s));
    const put = (ref, o, data, drop = []) => { drop.forEach(k => o.dict.delete(N.of(k))); cx.assign(ref, PDFRawStream.of(o.dict, data)); };
    const deflate = (ref, o, raw) => { const z = zlibSync(raw, { level: 9, mem: 12 }); if (z.length < o.contents.length) put(ref, o, z); };
    if (coursera) for (const [ref, o, s] of forms) deflate(ref, o, enc(simplify(s)));

    const comps = d => { const c = get(d, 'ColorSpace'); if (nameOf(c) === '/DeviceRGB') return 3; if (nameOf(c) === '/DeviceGray') return 1; if (c instanceof PDFArray && nameOf(c.lookup(0)) === '/ICCBased') { const n = int(c.lookup(1).dict, 'N'); return n === 3 || n === 1 ? n : 0; } return 0; };
    const pixels = o => { // RGBA of a simple 8-bit image, or null
      const d = o.dict, n = comps(d), w = int(d, 'Width'), h = int(d, 'Height'); if (!n || int(d, 'BitsPerComponent') !== 8 || !flate(d) || has(d, 'Decode')) return null;
      let raw = unzlibSync(o.contents); const p = get(d, 'DecodeParms'); if (p instanceof PDFDict) { const k = int(p, 'Predictor'); if (k >= 10) raw = unpredict(raw, k, n, w); else if (k > 1) return null; }
      if (raw.length < w * h * n) return null; const im = new ImageData(w, h); for (let i = 0; i < w * h; i++) { im.data[i * 4] = raw[i * n]; im.data[i * 4 + 1] = raw[i * n + (n > 1 ? 1 : 0)]; im.data[i * 4 + 2] = raw[i * n + (n > 1 ? 2 : 0)]; im.data[i * 4 + 3] = 255; } return im;
    };
    const max = coursera ? 1000 : 1600, q = coursera ? .62 : .68;
    for (const [ref, o] of S) {
      const d = o.dict; if (nameOf(get(d, 'Subtype')) !== '/Image' || masks.has(String(ref)) || has(d, 'ImageMask') || has(d, 'Mask') || has(d, 'Decode')) continue;
      const w = int(d, 'Width'), h = int(d, 'Height'), n = comps(d); if (!n || w * h < 40000) continue;
      try {
        let src = null; const mref = d.get(N.of('SMask')), m = mref instanceof PDFRef ? cx.lookup(mref) : null;
        if (nameOf(get(d, 'Filter')) === '/DCTDecode') { const bmp = await createImageBitmap(new Blob([o.contents], { type: 'image/jpeg' })); src = canvas(w, h); src.getContext('2d').drawImage(bmp, 0, 0); }
        else { const im = pixels(o); if (!im) continue; src = canvas(w, h); src.getContext('2d').putImageData(im, 0, 0); }
        let al = null; if (m) { al = pixels(m); if (!al || al.width !== w || al.height !== h) continue; const g = src.getContext('2d'), im = g.getImageData(0, 0, w, h); for (let i = 3; i < im.data.length; i += 4) im.data[i] = al.data[i - 3]; g.putImageData(im, 0, 0); }
        const k = Math.min(1, max / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), c = canvas(W, H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, W, H);
        let mask = null; if (m) { // hidden pixels take the average visible colour, so edges stay clean
          const im = g.getImageData(0, 0, W, H), p = im.data; let r = 0, gg = 0, b = 0, t = 0; mask = new Uint8Array(W * H);
          for (let i = 0; i < mask.length; i++) { const a = mask[i] = p[i * 4 + 3]; r += p[i * 4] * a; gg += p[i * 4 + 1] * a; b += p[i * 4 + 2] * a; t += a; }
          t = t || 1; for (let i = 0; i < mask.length; i++) { if (mask[i] < 40) { p[i * 4] = r / t; p[i * 4 + 1] = gg / t; p[i * 4 + 2] = b / t; } p[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
        }
        const jpg = new Uint8Array(await (await toBlob(c, q)).arrayBuffer()), mz = mask && zlibSync(mask, { level: 9, mem: 12 });
        if (jpg.length + (mz ? mz.length : 0) >= (o.contents.length + (m ? m.contents.length : 0)) * .92) continue;
        const size = x => { x.set(N.of('Width'), PDFNumber.of(W)); x.set(N.of('Height'), PDFNumber.of(H)); x.set(N.of('BitsPerComponent'), PDFNumber.of(8)); };
        size(d); d.set(N.of('ColorSpace'), N.of('DeviceRGB')); d.set(N.of('Filter'), N.of('DCTDecode')); put(ref, o, jpg, ['DecodeParms']);
        if (m) { size(m.dict); m.dict.set(N.of('ColorSpace'), N.of('DeviceGray')); m.dict.set(N.of('Filter'), N.of('FlateDecode')); put(mref, m, mz, ['DecodeParms', 'Matte']); }
      } catch (e) { /* leave this picture as it is */ }
    }
    for (const [ref, o] of cx.enumerateIndirectObjects()) if (o instanceof PDFRawStream && flate(o.dict) && plain(o.dict)) { try { deflate(ref, o, unzlibSync(o.contents)); } catch (e) { } }

    if (coursera) { doc.catalog.delete(N.of('StructTreeRoot')); doc.catalog.delete(N.of('MarkInfo')); doc.getPages().forEach(p => p.node.delete(N.of('StructParents'))); }
    const seen = new Set(), todo = [cx.trailerInfo.Root, cx.trailerInfo.Info].filter(Boolean); // drop everything no longer used
    while (todo.length) { const v = todo.pop(); if (v instanceof PDFRef) { const s = String(v); if (seen.has(s)) continue; seen.add(s); const t = cx.lookup(v); if (t) todo.push(t); } else if (v instanceof PDFArray) todo.push(...v.asArray()); else { const dd = v instanceof PDFDict ? v : v && v.dict; if (dd) todo.push(...dd.values()); } }
    for (const [ref] of cx.enumerateIndirectObjects()) if (!seen.has(String(ref))) cx.delete(ref);
    const out = await doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
    if (out.length >= bytes.length || (await PDFDocument.load(out, { updateMetadata: false })).getPageCount() !== pages) return bytes;
    return out;
  }
  async function image(f) {
    const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = canvas(Math.round(b.width * k), Math.round(b.height * k)), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height);
    const out = await toBlob(c, .72); return out && out.size < f.size ? new File([out], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  }
  window.compressFile = async f => {
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { const src = new Uint8Array(await f.arrayBuffer()), out = await pdf(src); return out === src ? f : new File([out], f.name, { type: 'application/pdf' }); }
      if (/^image\//.test(f.type)) return await image(f);
    } catch (e) { console.warn('compress', e); }
    return f;
  };
})();

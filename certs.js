/* Certificates page. The PDFs in /certs are AES-256 encrypted; the key lives only in the owner's private, signed-in data. */
(() => {
  const L = window.LIFE, $ = i => document.getElementById(i);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kb = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB';
  const day = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const keyOf = () => ((L.S.certs || {}).settings || {}).k;
  const blobs = new Map(), urls = {};
  let cur = null, sig = '';

  async function load(f, ext, type) {
    const id = f + '.' + ext;
    if (blobs.has(id)) return blobs.get(id);
    const p = (async () => {
      const store = 'cert-' + id;
      try { const hit = await L.idbGet(store); if (hit) return new Blob([hit], { type }); } catch (e) { }
      const res = await fetch('certs/' + id + '.enc'); if (!res.ok) throw new Error('download');
      const raw = new Uint8Array(await res.arrayBuffer());
      const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(keyOf()), c => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
      const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
      L.idbPut(store, buf).catch(() => { }); // kept on the device, so it opens offline
      return new Blob([buf], { type });
    })();
    blobs.set(id, p); p.catch(() => blobs.delete(id));
    return p;
  }
  const imgUrl = async f => urls[f] || (urls[f] = URL.createObjectURL(await load(f, 'img', 'image/webp')));

  const list = () => [
    ...Object.entries(L.S.certs || {}).filter(([id]) => id !== 'settings').map(([id, c]) => ({ id, ...c })),
    ...Object.entries(L.S.docs || {}).filter(([, d]) => d.folder === 'Certificates').map(([id, d]) => ({ id, doc: true, name: d.title || d.name.replace(/\.\w+$/, ''), issuer: d.issuer || 'Added by me', date: d.date || String(d.uploaded || '').slice(0, 10), size: d.size }))
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.hours || 0) - (a.hours || 0));

  function render() {
    const all = list(), s = JSON.stringify(all) + !!keyOf(); if (s === sig) return; sig = s;
    const hrs = all.reduce((n, c) => n + (+c.hours || 0), 0), size = all.reduce((n, c) => n + (+c.size || 0), 0);
    $('ce-kpi').innerHTML = all.length ? `<div><b>${all.length}</b><span class="mute">certificates</span></div><div><b>${hrs}</b><span class="mute">hours</span></div><div><b>${new Set(all.map(c => c.issuer)).size}</b><span class="mute">issuers</span></div><div><b>${kb(size)}</b><span class="mute">total size</span></div>` : '';
    $('ce-list').innerHTML = all.map(c => `<button type="button" class="ce" ${c.doc ? `data-fopen="${esc(c.id)}"` : `data-ce="${esc(c.id)}"`}><span class="pic">${c.doc ? '📜' : `<img alt="" data-cimg="${esc(c.file)}">`}</span><span class="inf"><b>${esc(c.name)}</b><span class="mute">${esc(c.issuer)}</span><span class="mute">${[day(c.date), c.grade ? 'Grade ' + esc(c.grade) : '', kb(c.size)].filter(Boolean).join(' · ')}</span></span></button>`).join('') || '<p class="mute">No certificates yet. Sign in to see yours, or add one above.</p>';
    document.querySelectorAll('[data-cimg]').forEach(async i => { try { i.src = await imgUrl(i.dataset.cimg); } catch (e) { i.replaceWith('📜'); } });
  }

  async function open(id) {
    const c = L.S.certs[id]; if (!c) return; cur = c;
    $('cv-name').textContent = c.name;
    $('cv-meta').textContent = [c.issuer, day(c.date), c.hours ? c.hours + ' h' : '', c.grade ? 'Grade ' + c.grade : ''].filter(Boolean).join(' · ');
    $('cv-verify').href = c.verify; $('cv-msg').textContent = ''; $('cv-img').removeAttribute('src'); $('cv-img').alt = 'Certificate: ' + c.name;
    $('cv').classList.remove('hide'); document.body.style.overflow = 'hidden'; $('cv-x').focus();
    try { const u = await imgUrl(c.file); if (cur === c) $('cv-img').src = u; } catch (e) { $('cv-msg').textContent = 'Could not load it. Connect to the internet once, then it works offline.'; }
    load(c.file, 'pdf', 'application/pdf').catch(() => { }); // ready before the button is tapped
  }
  const close = () => { $('cv').classList.add('hide'); document.body.style.overflow = ''; cur = null; };

  $('ce-list').addEventListener('click', e => { const b = e.target.closest('[data-ce]'); if (b) open(b.dataset.ce); });
  $('cv-x').onclick = close;
  $('cv').addEventListener('click', e => { if (e.target.id === 'cv') close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('cv').classList.contains('hide')) close(); });
  addEventListener('hashchange', close);
  $('cv-pdf').onclick = async () => {
    const c = cur; if (!c) return;
    try {
      const b = await load(c.file, 'pdf', 'application/pdf'), name = (c.name + ' - ' + c.issuer).replace(/[^\w.\- ]+/g, '') + '.pdf', f = new File([b], name, { type: 'application/pdf' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (e) { $('cv-msg').textContent = 'Could not get the PDF. Check your connection and try again.'; }
  };
  $('ce-btn').onclick = () => $('ce-add').classList.toggle('hide');
  $('ce-add').addEventListener('submit', async e => {
    e.preventDefault(); const f = $('ce-file').files[0]; if (!f) return;
    const btn = $('ce-add').querySelector('.pri'); btn.disabled = true;
    $('ce-msg').textContent = 'Compressing…'; const small = await window.compressFile(f), pct = Math.round((1 - small.size / f.size) * 100);
    $('ce-msg').textContent = 'Saving…';
    const err = await L.addCert(small, { title: $('ce-name').value.trim(), issuer: $('ce-iss').value.trim(), date: $('ce-date').value });
    btn.disabled = false; $('ce-msg').textContent = err || (pct > 0 ? `Saved ✓ ${kb(f.size)} → ${kb(small.size)} (${pct}% smaller)` : `Saved ✓ ${kb(small.size)} (already as small as it safely gets)`); if (!err) { e.target.reset(); e.target.classList.add('hide'); }
  });
  window.CERTS = { render }; render();
})();

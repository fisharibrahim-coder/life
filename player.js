/* One audio player for the whole app (Quran and adhkar).
   A single <audio> element keeps playing when the screen locks, as long as the app stays open,
   and the lock screen shows play/pause/next/previous through the Media Session API. */
{
const $ = i => document.getElementById(i);
const el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', '');
let list = null, idx = 0, cur = null, owner = '', hooks = {}, loading = false;

async function load(i, startMs) {
  if (!list || i < 0 || i >= list.length) { stop(); return; }
  idx = i; loading = true; render();
  try {
    cur = list[i].resolve ? await list[i].resolve() : list[i];
    el.src = cur.src;
    if (startMs) { await new Promise(r => { el.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 4000); }); el.currentTime = startMs / 1000; }
    await el.play();
  } catch (e) { hooks.onError && hooks.onError(e); }
  loading = false; meta(); render(); hooks.onTrack && hooks.onTrack(idx, cur);
}
function meta() {
  if (!('mediaSession' in navigator) || !cur) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: cur.title || '', artist: cur.artist || '', album: cur.album || 'Ibrahim Life', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
}
function play(o) {
  list = o.tracks; owner = o.owner || ''; hooks = o; load(o.index || 0, o.startMs || 0);
}
function stop() { el.pause(); el.removeAttribute('src'); el.load(); list = null; cur = null; owner = ''; render(); hooks.onStop && hooks.onStop(); hooks = {}; }
function toggle() { if (!list) return; el.paused ? el.play().catch(() => { }) : el.pause(); }
function next() { if (list) load(idx + 1); }
function prev() { if (!list) return; if (el.currentTime > 4 || idx === 0) el.currentTime = 0; else load(idx - 1); }
el.addEventListener('ended', () => { if (!list) return; if (hooks.repeat && hooks.repeat()) { el.currentTime = 0; el.play().catch(() => { }); return; } if (idx + 1 < list.length) load(idx + 1); else stop(); });
el.addEventListener('timeupdate', () => { hooks.onTime && hooks.onTime(el.currentTime * 1000, cur); });
['play', 'pause'].forEach(ev => el.addEventListener(ev, render));

if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => el.play());
  ms.setActionHandler('pause', () => el.pause());
  ms.setActionHandler('nexttrack', next);
  ms.setActionHandler('previoustrack', prev);
  try { ms.setActionHandler('seekto', d => { el.currentTime = d.seekTime; }); } catch (e) { }
  try { ms.setActionHandler('seekbackward', () => { el.currentTime = Math.max(0, el.currentTime - 10); }); ms.setActionHandler('seekforward', () => { el.currentTime += 10; }); } catch (e) { }
}

/* mini player bar */
function render() {
  const bar = $('mp'); if (!bar) return;
  bar.classList.toggle('hide', !list); document.body.classList.toggle('mp-on', !!list);
  if (!list) return;
  $('mp-t').textContent = loading ? 'Loading…' : (cur?.title || '');
  $('mp-a').textContent = cur?.artist || '';
  $('mp-pp').textContent = el.paused ? '▶' : '❚❚';
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = el.paused ? 'paused' : 'playing';
}
addEventListener('DOMContentLoaded', () => {
  $('mp-pp').onclick = toggle; $('mp-n').onclick = next; $('mp-p').onclick = prev; $('mp-x').onclick = stop;
  $('mp-t').onclick = () => { if (hooks.go) hooks.go(); };
});
window.PLAYER = { play, stop, toggle, next, prev, el, get owner() { return list ? owner : ''; }, get index() { return idx; }, get track() { return cur; }, get paused() { return el.paused; } };
}

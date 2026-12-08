'use strict';
/* My Idols — โมเมนต์ (โพสต์รูป) · คลิป (วิดีโอแนวตั้ง) · เพลงของฉัน · รูปศิลปิน
   ใช้สไตล์การ์ด/สี/ฟอนต์เดิมของ My Idols  ข้อมูลที่เพิ่มเองเก็บใน IndexedDB ของเครื่องนี้เท่านั้น */
(function () {
const L = window.Local, DB = L.DB;
const M = { posts: [], clips: [], tracks: [], photos: [], hidden: new Set(), likes: {}, profile: {}, ig: { photos: [], reels: [], music: [] }, showHidden: false, ready: false };
const F = { momentArtist: 'all', clipArtist: 'all', musicArtist: 'all' };
const SHORT = { jennie: 'JENNIE', wonyoung: 'Wonyoung', natty: 'NATTY' };
const realArtists = () => ARTISTS.filter(a => !a.todo);
const tagColor = t => t && artist(t) ? accentOf(artist(t)) : '#8b8b95';
const tagName = t => !t || t === 'รวม' ? 'รวม' : (SHORT[t] || artist(t)?.name || t);
const tagBadge = t => `<span class="badge" style="--c:${esc(tagColor(t))}">${esc(tagName(t))}</span>`;
const fmtWhen = ts => ts ? new Date(ts).toLocaleDateString('th-TH-u-ca-gregory', { year: 'numeric', month: 'short', day: 'numeric' }) : '';
const fmtDur = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const isHidden = id => M.hidden.has(id);
const liked = it => it.source === 'local' ? !!it.liked : !!M.likes[it.id];

async function loadLocal() {
  const [posts, clips, tracks, photos, hidden, likes, profile] = await Promise.all([
    DB.all('posts'), DB.all('clips'), DB.all('tracks'), DB.all('photos'), DB.kvGet('hidden', []), DB.kvGet('likes', {}), DB.kvGet('profile', {})]);
  Object.assign(M, { posts, clips, tracks, photos, hidden: new Set(hidden), likes: likes || {}, profile: profile || {} });
}
async function loadIg() {
  try { M.ig = await (await fetch('data/icgram-media.json', { cache: 'no-cache' })).json(); }
  catch { M.ig = { photos: [], reels: [], music: [] }; }
}

/* ---------- รวมรายการ (local + ICgram) ---------- */
function postItems() {
  const loc = M.posts.map(p => ({ id: p.id, source: 'local', artist: p.artist || 'รวม', caption: p.caption || '', date: p.createdAt, liked: p.liked,
    images: p.images.map((im, i) => ({ url: L.blobUrl(`post:${p.id}:${i}`, im.blob), w: im.w, h: im.h })) }));
  const ig = M.ig.photos.map(p => ({ id: p.id, source: 'icgram', artist: p.artist, caption: '', date: null, images: [{ url: p.src, thumb: p.thumb, w: p.w, h: p.h }] }));
  return [...loc.sort((a, b) => b.date - a.date), ...ig];
}
function clipItems() {
  const loc = M.clips.map(c => ({ id: c.id, source: 'local', artist: c.artist || 'รวม', caption: c.caption || '', date: c.createdAt, liked: c.liked,
    src: L.blobUrl('clip:' + c.id, c.video), poster: c.poster ? L.blobUrl('clipposter:' + c.id, c.poster) : '' }));
  const ig = M.ig.reels.map(r => ({ id: r.id, source: 'icgram', artist: r.artist, caption: r.caption || '', src: r.src, poster: r.poster, landscape: r.landscape }));
  return [...loc.sort((a, b) => b.date - a.date), ...ig];
}
function trackItems() {
  const loc = M.tracks.map(t => ({ id: t.id, source: 'local', artist: t.artistId || 'รวม', title: t.title, sub: t.fileArtist || '', albumId: t.albumId || null, order: t.order ?? t.createdAt,
    src: L.blobUrl('track:' + t.id, t.audio), duration: t.duration }));
  const ig = M.ig.music.map(m => ({ id: m.id, source: 'icgram', artist: m.artist, title: m.title, sub: '', cover: m.cover, src: m.src, duration: m.duration, order: 1e15 }));
  return [...loc.sort((a, b) => a.order - b.order), ...ig];
}
function galleryItems(aid) {
  const loc = M.photos.filter(p => p.artistId === aid).sort((a, b) => b.createdAt - a.createdAt).map(p => ({ id: p.id, source: 'local', url: L.blobUrl('photo:' + p.id, p.image) }));
  const ig = M.ig.photos.filter(p => p.artist === aid).map(p => ({ id: p.id, source: 'icgram', url: p.src, thumb: p.thumb }));
  return [...loc, ...ig];
}
const visible = list => M.showHidden ? list : list.filter(x => !isHidden(x.id));
const byTag = (list, tag) => tag === 'all' ? list : list.filter(x => (x.artist || 'รวม') === tag);

/* ---------- รูปโปรไฟล์/ปกศิลปิน (ที่ Mill ตั้งเอง) ---------- */
function profileOverride(aid) {
  const p = M.profile[aid]; if (!p) return null;
  if (p.source === 'local') { const ph = M.photos.find(x => x.id === p.id); return ph ? L.blobUrl('photo:' + ph.id, ph.image) : null; }
  const ig = M.ig.photos.find(x => x.id === p.id); return ig ? ig.src : null;
}
function artistImg(a) { return a ? (profileOverride(a.id) || a.image) : null; }

/* ---------- toast / sheet ---------- */
let toastT;
function toast(msg) {
  let t = $('#mtoast'); if (!t) { t = document.createElement('div'); t.id = 'mtoast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function openSheet(html, cls = '') {
  closeSheet();
  const s = document.createElement('div'); s.id = 'sheet'; s.className = 'sheet ' + cls;
  s.innerHTML = `<div class="sheet-bg" data-mact="sheet-close"></div><div class="sheet-panel" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(s); document.body.classList.add('sheet-open');
  return s;
}
function closeSheet() { const s = $('#sheet'); if (s) { s._cleanup?.(); s.remove(); } document.body.classList.remove('sheet-open'); }

/* ตัวเลือกศิลปินแบบชิป */
function artistPick(name, sel, withAll = false) {
  const opts = [...(withAll ? [['รวม', 'รวม (ไม่ระบุ)']] : []), ...realArtists().map(a => [a.id, SHORT[a.id] || a.name])];
  return `<div class="chips pick" data-pick="${name}">${opts.map(([k, t]) => `<button type="button" class="chip ${sel === k ? 'on' : ''}" style="--c:${esc(tagColor(k))}" data-pickval="${esc(k)}">${esc(t)}</button>`).join('')}</div>`;
}
function filterChips(kind, sel) {
  const opts = [['all', 'ทั้งหมด'], ...realArtists().map(a => [a.id, SHORT[a.id] || a.name]), ['รวม', 'รวม']];
  return `<div class="chips">${opts.map(([k, t]) => `<button class="chip ${sel === k ? 'on' : ''}" style="--c:${esc(k === 'all' ? 'var(--accent)' : tagColor(k))}" data-mfilter="${kind}" data-val="${esc(k)}">${esc(t)}</button>`).join('')}</div>`;
}
const localNote = '<div class="note small local-note">🔒 ไฟล์ที่คุณเพิ่มเองเก็บอยู่ในเครื่องนี้เท่านั้น (ในเบราว์เซอร์) ไม่อัปโหลดขึ้นเซิร์ฟเวอร์ · สำรองไว้ได้ที่ ตั้งค่า → ข้อมูลในเครื่อง</div>';
const srcBadge = it => it.source === 'icgram' ? '<span class="src-badge">ICgram</span>' : '';

/* ---------- โมเมนต์ ---------- */
function momentCard(it) {
  const on = liked(it), hid = isHidden(it.id);
  const n = it.images.length;
  const slides = it.images.map((im, i) => `<div class="mslide">${im.thumb && im.thumb !== im.url ? '' : ''}<img src="${esc(im.url)}" alt="" loading="lazy" decoding="async" draggable="false"></div>`).join('');
  const dots = n > 1 ? `<div class="mdots">${it.images.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : '';
  const menu = it.source === 'local'
    ? `<button class="iconbtn sm" data-mact="post-del" data-id="${esc(it.id)}" aria-label="ลบโพสต์">${FI.trash}</button>`
    : `<button class="iconbtn sm" data-mact="hide" data-id="${esc(it.id)}" aria-label="${hid ? 'เลิกซ่อน' : 'ซ่อน'}">${hid ? FI.eye : FI.hide}</button>`;
  return `<article class="card moment ${hid ? 'is-hidden' : ''}" data-id="${esc(it.id)}" data-src="${it.source}" style="--c:${esc(tagColor(it.artist))}">
    <div class="mhead"><div class="mtags">${tagBadge(it.artist)}${srcBadge(it)}${hid ? '<span class="src-badge">ซ่อนอยู่</span>' : ''}</div>
      <div class="mright">${it.date ? `<span class="small mute">${fmtWhen(it.date)}</span>` : ''}${menu}</div></div>
    <div class="mcarousel" data-n="${n}">${slides}</div>${dots}
    <div class="mfoot"><button class="heart ${on ? 'on' : ''}" data-mlike="${esc(it.id)}" aria-label="ถูกใจ" aria-pressed="${on}">${I.heart}</button>${it.caption ? `<p class="mcap">${esc(it.caption)}</p>` : ''}</div>
  </article>`;
}
function viewMoments() {
  setAccent();
  const all = postItems(), list = byTag(visible(all), F.momentArtist);
  return topbar('โมเมนต์') + `<div class="toolrow">${filterChips('moment', F.momentArtist)}<button class="btn add" data-mact="post-new">${FI.plus}<span>เพิ่มโพสต์</span></button></div>
  ${list.length ? `<div class="moments">${list.map(momentCard).join('')}</div>` : `<div class="empty">ยังไม่มีโพสต์ — กด “เพิ่มโพสต์” เพื่อเลือกรูปจากเครื่อง</div>`}
  ${hiddenCount(all) ? hiddenToggle() : ''}${localNote}`;
}
function hiddenCount(list) { return list.filter(x => isHidden(x.id)).length; }
const hiddenToggle = () => `<div style="text-align:center;margin-top:14px"><button class="btn ghost sm" data-mact="toggle-hidden">${M.showHidden ? 'ไม่แสดงรายการที่ซ่อน' : 'แสดงรายการที่ซ่อนไว้'}</button></div>`;

/* สร้างโพสต์ */
const draft = { files: [], artist: 'jennie', caption: '' };
function openPostSheet() {
  draft.files = []; draft.caption = '';
  openSheet(`<div class="sheet-head"><h2>โพสต์ใหม่</h2><button class="iconbtn sm" data-mact="sheet-close" aria-label="ปิด">${FI.close}</button></div>
    <label class="filebox" for="postfiles">${FI.moments}<span>เลือกรูปจากคลังภาพ (เลือกได้หลายรูป)</span></label>
    <input id="postfiles" type="file" accept="image/*" multiple hidden>
    <div id="postprev" class="prevrow"></div>
    <div class="lbl">ศิลปิน</div>${artistPick('post', draft.artist, true)}
    <div class="lbl">แคปชัน</div><textarea id="postcap" rows="3" placeholder="เขียนแคปชัน…"></textarea>
    <div class="sheet-actions"><button class="btn" data-mact="post-save" id="postsave" disabled>บันทึกโพสต์</button></div>${localNote}`);
}
function renderPostPrev() {
  const box = $('#postprev'); if (!box) return;
  box.innerHTML = draft.files.map((f, i) => `<div class="prev">${f.url ? `<img src="${f.url}" alt="">` : '<span class="mute small">กำลังย่อ…</span>'}<button data-mact="post-rm" data-i="${i}" aria-label="เอารูปออก">${FI.close}</button></div>`).join('');
  const b = $('#postsave'); if (b) b.disabled = !draft.files.length || draft.files.some(f => !f.blob);
}
async function addPostFiles(files) {
  for (const f of files) {
    const item = { blob: null, url: '', w: 0, h: 0 }; draft.files.push(item); renderPostPrev();
    try { const r = await L.compressImage(f); Object.assign(item, r, { url: URL.createObjectURL(r.blob) }); }
    catch { draft.files.splice(draft.files.indexOf(item), 1); toast('อ่านรูปไม่ได้: ' + f.name); }
    renderPostPrev();
  }
}
async function savePost() {
  if (!draft.files.length) return;
  const p = { id: L.uid(), artist: draft.artist, caption: ($('#postcap')?.value || '').trim(), createdAt: Date.now(), liked: false,
    images: draft.files.map(f => ({ blob: f.blob, w: f.w, h: f.h })) };
  try { await DB.put('posts', p); } catch (e) { toast('บันทึกไม่ได้: ' + e.message); return; }
  draft.files.forEach(f => URL.revokeObjectURL(f.url));
  M.posts.push(p); closeSheet(); toast('บันทึกโพสต์แล้ว'); render();
}

/* ---------- ถูกใจ / ซ่อน / ลบ ---------- */
async function setLike(id, on) {
  const p = M.posts.find(x => x.id === id), c = M.clips.find(x => x.id === id);
  if (p || c) { const it = p || c; it.liked = on; await DB.put(p ? 'posts' : 'clips', it); }
  else { if (on) M.likes[id] = 1; else delete M.likes[id]; await DB.kvSet('likes', M.likes); }
  document.querySelectorAll(`[data-mlike="${CSS.escape(id)}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
async function toggleHide(id) {
  M.hidden.has(id) ? M.hidden.delete(id) : M.hidden.add(id);
  await DB.kvSet('hidden', [...M.hidden]); render();
}


/* ---------- คลิป (วิดีโอแนวตั้ง ปัดขึ้นลง) ---------- */
const CL = { muted: true, io: null };
function clipSection(it, i, total) {
  const on = liked(it), hid = isHidden(it.id);
  const act = it.source === 'local'
    ? `<button class="clip-btn" data-mact="clip-del" data-id="${esc(it.id)}" aria-label="ลบคลิป">${FI.trash}<span>ลบ</span></button>`
    : `<button class="clip-btn" data-mact="hide" data-id="${esc(it.id)}" aria-label="${hid ? 'เลิกซ่อน' : 'ซ่อน'}">${hid ? FI.eye : FI.hide}<span>${hid ? 'เลิกซ่อน' : 'ซ่อน'}</span></button>`;
  return `<section class="clip ${it.landscape ? 'land' : ''}" data-id="${esc(it.id)}" style="--c:${esc(tagColor(it.artist))}">
    <video playsinline webkit-playsinline muted loop preload="none" poster="${esc(it.poster || '')}" data-src="${esc(it.src)}"></video>
    <div class="clip-shade"></div>
    <div class="clip-top"><span class="small">${i + 1} / ${total}</span></div>
    <div class="clip-paused">${FI.play}</div>
    <div class="clip-side">
      <button class="clip-btn ${on ? 'on' : ''}" data-mlike="${esc(it.id)}" aria-label="ถูกใจ" aria-pressed="${on}">${I.heart}<span>ถูกใจ</span></button>
      <button class="clip-btn clip-sound" data-mact="clip-sound" aria-label="เปิด/ปิดเสียง">${CL.muted ? FI.muted : FI.sound}<span>${CL.muted ? 'ปิดเสียง' : 'มีเสียง'}</span></button>
      ${act}
    </div>
    <div class="clip-cap"><div class="mtags">${tagBadge(it.artist)}${srcBadge(it)}${hid ? '<span class="src-badge">ซ่อนอยู่</span>' : ''}</div>${it.caption ? `<p>${esc(it.caption)}</p>` : ''}</div>
  </section>`;
}
function viewClips() {
  setAccent();
  const all = clipItems(), list = byTag(visible(all), F.clipArtist);
  return `<div class="clipbar"><div class="chips">${[['all', 'ทั้งหมด'], ...realArtists().map(a => [a.id, SHORT[a.id] || a.name]), ['รวม', 'รวม']].map(([k, t]) => `<button class="chip ${F.clipArtist === k ? 'on' : ''}" style="--c:${esc(k === 'all' ? '#fff' : tagColor(k))}" data-mfilter="clip" data-val="${esc(k)}">${esc(t)}</button>`).join('')}</div>
    <button class="iconbtn sm" data-mact="clip-new" aria-label="เพิ่มคลิป" title="เพิ่มคลิป">${FI.plus}</button></div>
  <div id="clipfeed" class="clipfeed">${list.length ? list.map((it, i) => clipSection(it, i, list.length)).join('')
    : `<section class="clip clip-empty"><div class="empty">ยังไม่มีคลิป — กด + เพื่อเพิ่มวิดีโอจากเครื่อง</div></section>`}
  ${list.length && hiddenCount(all) ? '' : ''}</div>`;
}
function clipFeedLeave() { if (CL.io) { CL.io.disconnect(); CL.io = null; } document.querySelectorAll('.clip video').forEach(v => { v.pause(); }); document.body.classList.remove('in-clips'); }
function playClip(v) { Player.pauseForClip(); v.muted = CL.muted; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
function wireClips() {
  const feed = $('#clipfeed'); if (!feed) return;
  document.body.classList.add('in-clips');
  const secs = [...feed.querySelectorAll('.clip')];
  CL.io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target.querySelector('video'); if (!v) return;
    if (e.isIntersecting && e.intersectionRatio >= 0.6) { if (!v.src) { v.src = v.dataset.src; } playClip(v); }
    else { v.pause(); }
  }), { root: feed, threshold: [0, 0.6, 1] });
  secs.forEach(s => {
    CL.io.observe(s);
    const v = s.querySelector('video'); if (!v) return;
    let last = 0, timer = null;
    s.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      const now = Date.now();
      if (now - last < 300) { clearTimeout(timer); last = 0; setLike(s.dataset.id, true); burst(s, e.clientX, e.clientY); return; }
      last = now;
      timer = setTimeout(() => {
        if (v.paused) playClip(v); else v.pause();
      }, 260);
    });
    v.addEventListener('play', () => s.classList.remove('paused'));
    v.addEventListener('pause', () => s.classList.toggle('paused', v.currentTime > 0 || !!v.src));
    v.addEventListener('loadedmetadata', () => s.classList.toggle('land', v.videoWidth > v.videoHeight));
  });
  updateSoundBtns();
}
function updateSoundBtns() {
  document.querySelectorAll('.clip-sound').forEach(b => { b.innerHTML = `${CL.muted ? FI.muted : FI.sound}<span>${CL.muted ? 'ปิดเสียง' : 'มีเสียง'}</span>`; });
}
function burst(box, x, y) {
  const r = box.getBoundingClientRect(), b = document.createElement('span'); b.className = 'burst'; b.innerHTML = I.heart;
  b.style.left = (x == null ? r.width / 2 : x - r.left) + 'px'; b.style.top = (y == null ? r.height / 2 : y - r.top) + 'px';
  box.appendChild(b); setTimeout(() => b.remove(), 900);
}
async function addClipFiles(files) {
  for (const f of files) {
    if (f.size > 150 * 1024 * 1024 && !confirm(`ไฟล์ "${f.name}" ใหญ่ ${(f.size / 1048576).toFixed(0)} MB (เกิน ~150 MB)\niPhone อาจเก็บไม่ได้หรือเล่นช้า ต้องการเพิ่มต่อไหม?`)) continue;
    toast('กำลังเพิ่มคลิป…');
    const poster = await L.videoPoster(f);
    const c = { id: L.uid(), artist: F.clipArtist !== 'all' ? F.clipArtist : 'รวม', caption: '', createdAt: Date.now(), liked: false, video: f, poster, name: f.name, size: f.size };
    try { await DB.put('clips', c); M.clips.push(c); } catch (e) { toast('บันทึกคลิปไม่ได้ (พื้นที่ไม่พอ?): ' + e.message); return; }
  }
  render(); openClipEdit(M.clips[M.clips.length - 1]?.id);
}
function openClipEdit(id) {
  const c = M.clips.find(x => x.id === id); if (!c) return;
  openSheet(`<div class="sheet-head"><h2>รายละเอียดคลิป</h2><button class="iconbtn sm" data-mact="sheet-close" aria-label="ปิด">${FI.close}</button></div>
    <div class="small mute" style="margin-bottom:8px">${esc(c.name || '')}</div>
    <div class="lbl">ศิลปิน</div>${artistPick('clip', c.artist, true).replace('data-pick="clip"', `data-pick="clip" data-id="${esc(c.id)}"`)}
    <div class="lbl">แคปชัน</div><textarea id="clipcap" rows="3" placeholder="เขียนแคปชัน…">${esc(c.caption || '')}</textarea>
    <div class="sheet-actions"><button class="btn" data-mact="clip-save" data-id="${esc(c.id)}">บันทึก</button></div>`);
}


/* ---------- เพลงของฉัน ---------- */
const Player = (() => {
  const A = new Audio(); A.preload = 'metadata';
  const st = { queue: [], order: [], idx: -1, shuffle: LS.get('mshuffle', false), repeat: LS.get('mrepeat', 'off'), artist: null };
  const cur = () => st.idx >= 0 ? trackItems().find(t => t.id === st.order[st.idx]) : null;
  function artwork(t) {
    if (!t) return [];
    const out = [];
    if (t.cover) out.push({ src: t.cover, sizes: '512x512' });
    const a = artist(t.artist);
    const ai = a ? artistImg(a) : null; if (ai) out.push({ src: ai, sizes: '512x512' });
    if (t.albumId && a) { const al = a.all.find(x => x.id === t.albumId); if (al?.cover) out.unshift({ src: al.cover, sizes: '512x512' }); }
    return out;
  }
  function setSession(t) {
    if (!('mediaSession' in navigator) || !t) return;
    try {
      const a = artist(t.artist);
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: a ? a.name : (t.sub || 'My Idols'), album: 'My Idols · เพลงของฉัน', artwork: artwork(t) });
    } catch {}
  }
  function reshuffle(keepCurrent) {
    const ids = st.queue.slice();
    if (st.shuffle) { for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } }
    if (keepCurrent) { const k = ids.indexOf(keepCurrent); if (k > 0) { ids.splice(k, 1); ids.unshift(keepCurrent); } }
    st.order = ids;
  }
  function load(autoplay) {
    const t = cur(); if (!t) return;
    A.src = t.src; setSession(t);
    if (autoplay) A.play().catch(() => {});
    paint();
  }
  function playList(list, startId, artistTag) {
    st.queue = list.map(t => t.id); st.artist = artistTag;
    reshuffle(startId);
    st.idx = Math.max(0, st.order.indexOf(startId));
    load(true);
  }
  function toggle() { if (!cur()) return; if (A.paused) A.play().catch(() => {}); else A.pause(); }
  function next(auto = false) {
    if (!st.order.length) return;
    if (auto && st.repeat === 'one') { A.currentTime = 0; A.play().catch(() => {}); return; }
    if (st.idx + 1 < st.order.length) st.idx++;
    else if (st.repeat === 'all' || !auto) st.idx = 0;
    else { A.pause(); paint(); return; }
    load(true);
  }
  function prev() {
    if (!st.order.length) return;
    if (A.currentTime > 3) { A.currentTime = 0; return; }
    st.idx = (st.idx - 1 + st.order.length) % st.order.length; load(true);
  }
  function pauseForClip() { if (!A.paused) A.pause(); }
  A.addEventListener('ended', () => next(true));
  A.addEventListener('play', paint); A.addEventListener('pause', paint);
  A.addEventListener('timeupdate', paintTime);
  A.addEventListener('loadedmetadata', () => {
    const t = cur(); if (t && t.source === 'local' && !t.duration && isFinite(A.duration)) {
      const rec = M.tracks.find(x => x.id === t.id); if (rec) { rec.duration = A.duration; DB.put('tracks', rec); }
    }
    paintTime();
  });
  if ('mediaSession' in navigator) {
    const h = (k, f) => { try { navigator.mediaSession.setActionHandler(k, f); } catch {} };
    h('play', () => A.play().catch(() => {})); h('pause', () => A.pause());
    h('previoustrack', prev); h('nexttrack', () => next(false));
    h('seekto', d => { if (d.seekTime != null) A.currentTime = d.seekTime; });
    h('seekbackward', d => { A.currentTime = Math.max(0, A.currentTime - (d.seekOffset || 10)); });
    h('seekforward', d => { A.currentTime = Math.min(A.duration || 0, A.currentTime + (d.seekOffset || 10)); });
  }
  function miniHtml() {
    const t = cur(); if (!t) return '';
    const a = artist(t.artist), c = tagColor(t.artist);
    const cover = t.cover || (t.albumId && a ? a.all.find(x => x.id === t.albumId)?.cover : null) || (a ? artistImg(a) : null);
    return `<div class="mini-main">
      <button class="mini-info" data-mact="mini-open" aria-label="เปิดเครื่องเล่น">${pic(cover, c, 'sq', (t.title || '?')[0], 'width:44px;height:44px')}<div class="tx"><div class="a">${esc(t.title)}</div><div class="small mute">${esc(a ? (SHORT[a.id] || a.name) : (t.sub || 'รวม'))}</div></div></button>
      <button class="pbtn" data-mact="m-prev" aria-label="เพลงก่อนหน้า">${FI.prev}</button>
      <button class="pbtn big" data-mact="m-toggle" aria-label="เล่น/หยุด">${A.paused ? FI.play : FI.pause}</button>
      <button class="pbtn" data-mact="m-next" aria-label="เพลงถัดไป">${FI.next}</button></div>
    <input class="seek mini-seek" type="range" min="0" max="1000" value="0" aria-label="เลื่อนเพลง">`;
  }
  function paint() {
    const t = cur();
    document.body.classList.toggle('has-mini', !!t);
    let m = $('#mini');
    if (!m) { m = document.createElement('div'); m.id = 'mini'; document.body.appendChild(m); }
    if (!t) { m.innerHTML = ''; m.classList.remove('show'); }
    else { if (m.dataset.id !== t.id || !m.innerHTML) { m.innerHTML = miniHtml(); m.dataset.id = t.id; } m.classList.add('show');
      m.querySelectorAll('[data-mact=m-toggle]').forEach(b => b.innerHTML = A.paused ? FI.play : FI.pause); }
    document.querySelectorAll('[data-track]').forEach(r => r.classList.toggle('playing', !!t && r.dataset.track === t.id));
    const fp = $('#fp-toggle'); if (fp) fp.innerHTML = A.paused ? FI.play : FI.pause;
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = A.paused ? 'paused' : 'playing';
    paintTime();
  }
  function paintTime() {
    const d = A.duration || cur()?.duration || 0, p = d ? A.currentTime / d : 0;
    document.querySelectorAll('.seek').forEach(s => { if (!s._drag) s.value = Math.round(p * 1000); s.style.setProperty('--p', (p * 100) + '%'); });
    const ct = $('#fp-cur'); if (ct) ct.textContent = fmtDur(A.currentTime);
    const dt = $('#fp-dur'); if (dt) dt.textContent = fmtDur(d);
  }
  function seekFrac(f) { const d = A.duration; if (d && isFinite(d)) A.currentTime = f * d; }
  function toggleShuffle() { st.shuffle = !st.shuffle; LS.set('mshuffle', st.shuffle); reshuffle(cur()?.id); st.idx = cur() ? 0 : st.idx; paintFull(); paint(); }
  function cycleRepeat() { st.repeat = st.repeat === 'off' ? 'all' : st.repeat === 'all' ? 'one' : 'off'; LS.set('mrepeat', st.repeat); paintFull(); }
  function openFull() {
    const t = cur(); if (!t) return;
    openSheet(fullHtml(), 'full');
  }
  function fullHtml() {
    const t = cur(); if (!t) return '';
    const a = artist(t.artist), c = tagColor(t.artist);
    const cover = t.cover || (t.albumId && a ? a.all.find(x => x.id === t.albumId)?.cover : null) || (a ? artistImg(a) : null);
    const q = st.order.map((id, i) => ({ t: trackItems().find(x => x.id === id), i })).filter(x => x.t);
    return `<div class="sheet-head"><h2>กำลังเล่น</h2><button class="iconbtn sm" data-mact="sheet-close" aria-label="ปิด">${FI.close}</button></div>
    <div class="fp" style="--c:${esc(c)}">${pic(cover, c, 'sq', (t.title || '?')[0], 'width:min(260px,62vw);aspect-ratio:1;border-radius:18px')}
      <div class="fp-title">${esc(t.title)}</div><div class="mute">${esc(a ? a.name : (t.sub || 'รวม'))}</div>
      <input class="seek" type="range" min="0" max="1000" value="0" aria-label="เลื่อนเพลง">
      <div class="fp-time small mute"><span id="fp-cur">0:00</span><span id="fp-dur">${fmtDur(A.duration || t.duration)}</span></div>
      <div class="fp-ctl">
        <button class="pbtn ${st.shuffle ? 'on' : ''}" data-mact="m-shuffle" aria-label="สุ่มเพลง" aria-pressed="${st.shuffle}">${FI.shuffle}</button>
        <button class="pbtn" data-mact="m-prev" aria-label="เพลงก่อนหน้า">${FI.prev}</button>
        <button class="pbtn big" id="fp-toggle" data-mact="m-toggle" aria-label="เล่น/หยุด">${A.paused ? FI.play : FI.pause}</button>
        <button class="pbtn" data-mact="m-next" aria-label="เพลงถัดไป">${FI.next}</button>
        <button class="pbtn ${st.repeat !== 'off' ? 'on' : ''}" data-mact="m-repeat" aria-label="เล่นซ้ำ">${FI.repeat}${st.repeat === 'one' ? '<i class="one">1</i>' : ''}</button>
      </div></div>
    <div class="lbl">คิวเพลง</div><div class="list qlist">${q.map(x => trackRow(x.t, null, x.i)).join('')}</div>`;
  }
  function jump(i) { st.idx = i; load(true); }
  function paintFull() { const s = $('#sheet.full .sheet-panel'); if (s) { s.innerHTML = fullHtml(); paint(); } }
  return { A, st, cur, playList, toggle, next, prev, pauseForClip, paint, openFull, seekFrac, toggleShuffle, cycleRepeat, paintFull, jump };
})();

function trackRow(t, listTag, qi) {
  const a = artist(t.artist), c = tagColor(t.artist);
  const al = t.albumId && a ? a.all.find(x => x.id === t.albumId) : null;
  const cover = t.cover || al?.cover || (a ? artistImg(a) : null);
  const cur = Player.cur();
  const menu = t.source === 'local'
    ? `<button class="iconbtn sm" data-mact="track-edit" data-id="${esc(t.id)}" aria-label="แก้ไข/ลบ">⋯</button>` : '';
  return `<div class="song track ${cur && cur.id === t.id ? 'playing' : ''}" data-track="${esc(t.id)}">
    <button class="track-main" data-mact="track-play" data-id="${esc(t.id)}" data-list="${esc(listTag ?? '')}" ${qi != null ? `data-qi="${qi}"` : ''}>
      ${pic(cover, c, 'sq', (t.title || '?')[0], 'width:46px;height:46px')}<div class="tx"><div class="a">${esc(t.title)}</div><div class="small mute">${esc([a ? (SHORT[a.id] || a.name) : (t.sub || 'รวม'), al ? al.title.replace(/ - (Single|EP)$/, '') : '', t.duration ? fmtDur(t.duration) : ''].filter(Boolean).join(' · '))}</div></div>
      <span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button>${menu}</div>`;
}
function viewMusic() {
  setAccent();
  const all = trackItems();
  const groups = [...realArtists().map(a => a.id), 'รวม'].filter(k => F.musicArtist === 'all' || F.musicArtist === k);
  const blocks = groups.map(k => {
    const list = all.filter(t => (t.artist || 'รวม') === k);
    if (!list.length) return '';
    const a = artist(k), c = tagColor(k);
    return `<section class="plist card" style="--c:${esc(c)}"><div class="plist-head"><div><b>${esc(a ? a.name : 'รวม')}</b><div class="small mute">${list.length} เพลง</div></div>
      <button class="btn sm" data-mact="play-list" data-tag="${esc(k)}">${FI.play}<span>เล่นทั้งหมด</span></button></div>
      <div class="list inner">${list.map(t => trackRow(t, k)).join('')}</div></section>`;
  }).join('');
  return topbar('เพลงของฉัน') + `<div class="toolrow">${filterChips('music', F.musicArtist)}<button class="btn add" data-mact="track-new">${FI.plus}<span>เพิ่มเพลง</span></button></div>
  ${blocks || `<div class="empty">ยังไม่มีเพลง — กด “เพิ่มเพลง” เพื่อเลือกไฟล์เพลงจากเครื่อง (mp3, m4a, aac, wav)</div>`}
  <div class="note small">เครื่องเล่น Spotify ที่ฝังในหน้าอัลบั้มยังใช้ได้ตามเดิม · เพลงในหน้านี้เล่นจากไฟล์ในเครื่อง/ลิงก์จาก ICgram</div>${localNote}`;
}
async function addTrackFiles(files) {
  const added = [];
  for (const f of files) {
    const p = L.parseAudioName(f.name);
    let artistId = F.musicArtist !== 'all' ? F.musicArtist : 'รวม';
    if (artistId === 'รวม' && p.artist) { const hit = realArtists().find(a => norm(p.artist).includes(norm(SHORT[a.id] || a.name)) || (a.group && norm(p.artist).includes(norm(a.group)))); if (hit) artistId = hit.id; }
    const t = { id: L.uid(), title: p.title || f.name, fileArtist: p.artist, artistId, albumId: null, createdAt: Date.now(), order: Date.now() + added.length, audio: f, mime: f.type, duration: null, name: f.name };
    try { await DB.put('tracks', t); M.tracks.push(t); added.push(t); } catch (e) { toast('บันทึกเพลงไม่ได้: ' + e.message); }
  }
  render();
  if (added.length === 1) openTrackEdit(added[0].id); else if (added.length) toast(`เพิ่ม ${added.length} เพลงแล้ว`);
}
function albumOptions(aid, sel) {
  const a = artist(aid);
  return `<option value="">— ไม่ระบุอัลบั้ม —</option>` + (a ? a.all.map(al => `<option value="${esc(al.id)}" ${sel === al.id ? 'selected' : ''}>${esc(al.title.replace(/ - (Single|EP)$/, ''))}</option>`).join('') : '');
}
function openTrackEdit(id) {
  const t = M.tracks.find(x => x.id === id); if (!t) return;
  openSheet(`<div class="sheet-head"><h2>แก้ไขเพลง</h2><button class="iconbtn sm" data-mact="sheet-close" aria-label="ปิด">${FI.close}</button></div>
    <div class="small mute" style="margin-bottom:8px">ไฟล์: ${esc(t.name || '')}</div>
    <div class="lbl">ชื่อเพลง</div><input id="trk-title" value="${esc(t.title)}">
    <div class="lbl">ศิลปิน (ข้อความจากชื่อไฟล์)</div><input id="trk-sub" value="${esc(t.fileArtist || '')}" placeholder="ไม่บังคับ">
    <div class="lbl">อยู่ในหมวดศิลปิน</div>${artistPick('track', t.artistId, true).replace('data-pick="track"', `data-pick="track" data-id="${esc(t.id)}"`)}
    <div class="lbl">อัลบั้ม (ไม่บังคับ)</div><select id="trk-album">${albumOptions(t.artistId, t.albumId)}</select>
    <div class="sheet-actions"><button class="btn" data-mact="track-save" data-id="${esc(t.id)}">บันทึก</button><button class="btn ghost danger" data-mact="track-del" data-id="${esc(t.id)}">${FI.trash}<span>ลบเพลง</span></button></div>`);
}


/* ---------- รูปศิลปิน (แกลเลอรี + ตั้งเป็นรูปโปรไฟล์) ---------- */
function viewGallery(a) {
  const list = galleryItems(a.id), prof = M.profile[a.id];
  const cells = list.map(g => {
    const isProf = prof && prof.id === g.id;
    return `<button class="gcell ${isProf ? 'is-prof' : ''}" data-mact="gal-open" data-id="${esc(g.id)}" data-aid="${esc(a.id)}">
      <img src="${esc(g.thumb || g.url)}" alt="" loading="lazy" decoding="async">${isProf ? `<span class="gprof">${FI.star} รูปโปรไฟล์</span>` : ''}${g.source === 'icgram' ? '<span class="gsrc">ICgram</span>' : ''}</button>`;
  }).join('');
  return `<div class="toolrow"><div class="small mute">${list.length} รูป${prof ? '' : ' · ยังใช้รูปเริ่มต้น'}</div><button class="btn add" data-mact="gal-new" data-aid="${esc(a.id)}">${FI.plus}<span>เพิ่มรูป</span></button></div>
  ${list.length ? `<div class="gallery">${cells}</div>` : `<div class="empty">ยังไม่มีรูปของ ${esc(a.name)} — กด “เพิ่มรูป” หรือดูรูปจาก ICgram</div>`}
  ${prof ? `<div style="text-align:center;margin-top:12px"><button class="btn ghost sm" data-mact="prof-reset" data-aid="${esc(a.id)}">กลับไปใช้รูปเริ่มต้น</button></div>` : ''}
  ${localNote}`;
}
function openGalleryItem(aid, id) {
  const g = galleryItems(aid).find(x => x.id === id); if (!g) return;
  const prof = M.profile[aid], isProf = prof && prof.id === id;
  openSheet(`<div class="sheet-head"><h2>รูป${esc(artist(aid)?.name ? ' · ' + artist(aid).name : '')}</h2><button class="iconbtn sm" data-mact="sheet-close" aria-label="ปิด">${FI.close}</button></div>
    <div class="gview"><img src="${esc(g.url)}" alt=""></div>
    <div class="sheet-actions">
      ${isProf ? '<span class="badge" style="--c:var(--accent)">เป็นรูปโปรไฟล์อยู่</span>' : `<button class="btn" data-mact="prof-set" data-aid="${esc(aid)}" data-id="${esc(id)}" data-src="${g.source}">${FI.star}<span>ตั้งเป็นรูปโปรไฟล์</span></button>`}
      ${g.source === 'local' ? `<button class="btn ghost danger" data-mact="gal-del" data-id="${esc(id)}">${FI.trash}<span>ลบรูป</span></button>` : ''}
    </div>`, 'gviewer');
}
async function addGalleryFiles(aid, files) {
  for (const f of files) {
    try { const r = await L.compressImage(f, 1600, 0.86); const p = { id: L.uid(), artistId: aid, createdAt: Date.now(), image: r.blob, w: r.w, h: r.h }; await DB.put('photos', p); M.photos.push(p); }
    catch { toast('อ่านรูปไม่ได้: ' + f.name); }
  }
  render();
}

/* ---------- ตั้งค่า: ข้อมูลในเครื่อง ---------- */
async function storageText() {
  try { const e = await navigator.storage.estimate(); return `ใช้ไป ${(e.usage / 1048576).toFixed(1)} MB จากที่เบราว์เซอร์ให้ประมาณ ${(e.quota / 1048576).toFixed(0)} MB`; } catch { return ''; }
}
function settingsBlock() {
  const n = { posts: M.posts.length, clips: M.clips.length, tracks: M.tracks.length, photos: M.photos.length };
  return `<h2>ข้อมูลในเครื่อง (โมเมนต์ · คลิป · เพลง · รูป)</h2><div class="list">
    <div class="row"><div><b>ที่เพิ่มเอง</b><div class="small mute">โพสต์ ${n.posts} · คลิป ${n.clips} · เพลง ${n.tracks} · รูป ${n.photos}</div><div class="small mute" id="storageinfo"></div></div></div>
    <div class="row"><div><b>สำรอง / กู้คืน</b><div class="small mute">ไฟล์ที่เพิ่มเองเก็บในเครื่องนี้เท่านั้น ล้างข้อมูลเบราว์เซอร์แล้วจะหาย — สำรองเป็น .zip ไว้ได้</div>
      <div style="margin-top:8px"><button class="btn sm" data-mact="backup-export">${FI.down}<span>สำรองข้อมูล (.zip)</span></button>
      <label class="btn ghost sm" for="backupfile">${FI.up}<span>กู้คืนจากไฟล์</span></label><input id="backupfile" type="file" accept=".zip,application/zip,.json,application/json" hidden></div></div></div>
    <div class="row"><div><b>รายการจาก ICgram ที่ซ่อนไว้</b><div class="small mute">${M.hidden.size} รายการ</div></div><button class="btn ghost sm" data-mact="unhide-all" ${M.hidden.size ? '' : 'disabled style="opacity:.5"'}>เลิกซ่อนทั้งหมด</button></div></div>`;
}
async function doExport() {
  try {
    const blob = await L.exportBackup();
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `my-idols-backup-${new Date().toISOString().slice(0, 10)}.zip`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('สร้างไฟล์สำรองแล้ว');
  } catch (e) { toast('สำรองไม่ได้: ' + e.message); }
}
async function doImport(file) {
  try { const c = await L.importBackup(file); await loadLocal(); render(); toast(`กู้คืนแล้ว: โพสต์ ${c.posts} · คลิป ${c.clips} · เพลง ${c.tracks} · รูป ${c.photos}`); }
  catch (e) { toast('กู้คืนไม่ได้: ' + e.message); }
}


/* ---------- hidden file inputs ---------- */
function fileInput(id, accept, multiple = true) {
  let i = document.getElementById(id);
  if (!i) { i = document.createElement('input'); i.type = 'file'; i.id = id; i.accept = accept; i.multiple = multiple; i.hidden = true; document.body.appendChild(i); }
  i.value = ''; i.click();
}

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  const pk = e.target.closest('[data-pick] [data-pickval]');
  if (pk) {
    const box = pk.closest('[data-pick]'), val = pk.dataset.pickval;
    box.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === pk));
    if (box.dataset.pick === 'post') draft.artist = val;
    if (box.dataset.pick === 'clip') { const c = M.clips.find(x => x.id === box.dataset.id); if (c) { c.artist = val; await DB.put('clips', c); } }
    if (box.dataset.pick === 'track') { const t = M.tracks.find(x => x.id === box.dataset.id); if (t) { t._artistPick = val; const sel = $('#trk-album'); if (sel) sel.innerHTML = albumOptions(val, t.albumId); } }
    return;
  }
  const fl = e.target.closest('[data-mfilter]');
  if (fl) { const k = fl.dataset.mfilter, v = fl.dataset.val; if (k === 'moment') F.momentArtist = v; if (k === 'clip') F.clipArtist = v; if (k === 'music') F.musicArtist = v; render(); return; }
  const lk = e.target.closest('[data-mlike]');
  if (lk) { const id = lk.dataset.mlike; const on = !lk.classList.contains('on'); await setLike(id, on); return; }
  const b = e.target.closest('[data-mact]'); if (!b) return;
  const act = b.dataset.mact, id = b.dataset.id, aid = b.dataset.aid;
  if (act === 'sheet-close') { closeSheet(); return; }
  if (act === 'post-new') return openPostSheet();
  if (act === 'post-rm') { const i = +b.dataset.i; const f = draft.files[i]; if (f?.url) URL.revokeObjectURL(f.url); draft.files.splice(i, 1); renderPostPrev(); return; }
  if (act === 'post-save') return savePost();
  if (act === 'post-del') {
    if (!confirm('ลบโพสต์นี้?')) return;
    await DB.del('posts', id); M.posts = M.posts.filter(x => x.id !== id); render(); return;
  }
  if (act === 'hide') return toggleHide(id);
  if (act === 'toggle-hidden') { M.showHidden = !M.showHidden; render(); return; }
  if (act === 'unhide-all') { M.hidden.clear(); await DB.kvSet('hidden', []); render(); return; }
  if (act === 'clip-new') return fileInput('clipfiles', 'video/*');
  if (act === 'clip-sound') {
    CL.muted = !CL.muted;
    document.querySelectorAll('.clip video').forEach(v => v.muted = CL.muted);
    updateSoundBtns(); return;
  }
  if (act === 'clip-del') {
    if (!confirm('ลบคลิปนี้?')) return;
    await DB.del('clips', id); M.clips = M.clips.filter(x => x.id !== id); L.dropUrl('clip:' + id); L.dropUrl('clipposter:' + id); render(); return;
  }
  if (act === 'clip-save') {
    const c = M.clips.find(x => x.id === id); if (c) { c.caption = ($('#clipcap')?.value || '').trim(); await DB.put('clips', c); }
    closeSheet(); render(); return;
  }
  if (act === 'track-new') return fileInput('audiofiles', 'audio/*,.mp3,.m4a,.aac,.wav');
  if (act === 'track-play') {
    if (b.dataset.qi != null && b.dataset.qi !== '') { Player.jump(+b.dataset.qi); return; }
    const all = trackItems();
    const tag = b.dataset.list;
    const list = tag ? all.filter(t => (t.artist || 'รวม') === tag) : all;
    const cur = Player.cur();
    if (cur && cur.id === id) { Player.toggle(); return; }
    Player.playList(list.length ? list : all, id, tag); return;
  }
  if (act === 'play-list') {
    const tag = b.dataset.tag, list = trackItems().filter(t => (t.artist || 'รวม') === tag);
    if (list.length) Player.playList(list, list[0].id, tag); return;
  }
  if (act === 'track-edit') return openTrackEdit(id);
  if (act === 'track-save') {
    const t = M.tracks.find(x => x.id === id);
    if (t) { t.title = ($('#trk-title')?.value || '').trim() || t.title; t.fileArtist = ($('#trk-sub')?.value || '').trim(); if (t._artistPick) { t.artistId = t._artistPick; delete t._artistPick; } t.albumId = $('#trk-album')?.value || null; await DB.put('tracks', t); }
    closeSheet(); render(); Player.paint(); return;
  }
  if (act === 'track-del') {
    if (!confirm('ลบเพลงนี้?')) return;
    await DB.del('tracks', id); M.tracks = M.tracks.filter(x => x.id !== id); L.dropUrl('track:' + id);
    if (Player.cur()?.id === id) { Player.A.pause(); Player.st.idx = -1; }
    closeSheet(); render(); Player.paint(); return;
  }
  if (act === 'm-toggle') return Player.toggle();
  if (act === 'm-next') return Player.next(false);
  if (act === 'm-prev') return Player.prev();
  if (act === 'm-shuffle') return Player.toggleShuffle();
  if (act === 'm-repeat') return Player.cycleRepeat();
  if (act === 'mini-open') return Player.openFull();
  if (act === 'gal-new') { galleryTarget = aid; return fileInput('galleryfiles', 'image/*'); }
  if (act === 'gal-open') return openGalleryItem(aid, id);
  if (act === 'prof-set') { M.profile[aid] = { source: b.dataset.src, id }; await DB.kvSet('profile', M.profile); closeSheet(); render(); toast('ตั้งเป็นรูปโปรไฟล์แล้ว'); return; }
  if (act === 'prof-reset') { delete M.profile[aid]; await DB.kvSet('profile', M.profile); render(); return; }
  if (act === 'gal-del') {
    if (!confirm('ลบรูปนี้?')) return;
    await DB.del('photos', id); M.photos = M.photos.filter(x => x.id !== id); L.dropUrl('photo:' + id);
    for (const k of Object.keys(M.profile)) if (M.profile[k].id === id) delete M.profile[k];
    await DB.kvSet('profile', M.profile);
    closeSheet(); render(); return;
  }
  if (act === 'backup-export') return doExport();
});
let galleryTarget = null;
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'postfiles') addPostFiles([...t.files]);
  if (t.id === 'clipfiles') addClipFiles([...t.files]);
  if (t.id === 'audiofiles') addTrackFiles([...t.files]);
  if (t.id === 'galleryfiles' && galleryTarget) addGalleryFiles(galleryTarget, [...t.files]);
  if (t.id === 'backupfile' && t.files[0]) doImport(t.files[0]);
});
document.addEventListener('input', e => {
  if (e.target.classList?.contains('seek')) { e.target._drag = true; Player.seekFrac(e.target.value / 1000); }
});
document.addEventListener('pointerup', e => { if (e.target.classList?.contains('seek')) e.target._drag = false; });

/* double-tap to like on moment images */
let lastTap = 0, lastEl = null;
document.addEventListener('click', e => {
  const car = e.target.closest('.mcarousel'); if (!car) return;
  const now = Date.now(), card = car.closest('.moment');
  if (now - lastTap < 320 && lastEl === car) {
    lastTap = 0; setLike(card.dataset.id, true); burst(car, e.clientX, e.clientY);
  } else { lastTap = now; lastEl = car; }
});

/* carousel dots */
document.addEventListener('scroll', e => {
  const car = e.target; if (!car.classList?.contains('mcarousel')) return;
  const i = Math.round(car.scrollLeft / car.clientWidth);
  car.parentElement.querySelectorAll('.mdots i').forEach((d, j) => d.classList.toggle('on', j === i));
}, true);

/* ---------- router hook ---------- */
function afterRender() {
  const h = location.hash.replace(/^#\/?/, '');
  const v = $('#view');
  v.classList.toggle('clips-view', h.startsWith('clips'));
  document.body.classList.toggle('route-clips', h.startsWith('clips'));
  if (h.startsWith('clips')) wireClips();
  if (h.startsWith('settings')) storageText().then(t => { const el = $('#storageinfo'); if (el) el.textContent = t; });
  Player.paint();
}
function beforeRender() { clipFeedLeave(); }

window.MyFeatures = { beforeRender, afterRender, viewClips, viewMusic, viewGallery, settingsBlock, Player,  M, F, FI, loadLocal, loadIg, postItems, clipItems, trackItems, galleryItems, visible, byTag, artistImg, profileOverride, toast, openSheet, closeSheet, artistPick, filterChips, localNote, tagBadge, tagColor, tagName, srcBadge, fmtDur, fmtWhen, liked, isHidden, setLike, toggleHide, hiddenCount, hiddenToggle, draft, openPostSheet, addPostFiles, savePost, renderPostPrev, viewMoments, momentCard, realArtists, SHORT };
})();

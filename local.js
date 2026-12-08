'use strict';
/* My Idols — ข้อมูลส่วนตัวในเครื่อง (IndexedDB) + สื่อจาก ICgram (ลิงก์ URL) + สำรอง/กู้คืน
   ทุกไฟล์ที่ Mill เพิ่มถูกเก็บใน IndexedDB ของเบราว์เซอร์เครื่องนี้เท่านั้น ไม่มีการอัปโหลด */
(function () {
const DB_NAME = 'my-idols-local', DB_VER = 1;
const STORES = ['posts', 'clips', 'tracks', 'photos', 'kv'];
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'kv' ? 'k' : 'id' }); });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(store, mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    let out;
    try { out = fn(s); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const DB = {
  all: store => tx(store, 'readonly', s => req(s.getAll())),
  get: (store, id) => tx(store, 'readonly', s => req(s.get(id))),
  put: (store, v) => tx(store, 'readwrite', s => req(s.put(v))),
  del: (store, id) => tx(store, 'readwrite', s => req(s.delete(id))),
  clear: store => tx(store, 'readwrite', s => req(s.clear())),
  async kvGet(k, d) { const r = await DB.get('kv', k); return r ? r.v : d; },
  kvSet: (k, v) => DB.put('kv', { k, v })
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- object URLs (แคชไว้ ไม่สร้างซ้ำ) ---------- */
const URLS = new Map();
function blobUrl(key, blob) {
  if (!blob) return '';
  if (!URLS.has(key)) URLS.set(key, URL.createObjectURL(blob));
  return URLS.get(key);
}
function dropUrl(key) { const u = URLS.get(key); if (u) { URL.revokeObjectURL(u); URLS.delete(key); } }

/* ---------- ย่อ/บีบอัดรูป ---------- */
async function compressImage(file, max = 1440, q = 0.85) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
  const w0 = bmp.width, h0 = bmp.height, sc = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * sc), h = Math.round(h0 * sc);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
  return { blob: blob || file, w, h };
}
/* ภาพปกเล็กสำหรับคลิป (จับเฟรมจากวิดีโอ) */
async function videoPoster(blob, at = 0.5) {
  return new Promise(res => {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
    const url = URL.createObjectURL(blob); let done = false;
    const finish = out => { if (done) return; done = true; URL.revokeObjectURL(url); res(out); };
    v.onloadeddata = () => { try { v.currentTime = Math.min(at, (v.duration || 1) / 2); } catch { finish(null); } };
    v.onseeked = () => {
      try {
        const sc = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(b => finish(b), 'image/jpeg', 0.8);
      } catch { finish(null); }
    };
    v.onerror = () => finish(null);
    setTimeout(() => finish(null), 8000);
    v.src = url;
  });
}

/* ---------- ชื่อเพลงจากชื่อไฟล์ ---------- */
function parseAudioName(name) {
  let s = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/^\d{1,3}[\s.\-]+(?=\D)/, ''); // เลขแทร็กนำหน้า
  const m = s.split(/\s+[-–—]\s+/);
  if (m.length >= 2) return { artist: m[0].trim(), title: m.slice(1).join(' - ').trim() };
  return { artist: '', title: s };
}

/* ---------- ZIP แบบไม่บีบอัด (store) สำหรับสำรองข้อมูล ---------- */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function dosTime(d) {
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}
async function zipWrite(files) { // files: [{name, blob}]
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const dt = dosTime(new Date());
  for (const f of files) {
    const name = enc.encode(f.name), data = new Uint8Array(await f.blob.arrayBuffer()), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dt.time, true); lh.setUint16(12, dt.date, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(lh.buffer, name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dt.time, true); ch.setUint16(14, dt.date, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, off, true);
    central.push(ch.buffer, name);
    off += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((a, b) => a + b.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}
async function zipRead(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('ไฟล์ไม่ใช่ zip ที่ถูกต้อง');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const out = {}, dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip เสีย');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl));
    const lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true), start = lho + 30 + lnl + lel;
    let data = buf.slice(start, start + csize);
    if (method === 8) {
      const ds = new DecompressionStream('deflate-raw');
      data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer());
    } else if (method !== 0) throw new Error('zip บีบอัดแบบที่อ่านไม่ได้');
    out[name] = data;
    p += 46 + nl + el + cl;
  }
  return out;
}

/* ---------- สำรอง / กู้คืน ---------- */
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
const extOf = (blob, fallback) => MIME_EXT[blob?.type] || (fallback || 'bin');
async function exportBackup() {
  const files = [], manifest = { app: 'my-idols', version: 1, exported: new Date().toISOString(), posts: [], clips: [], tracks: [], photos: [], kv: [] };
  for (const p of await DB.all('posts')) {
    const imgs = [];
    for (let i = 0; i < p.images.length; i++) { const path = `posts/${p.id}_${i}.${extOf(p.images[i].blob, 'jpg')}`; files.push({ name: path, blob: p.images[i].blob }); imgs.push({ path, w: p.images[i].w, h: p.images[i].h }); }
    manifest.posts.push({ ...p, images: imgs });
  }
  for (const c of await DB.all('clips')) {
    const path = `clips/${c.id}.${extOf(c.video, 'mp4')}`; files.push({ name: path, blob: c.video });
    let poster = null;
    if (c.poster) { poster = `clips/${c.id}_poster.jpg`; files.push({ name: poster, blob: c.poster }); }
    manifest.clips.push({ ...c, video: path, poster });
  }
  for (const t of await DB.all('tracks')) { const path = `music/${t.id}.${extOf(t.audio, 'mp3')}`; files.push({ name: path, blob: t.audio }); manifest.tracks.push({ ...t, audio: path }); }
  for (const p of await DB.all('photos')) { const path = `photos/${p.id}.${extOf(p.image, 'jpg')}`; files.push({ name: path, blob: p.image }); manifest.photos.push({ ...p, image: path }); }
  manifest.kv = await DB.all('kv');
  files.unshift({ name: 'manifest.json', blob: new Blob([JSON.stringify(manifest)], { type: 'application/json' }) });
  return zipWrite(files);
}
const EXT_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav' };
async function importBackup(file) {
  let entries;
  if (/\.json$/i.test(file.name)) { entries = { 'manifest.json': new Uint8Array(await file.arrayBuffer()) }; }
  else entries = await zipRead(file);
  if (!entries['manifest.json']) throw new Error('ไม่พบ manifest.json ในไฟล์สำรอง');
  const m = JSON.parse(new TextDecoder().decode(entries['manifest.json']));
  if (m.app !== 'my-idols') throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ My Idols');
  const blob = path => { const d = entries[path]; if (!d) return null; const ext = path.split('.').pop().toLowerCase(); return new Blob([d], { type: EXT_MIME[ext] || '' }); };
  const counts = { posts: 0, clips: 0, tracks: 0, photos: 0 };
  for (const p of m.posts || []) { await DB.put('posts', { ...p, images: p.images.map(x => ({ blob: blob(x.path), w: x.w, h: x.h })).filter(x => x.blob) }); counts.posts++; }
  for (const c of m.clips || []) { const v = blob(c.video); if (v) { await DB.put('clips', { ...c, video: v, poster: c.poster ? blob(c.poster) : null }); counts.clips++; } }
  for (const t of m.tracks || []) { const a = blob(t.audio); if (a) { await DB.put('tracks', { ...t, audio: a }); counts.tracks++; } }
  for (const p of m.photos || []) { const im = blob(p.image); if (im) { await DB.put('photos', { ...p, image: im }); counts.photos++; } }
  for (const k of m.kv || []) await DB.put('kv', k);
  return counts;
}

window.Local = { DB, uid, blobUrl, dropUrl, compressImage, videoPoster, parseAudioName, exportBackup, importBackup };
})();

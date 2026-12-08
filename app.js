'use strict';
/* My Idols — แอพแฟนคลับส่วนตัว (static, ไม่มี backend) */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = t => String(t).toLowerCase().replace(/[^a-z0-9ก-๙가-힣ぁ-んァ-ヶ一-龥]+/g, '');
const LS = { get(k, d) { try { const v = localStorage.getItem('idols.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { localStorage.setItem('idols.' + k, JSON.stringify(v)); } };
const CFG = window.IDOLS_CONFIG || {};
const I = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.7-8 11-8 11z"/></svg>',
  cog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.6 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.6-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeoff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.7M6.5 6.9C3.7 8.6 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 004.2 4.2"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>'
};
let D = null, ARTISTS = [], ALBUMS = {};
const S = { albumFilter: 'all', songQ: '', songSort: 'new', favArtist: 'all', searchQ: '' };

/* ---------- ข้อมูล ---------- */
async function load() {
  D = await (await fetch('data/artists.json?' + (D ? '' : 'v=1'), { cache: 'no-cache' })).json();
  const groups = Object.fromEntries((D.groups || []).map(g => [g.id, g]));
  ARTISTS = D.artists.map(a => {
    const own = (a.albums || []).map(x => ({ ...x, _own: true }));
    const gr = (a.groups || []).flatMap(id => (groups[id]?.albums || []).map(x => ({ ...x, label: x.label || groups[id].label || groups[id].name })));
    const seen = new Set(), all = [];
    [...own, ...gr].forEach(x => { if (!seen.has(x.id)) { seen.add(x.id); all.push(x); } });
    all.sort((x, y) => (y.release || '').localeCompare(x.release || ''));
    const grp = (a.groups || []).map(id => groups[id]).filter(Boolean);
    return { ...a, all, grp };
  });
  ALBUMS = {};
  ARTISTS.forEach(a => a.all.forEach(al => { (ALBUMS[al.id] ||= { album: al, artists: [] }).artists.push(a.id); }));
}
const artist = id => ARTISTS.find(a => a.id === id);
const artistImg = a => (window.MyFeatures ? MyFeatures.artistImg(a) : a?.image) || null;
function songsOf(a) {
  const m = new Map();
  [...a.all].sort((x, y) => (x.release || '').localeCompare(y.release || '')).forEach(al => (al.tracks || []).forEach(t => {
    const k = 's:' + norm(t.title);
    if (!m.has(k)) m.set(k, { key: k, title: t.title, year: (al.release || '').slice(0, 4), first: al, albums: [] });
    m.get(k).albums.push(al);
  }));
  return [...m.values()];
}
const favs = () => new Set(LS.get('favs', []));
function toggleFav(k) { const f = favs(); f.has(k) ? f.delete(k) : f.add(k); LS.set('favs', [...f]); }
const spSearch = q => 'https://open.spotify.com/search/' + encodeURIComponent(q);
const accentOf = a => a?.theme || '#e11d48';
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('th-TH-u-ca-gregory', { year: 'numeric', month: 'short', day: 'numeric' }) : 'TODO';

/* ---------- ชิ้นส่วน UI ---------- */
const pic = (url, c, cls = 'sq', ini = '', extra = '') => `<div class="pic ${cls}" style="--c:${esc(c)};${extra}">${ini ? `<span class="ini">${esc(ini)}</span>` : ''}${url ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>`;
const heartBtn = (k, on) => `<button class="heart ${on ? 'on' : ''}" data-fav="${esc(k)}" aria-label="ถูกใจ" aria-pressed="${on}">${I.heart}</button>`;
function songRow(s, aid, f) {
  const al = s.first;
  const owner = aid || ALBUMS[al.id]?.artists[0];
  return `<div class="song"><a class="tx" href="#/artist/${owner}/album/${al.id}" style="color:inherit"><div class="a">${esc(s.title)}</div><div class="small mute">${esc(al.title.replace(/ - (Single|EP)$/, ''))} · ${esc(s.year)}${s.albums.length > 1 ? ' · อีก ' + (s.albums.length - 1) + ' อัลบั้ม' : ''}</div></a>${heartBtn(s.key, f.has(s.key))}</div>`;
}
function albumCard(al, aid) {
  const a = artist(aid);
  return `<a class="card album" href="#/artist/${aid}/album/${al.id}" style="--c:${esc(accentOf(a))}">${pic(al.cover, accentOf(a), 'sq', al.title[0])}<div class="t">${esc(al.title.replace(/ - (Single|EP)$/, ''))}</div><div class="small mute">${esc(al.release?.slice(0, 4) || 'TODO')} · ${esc(al.type || '')}${al.label ? ` <span class="badge" style="--c:var(--accent)">${esc(al.label)}</span>` : ''}</div></a>`;
}
function setAccent(c) { document.documentElement.style.setProperty('--accent', c || '#e11d48'); document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg') || '#111'; }

/* ---------- เมนู ---------- */
const NAV = [['#/', 'หน้าแรก', I.home], ['#/moments', 'โมเมนต์', FI.moments], ['#/clips', 'คลิป', FI.clips], ['#/music', 'เพลงของฉัน', FI.music], ['#/settings', 'ตั้งค่า', I.cog]];
const NAV_SIDE_EXTRA = [['#/search', 'ค้นหา', I.search], ['#/favorites', 'ที่ชอบ', I.heart]];
function renderNav(route) {
  const on = h => (h === '#/' ? route === '' || route.startsWith('artist') : route.startsWith(h.slice(2)));
  $('#tabs').innerHTML = NAV.map(([h, t, i]) => `<a href="${h}" class="${on(h) ? 'on' : ''}">${i}<span>${t}</span></a>`).join('');
  $('#side').innerHTML = `<div class="logo">My Idols</div>` + NAV.map(([h, t, i]) => `<a href="${h}" class="${on(h) ? 'on' : ''}">${i}${t}</a>`).join('') +
    `<div class="sec">เพิ่มเติม</div>` + NAV_SIDE_EXTRA.map(([h, t, i]) => `<a href="${h}" class="${route.startsWith(h.slice(2)) ? 'on' : ''}">${i}${t}</a>`).join('') +
    `<div class="sec">ศิลปิน</div>` + ARTISTS.map(a => `<a href="#/artist/${a.id}/albums" class="${route.startsWith('artist/' + a.id) ? 'on' : ''}"><span class="dot" style="--c:${esc(accentOf(a))}"></span>${esc(a.todo ? 'TODO (ศิลปินที่ 3)' : a.name)}</a>`).join('');
}
const topbar = title => `<div class="topbar"><h1>${title}</h1><div style="display:flex;gap:8px">
  <button class="iconbtn ${LS.get('discreet', false) ? 'on' : ''}" data-act="discreet" aria-label="โหมดดิสครีต" title="โหมดดิสครีต">${LS.get('discreet', false) ? I.eyeoff : I.eye}</button>
  <button class="iconbtn" data-act="theme" aria-label="สลับธีม" title="Dark/Light">${I.moon}</button></div></div>`;

/* ---------- หน้า ---------- */
function nextDate() {
  const today = new Date().toISOString().slice(0, 10);
  return (D.importantDates || []).filter(x => x.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
}
function viewHome() {
  setAccent();
  const f = favs(), nd = nextDate();
  const cards = ARTISTS.map(a => {
    const c = accentOf(a);
    if (a.todo) return `<a class="card artist-card todo" href="#/artist/${a.id}/albums" style="--c:${c}">${pic(null, c, 'round', '?', 'width:64px;height:64px')}<div class="meta"><div class="nm">${esc(a.name)} <span class="badge todo-b">TODO</span></div><div class="small mute">รอ Mill ยืนยันว่าเป็นใคร (แก้ใน data/artists.json)</div></div></a>`;
    let fav = '';
    const fs = a.favoriteSong;
    if (fs) { fav = `<div class="fav-line">♥ เพลงโปรด: <b>${esc(fs.title)}</b> · ${esc((a.all.find(x => x.id === fs.albumId)?.title || '').replace(/ - (Single|EP)$/, ''))}</div>`; }
    else { const mine = songsOf(a).find(s => f.has(s.key)); fav = `<div class="fav-line">${mine ? `♥ เพลงโปรด: <b>${esc(mine.title)}</b>` : 'ยังไม่ได้เลือกเพลงโปรด (กดหัวใจในหน้าเพลง)'}</div>`; }
    return `<a class="card artist-card" href="#/artist/${a.id}/albums" style="--c:${c}">${pic(artistImg(a), c, 'round', a.name[0], 'width:64px;height:64px')}<div class="meta"><div class="nm">${esc(a.name)}</div><div class="small mute">${esc(a.group || '')} · ${a.all.length} อัลบั้ม</div>${fav}</div></a>`;
  }).join('');
  let cd;
  if (nd) {
    const days = Math.round((new Date(nd.date + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
    cd = `<div class="countdown"><div class="days">${days}</div><div><div style="font-weight:600">วัน ถึง ${esc(nd.title)}</div><div class="small mute">${fmtDate(nd.date)}${nd.artistId ? ' · ' + esc(artist(nd.artistId)?.name || '') : ''}</div></div></div>`;
  } else cd = `<div class="empty">ยังไม่มีวันสำคัญ — เพิ่มใน <code>importantDates</code> ของ data/artists.json (เช่น วันเกิด คอนเสิร์ต วันปล่อยเพลง)</div>`;
  return topbar('My Idols') + `<h2 style="margin-top:6px">ศิลปินของฉัน</h2><div class="grid home-grid">${cards}</div><h2>วันสำคัญถัดไป</h2>${cd}
  <div class="chips quick"><a class="chip" href="#/search">${I.search} ค้นหา</a><a class="chip" href="#/favorites">${I.heart} ที่ชอบ</a><a class="chip" href="#/moments">${FI.moments} โมเมนต์</a><a class="chip" href="#/clips">${FI.clips} คลิป</a><a class="chip" href="#/music">${FI.music} เพลงของฉัน</a></div>
  <p class="small mute" style="margin-top:22px">ข้อมูลจาก ${esc(D.meta.source)} · อัปเดต ${esc(D.meta.generated)} · แอพนี้ใช้ส่วนตัวเท่านั้น</p>`;
}
function viewArtist(id, tab, aid) {
  const a = artist(id);
  if (!a) return `<div class="empty">ไม่พบศิลปิน</div>`;
  setAccent(accentOf(a));
  const c = accentOf(a);
  const profile = `<div class="profile">${pic(artistImg(a), c, 'round', a.name[0], 'width:84px;height:84px')}<div><h1>${esc(a.todo ? 'TODO' : a.name)}</h1><div class="small mute">${esc(a.group || '')}</div>${a.todo ? '<span class="badge todo-b">รอข้อมูล</span>' : `<div class="small mute">${a.all.length} อัลบั้ม · ${songsOf(a).length} เพลง</div>`}</div></div>`;
  if (a.todo) return topbar('') + `<div class="artist-layout">${profile}<div class="card todo" style="padding:18px"><b>ช่องศิลปินคนที่ 3 ยังว่าง</b><p class="mute" style="margin-top:8px">${esc(a.todoNote || '')}</p></div></div>`;
  let body;
  if (aid) body = viewAlbum(a, aid);
  else if (tab === 'songs') body = viewSongs(a);
  else if (tab === 'timeline') body = viewTimeline(a);
  else if (tab === 'photos') body = window.MyFeatures ? MyFeatures.viewGallery(a) : '';
  else body = viewAlbums(a);
  const tabs = ['albums|อัลบั้ม', 'songs|เพลง', 'timeline|ไทม์ไลน์', 'photos|รูป'].map(x => { const [k, t] = x.split('|'); return `<a href="#/artist/${id}/${k}" class="${!aid && (tab || 'albums') === k ? 'on' : ''}">${t}</a>`; }).join('');
  return topbar('') + `<div class="artist-layout">${profile}<div><div class="subtabs">${tabs}</div>${body}</div></div>`;
}
function spotifyArtistUrl(a) { return a.spotifyArtist || a.grp.find(g => g.spotifyArtist)?.spotifyArtist; }
function viewAlbums(a) {
  const labels = [...new Set(a.all.map(x => x.label || 'เดี่ยว'))];
  const flt = labels.includes(S.albumFilter) || S.albumFilter === 'all' ? S.albumFilter : 'all';
  const list = a.all.filter(x => flt === 'all' || (x.label || 'เดี่ยว') === flt);
  const chips = labels.length > 1 ? `<div class="chips">${['all', ...labels].map(l => `<button class="chip ${flt === l ? 'on' : ''}" data-albumfilter="${esc(l)}">${l === 'all' ? 'ทั้งหมด' : esc(l)}</button>`).join('')}</div>` : '';
  const su = spotifyArtistUrl(a);
  let top = '';
  if (su) top = `<div class="embed"><iframe loading="lazy" height="152" src="${esc(su.replace('open.spotify.com/', 'open.spotify.com/embed/'))}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>`;
  else top = `<a class="btn ghost" target="_blank" rel="noopener" href="${spSearch(a.name)}">ค้นหา ${esc(a.name)} บน Spotify</a>`;
  if (a.grp.length) top += `<div class="note">อัลบั้มที่ติดป้าย <span class="badge" style="--c:var(--accent)">${esc(a.grp.map(g => g.label || g.name).join(', '))}</span> เป็นผลงานของวง ไม่ใช่ผลงานเดี่ยว · ผลงานเดี่ยวที่ยืนยันได้ตอนนี้มีเท่าที่แสดง (ที่เหลือเป็น TODO)</div>`;
  return top + chips + (list.length ? `<div class="grid albums">${list.map(x => albumCard(x, a.id)).join('')}</div>` : `<div class="empty">ยังไม่มีอัลบั้ม</div>`);
}
function viewSongs(a) {
  const f = favs();
  return `<div class="tools"><input id="songq" type="search" placeholder="ค้นหาเพลง…" value="${esc(S.songQ)}"><select id="songsort"><option value="new" ${S.songSort === 'new' ? 'selected' : ''}>ปีใหม่→เก่า</option><option value="old" ${S.songSort === 'old' ? 'selected' : ''}>ปีเก่า→ใหม่</option><option value="az" ${S.songSort === 'az' ? 'selected' : ''}>ชื่อ A→Z</option></select></div><div id="songlist" class="list" data-aid="${a.id}">${songListHtml(a, f)}</div>`;
}
function songListHtml(a, f) {
  let l = songsOf(a).filter(s => !S.songQ || norm(s.title).includes(norm(S.songQ)));
  l.sort((x, y) => S.songSort === 'az' ? x.title.localeCompare(y.title) : S.songSort === 'old' ? x.year.localeCompare(y.year) : y.year.localeCompare(x.year));
  return l.length ? l.map(s => songRow(s, a.id, f)).join('') : `<div class="empty" style="border:0">ไม่พบเพลง</div>`;
}
function viewTimeline(a) {
  const by = {};
  a.all.forEach(x => (by[(x.release || 'TODO').slice(0, 4)] ||= []).push(x));
  return Object.keys(by).sort().reverse().map(y => `<div class="year">${y}</div><div class="tl">${by[y].map(x => `<a href="#/artist/${a.id}/album/${x.id}">${pic(x.cover, accentOf(a), 'sq', x.title[0])}<div><div style="font-weight:600">${esc(x.title)}</div><div class="small mute">${fmtDate(x.release)} · ${esc(x.type || '')}${x.label ? ' · ' + esc(x.label) : ''}</div></div></a>`).join('')}</div>`).join('') || `<div class="empty">ยังไม่มีข้อมูล</div>`;
}
function viewAlbum(a, aid) {
  const al = a.all.find(x => x.id === aid);
  if (!al) return `<div class="empty">ไม่พบอัลบั้ม</div>`;
  const f = favs();
  const emb = al.spotify
    ? `<div class="embed"><iframe loading="lazy" height="352" src="${esc(al.spotify.replace('open.spotify.com/', 'open.spotify.com/embed/'))}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>`
    : '';
  const sp = `<a class="btn" target="_blank" rel="noopener" href="${esc(al.spotify || spSearch(al.title.replace(/ - (Single|EP)$/, '') + ' ' + (al.note && al.label !== 'ร่วมงาน' ? 'IVE' : a.name)))}">${al.spotify ? 'เปิดใน Spotify' : 'ค้นหาใน Spotify'}</a>`;
  const am = al.appleMusic ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(al.appleMusic)}">Apple Music</a>` : '';
  const tracks = (al.tracks || []).map(t => { const k = 's:' + norm(t.title); return `<div class="song"><span class="no">${t.no}</span><div class="tx"><div class="a">${esc(t.title)}</div></div>${heartBtn(k, f.has(k))}</div>`; }).join('');
  return `<a href="#/artist/${a.id}/albums" class="small mute">← กลับ</a><div class="album-detail" style="margin-top:10px"><div><div class="album-head">${pic(al.cover, accentOf(a), 'sq', al.title[0])}<div><h1 style="font-size:24px">${esc(al.title)}</h1><div class="mute">${fmtDate(al.release)} · ${esc(al.type || '')}</div>${al.label ? `<span class="badge" style="--c:var(--accent)">${esc(al.label)}</span>` : ''}${al.note ? `<div class="small mute">${esc(al.note)}</div>` : ''}<div style="margin-top:8px">${sp}${am}</div></div></div>${emb}${!al.spotify ? '<div class="note">ยังไม่มีลิงก์ Spotify ที่ยืนยันแล้วสำหรับอัลบั้มนี้ จึงใช้ปุ่มค้นหาแทน (ใส่ช่อง <code>spotify</code> ใน JSON เพื่อให้มีเครื่องเล่น)</div>' : ''}</div><div class="list">${tracks || '<div class="empty" style="border:0">TODO: ยังไม่มีรายชื่อเพลง</div>'}</div></div>`;
}
function viewFavorites() {
  setAccent();
  const f = favs(), m = new Map();
  ARTISTS.forEach(a => songsOf(a).forEach(s => { if (f.has(s.key)) { const e = m.get(s.key) || { s, ids: [] }; e.ids.push(a.id); m.set(s.key, e); } }));
  const real = ARTISTS.filter(a => !a.todo);
  const chips = `<div class="chips"><button class="chip ${S.favArtist === 'all' ? 'on' : ''}" data-favartist="all">ทั้งหมด</button>${real.map(a => `<button class="chip ${S.favArtist === a.id ? 'on' : ''}" style="--c:${esc(accentOf(a))}" data-favartist="${a.id}">${esc(a.name)}</button>`).join('')}</div>`;
  const list = [...m.values()].filter(e => S.favArtist === 'all' || e.ids.includes(S.favArtist));
  return topbar('ที่ชอบ') + chips + (list.length ? `<div class="list">${list.map(e => songRow(e.s, S.favArtist !== 'all' ? S.favArtist : e.ids[0], f)).join('')}</div>` : `<div class="empty">ยังไม่มีเพลงที่กดหัวใจ — กด ♥ ที่เพลงใดก็ได้ในหน้าอัลบั้มหรือหน้าเพลง</div>`);
}
function searchResults(q) {
  if (!q.trim()) return `<div class="empty">พิมพ์ชื่อเพลงหรืออัลบั้มเพื่อค้นหาในทุกศิลปิน</div>`;
  const f = favs(), n = norm(q), songs = new Map(), albums = new Map();
  ARTISTS.forEach(a => {
    songsOf(a).forEach(s => { if (norm(s.title).includes(n) && !songs.has(s.key)) songs.set(s.key, { s, a }); });
    a.all.forEach(al => { if ((norm(al.title).includes(n)) && !albums.has(al.id)) albums.set(al.id, { al, a }); });
  });
  return `<h2>อัลบั้ม (${albums.size})</h2>${albums.size ? `<div class="grid albums">${[...albums.values()].slice(0, 24).map(x => albumCard(x.al, x.a.id)).join('')}</div>` : '<div class="empty">ไม่พบ</div>'}
  <h2>เพลง (${songs.size})</h2>${songs.size ? `<div class="list">${[...songs.values()].slice(0, 60).map(x => songRow(x.s, x.a.id, f)).join('')}</div>` : '<div class="empty">ไม่พบ</div>'}`;
}
function viewSearch() { setAccent(); return topbar('ค้นหา') + `<input id="gq" type="search" placeholder="ค้นหาเพลง / อัลบั้ม ทุกศิลปิน…" value="${esc(S.searchQ)}" autocomplete="off"><div id="gres">${searchResults(S.searchQ)}</div>`; }

/* ---------- Spotify PKCE ---------- */
const SP_SCOPE = 'user-top-read user-read-recently-played';
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function spLogin() {
  const v = b64u(crypto.getRandomValues(new Uint8Array(48))), st = b64u(crypto.getRandomValues(new Uint8Array(12)));
  const ch = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  LS.set('sp_verifier', v); LS.set('sp_state', st);
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: CFG.spotifyClientId, response_type: 'code', redirect_uri: CFG.redirectUri, scope: SP_SCOPE, state: st, code_challenge_method: 'S256', code_challenge: ch });
}
async function spCallback() {
  const p = new URLSearchParams(location.search);
  if (!p.get('code') && !p.get('error')) return;
  history.replaceState(null, '', location.pathname + '#/settings');
  if (p.get('error') || p.get('state') !== LS.get('sp_state')) { LS.set('sp_err', 'เชื่อม Spotify ไม่สำเร็จ: ' + (p.get('error') || 'state ไม่ตรง')); return; }
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: CFG.spotifyClientId, grant_type: 'authorization_code', code: p.get('code'), redirect_uri: CFG.redirectUri, code_verifier: LS.get('sp_verifier', '') }) });
  const j = await r.json();
  if (j.access_token) { LS.set('sp_tok', { t: j.access_token, exp: Date.now() + j.expires_in * 1000 - 60000 }); LS.set('sp_err', ''); } else LS.set('sp_err', 'แลก token ไม่สำเร็จ: ' + (j.error_description || j.error));
}
const spTok = () => { const t = LS.get('sp_tok', null); return t && t.exp > Date.now() ? t.t : null; };
async function spStats() {
  const box = $('#spstats'); if (!box) return; const t = spTok();
  if (!t) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="mute">กำลังโหลด…</div>';
  const H = { Authorization: 'Bearer ' + t };
  try {
    const [top, rec] = await Promise.all([fetch('https://api.spotify.com/v1/me/top/tracks?limit=50&time_range=medium_term', { headers: H }).then(r => r.json()), fetch('https://api.spotify.com/v1/me/player/recently-played?limit=50', { headers: H }).then(r => r.json())]);
    if (top.error || rec.error) throw new Error((top.error || rec.error).message);
    const topT = top.items || [], recT = (rec.items || []).map(x => x.track);
    const match = (tr, a) => tr.artists.some(x => a.spotifyMatch?.some(m => m.toLowerCase() === x.name.toLowerCase()));
    box.innerHTML = ARTISTS.filter(a => !a.todo).map(a => {
      const tt = topT.filter(x => match(x, a)), rr = recT.filter(x => match(x, a));
      return `<div class="card" style="padding:14px;margin-bottom:10px;--c:${esc(accentOf(a))};border-left:5px solid ${esc(accentOf(a))}"><b>${esc(a.name)}</b><div class="small mute">ใน Top 50 (~6 เดือน): ${tt.length} เพลง · ในที่เพิ่งฟัง 50 เพลงล่าสุด: ${rr.length}</div>${tt.slice(0, 5).map((x, i) => `<div class="small">${i + 1}. ${esc(x.name)}</div>`).join('')}</div>`;
    }).join('') || '';
  } catch (e) { box.innerHTML = `<div class="note">โหลดสถิติไม่ได้: ${esc(e.message)} (ลองเชื่อมใหม่)</div>`; localStorage.removeItem('idols.sp_tok'); }
}
function viewSettings() {
  setAccent();
  const ready = CFG.spotifyClientId && CFG.redirectUri, tok = spTok(), err = LS.get('sp_err', '');
  const spBlock = !ready ? `<div class="note">ยังไม่ได้ตั้งค่า Spotify — ใส่ <code>spotifyClientId</code> และ <code>redirectUri</code> ในไฟล์ <code>config.js</code> (ดูวิธีใน README) แล้วปุ่มเชื่อมจะใช้งานได้ ส่วนเครื่องเล่น/ลิงก์ Spotify ในหน้าอัลบั้มใช้ได้เลยโดยไม่ต้องตั้งค่า</div><button class="btn ghost" disabled style="opacity:.5">เชื่อม Spotify</button>`
    : tok ? `<button class="btn ghost" data-act="splogout">ยกเลิกการเชื่อม</button><div id="spstats" style="margin-top:12px"></div>` : `<button class="btn" data-act="splogin">เชื่อม Spotify</button>`;
  return topbar('ตั้งค่า') + `<div class="list"><div class="row"><div><b>โหมดดิสครีต</b><div class="small mute">ซ่อนรูปและปกทั้งหมด แสดงเป็นบล็อกสี (ซ่อนเครื่องเล่น Spotify ด้วย)</div></div><button class="switch ${LS.get('discreet', false) ? 'on' : ''}" data-act="discreet" aria-label="สลับโหมดดิสครีต"></button></div>
  <div class="row"><div><b>ธีม</b><div class="small mute">${LS.get('theme', 'dark') === 'dark' ? 'มืด' : 'สว่าง'}</div></div><button class="switch ${LS.get('theme', 'dark') === 'light' ? 'on' : ''}" data-act="theme" aria-label="สลับธีม"></button></div></div>
  <h2>Spotify</h2>${err ? `<div class="note">${esc(err)}</div>` : ''}${spBlock}
  ${window.MyFeatures ? MyFeatures.settingsBlock() : ''}
  <h2>เกี่ยวกับ</h2><p class="small mute">My Idols v1 · ใช้ส่วนตัว ไม่ได้เผยแพร่หรือขาย · รูปปกโหลดจาก Apple/Spotify ตรงๆ ไม่ได้เก็บไว้ในแอพ</p>`;
}

/* ---------- router ---------- */
function render() {
  const h = location.hash.replace(/^#\/?/, ''), p = h.split('/');
  renderNav(h);
  let html;
  if (p[0] === 'artist') html = viewArtist(p[1], p[2] === 'album' ? 'albums' : p[2], p[2] === 'album' ? p[3] : null);
  else if (p[0] === 'favorites') html = viewFavorites();
  else if (p[0] === 'search') html = viewSearch();
  else if (p[0] === 'settings') html = viewSettings();
  else if (p[0] === 'moments' && window.MyFeatures) html = MyFeatures.viewMoments();
  else if (p[0] === 'clips' && window.MyFeatures) html = MyFeatures.viewClips();
  else if (p[0] === 'music' && window.MyFeatures) html = MyFeatures.viewMusic();
  else html = viewHome();
  if (window.MyFeatures?.beforeRender) MyFeatures.beforeRender();
  const v = $('#view'); v.style.animation = 'none'; v.offsetHeight; v.style.animation = ''; v.innerHTML = html;
  if (p[0] === 'settings') spStats();
  window.scrollTo(0, 0);
  if (window.MyFeatures?.afterRender) MyFeatures.afterRender();
}
function applyPrefs() {
  document.documentElement.dataset.theme = LS.get('theme', 'dark');
  document.body.classList.toggle('discreet', LS.get('discreet', false));
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-fav],[data-act],[data-albumfilter],[data-favartist]'); if (!t) return;
  if (t.dataset.fav) { toggleFav(t.dataset.fav); const on = favs().has(t.dataset.fav); document.querySelectorAll('[data-fav]').forEach(b => { if (b.dataset.fav === t.dataset.fav) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }); if (location.hash.startsWith('#/favorites') && !on) render(); return; }
  if (t.dataset.albumfilter) { S.albumFilter = t.dataset.albumfilter; render(); return; }
  if (t.dataset.favartist) { S.favArtist = t.dataset.favartist; render(); return; }
  const a = t.dataset.act;
  if (a === 'discreet') { LS.set('discreet', !LS.get('discreet', false)); applyPrefs(); render(); }
  if (a === 'theme') { LS.set('theme', LS.get('theme', 'dark') === 'dark' ? 'light' : 'dark'); applyPrefs(); render(); }
  if (a === 'splogin') spLogin();
  if (a === 'splogout') { localStorage.removeItem('idols.sp_tok'); render(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'songq') { S.songQ = e.target.value; const l = $('#songlist'); l.innerHTML = songListHtml(artist(l.dataset.aid), favs()); }
  if (e.target.id === 'gq') { S.searchQ = e.target.value; $('#gres').innerHTML = searchResults(S.searchQ); }
});
document.addEventListener('change', e => { if (e.target.id === 'songsort') { S.songSort = e.target.value; const l = $('#songlist'); l.innerHTML = songListHtml(artist(l.dataset.aid), favs()); } });
window.addEventListener('hashchange', render);
(async () => {
  applyPrefs();
  try { await load(); await spCallback(); } catch (e) { $('#view').innerHTML = `<div class="empty">โหลดข้อมูลไม่ได้: ${esc(e.message)}</div>`; return; }
  if (window.MyFeatures) { try { await Promise.all([MyFeatures.loadLocal(), MyFeatures.loadIg()]); } catch (e) { console.warn('local data', e); } }
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

#!/usr/bin/env python3
"""สร้าง data/icgram-media.json จาก metadata ของ ICgram (อ่านอย่างเดียว ไม่แก้รีโป icgram)
อ้างไฟล์ด้วย URL เต็ม https://darkarukater-beep.github.io/icgram/assets/... (origin เดียวกัน)
แท็กศิลปิน: จากชื่อ/แคปชันต้นฉบับ หรือดูจากรูปเอง ('visual') ถ้าไม่ชัดใส่ 'รวม'"""
import json, re, os
IC = '/workspace/icweb/gh-icgram'
BASE = 'https://darkarukater-beep.github.io/icgram/assets/'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'icgram-media.json')

def load_js(path):
    s = open(path, encoding='utf-8').read()
    return json.loads(s[s.index('=') + 1:].strip().rstrip(';'))

media = load_js(os.path.join(IC, 'media-data.js'))
data = load_js(os.path.join(IC, 'data.js'))
dims = {p['f']: p for p in data['photos']}

def rng(*spans):
    out = []
    for a, b in spans:
        out += list(range(a, b + 1))
    return set(out)

# ---- รูป: แท็กจากการดูรูป (ไม่มี metadata ชื่อศิลปิน) ----
PHOTO_JENNIE = rng((6, 53), (55, 55), (101, 101), (104, 104), (106, 107), (109, 109), (111, 111), (114, 114), (169, 172))
PHOTO_NATTY = rng((1, 5), (58, 65), (97, 97), (115, 120), (129, 132), (138, 141))
PHOTO_WONYOUNG = rng((66, 96), (121, 128), (133, 137), (142, 168))

def photo_artist(n):
    if n in PHOTO_JENNIE: return 'jennie'
    if n in PHOTO_NATTY: return 'natty'
    if n in PHOTO_WONYOUNG: return 'wonyoung'
    return 'รวม'

photos = []
for i in range(1, 173):
    f = f'p{i:03d}.jpg'; t = f't{i:03d}.jpg'
    if not os.path.exists(os.path.join(IC, 'assets/photos', f)):
        continue
    d = dims.get(f, {})
    photos.append({'id': f'ig-photo-{i:03d}', 'src': BASE + 'photos/' + f,
                   'thumb': BASE + 'photos/' + (t if os.path.exists(os.path.join(IC, 'assets/photos', t)) else f),
                   'w': d.get('w'), 'h': d.get('h'), 'artist': photo_artist(i), 'tagBy': 'visual'})

# ---- คลิป: จากชื่อไฟล์ต้นฉบับ/แคปชัน ----
REEL_TAGS = {
    'r01': ('jennie', 'caption'),   # "Fallen Angel" (ดูเฟรมแล้วเป็น JENNIE)
    'r03': ('jennie', 'filename'),  # I'm in love #JENNIEGovernorsBall
    'r21': ('jennie', 'filename'),  # missing her #jennie #fallenangel
    'r25': ('jennie', 'filename'),  # ✨🤍 #jennie #blackpink
    'r07': ('jennie', 'filename'),  # JENNIE_video_no_watermark (2)
    'r08': ('jennie', 'filename'),  # JENNIE_video_no_watermark
    'r16': ('natty', 'filename'),   # THE HOTTEST #KISSOFLIFE #NATTY
    'r17': ('jennie', 'visual'),    # Seoul City (เพลงของ JENNIE)
    'r24': ('natty', 'caption'),    # "you make me insane natty."
    'r30': ('wonyoung', 'caption'), # 장원영 (IVE) MLB
}
reels = []
for r in media['reels']:
    key = r['f'][:-4]
    text = (r.get('c') or '')
    if key in REEL_TAGS:
        artist, by = REEL_TAGS[key]
    elif re.search(r'jennie|제니', text, re.I):
        artist, by = 'jennie', 'caption'
    elif re.search(r'natty|나띠|kiss of life', text, re.I):
        artist, by = 'natty', 'caption'
    elif re.search(r'wonyoung|원영', text, re.I):
        artist, by = 'wonyoung', 'caption'
    else:
        artist, by = 'รวม', 'none'
    v = f"?v={r['v']}" if r.get('v') else ''
    reels.append({'id': 'ig-reel-' + key, 'src': BASE + 'reels/' + r['f'] + v, 'poster': BASE + 'reels/' + r['p'] + v,
                  'caption': text, 'duration': r.get('d'), 'landscape': bool(r.get('l')), 'artist': artist, 'tagBy': by})

# ---- เพลง: จากชื่อเพลง + แท็กในไฟล์ (JENNIE - Topic) ----
MUSIC_TAGS = {'m02': 'wonyoung', 'm08': 'natty'}
music = []
for m in media['music']:
    key = m['f'][:-4]
    t = m.get('t') or ''
    if key in MUSIC_TAGS:
        artist, by = MUSIC_TAGS[key], 'title'
    elif re.search(r'jennie', t, re.I):
        artist, by = 'jennie', 'title'
    elif key in ('m03', 'm11', 'm12'):
        artist, by = 'jennie', 'filetag'  # ffprobe: artist=JENNIE - Topic
    else:
        artist, by = 'รวม', 'none'
    music.append({'id': 'ig-music-' + key, 'src': BASE + 'music/' + m['f'], 'cover': BASE + 'covers/' + m['c'] if m.get('c') else None,
                  'title': t, 'duration': m.get('d'), 'artist': artist, 'tagBy': by})

out = {'source': 'ICgram (https://darkarukater-beep.github.io/icgram/) — อ้างอิงไฟล์ด้วย URL ไม่ได้คัดลอกมา',
       'base': BASE, 'photos': photos, 'reels': reels, 'music': music}
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
for k, lst in (('photos', photos), ('reels', reels), ('music', music)):
    print(k, len(lst), dict(Counter(x['artist'] for x in lst)))

#!/usr/bin/env python3
"""สร้าง data/artists.json จาก iTunes Lookup API (ข้อมูลจริง) + Spotify oEmbed (ลิงก์ที่ตรวจแล้ว)
ใช้: python3 tools/build_data.py  (ปกติไม่ต้องรัน ถ้าแก้ JSON เองได้)"""
import json, re, time, urllib.request, urllib.parse, datetime
API = "https://itunes.apple.com/lookup?id=%s&entity=%s&country=us&limit=200"
def get(u):
    for i in range(3):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent":"my-idols"}), timeout=30))
        except Exception as e:
            time.sleep(2)
    raise SystemExit("fail " + u)
BAD = re.compile(r"remix|instrumental|sped up|only audio|karaoke|tribute", re.I)
def norm(t): return re.sub(r"[^a-z0-9ก-๙가-힣ぁ-んァ-ヶ一-龥]+", "", t.lower())
def clean_title(t): return re.sub(r"\s*-\s*(Single|EP)$", "", t)
def albums_of(artist_id, name_pred):
    rs = get(API % (artist_id, "album"))["results"][1:]
    out = {}
    for r in rs:
        if r.get("collectionType") != "Album": continue
        title = r["collectionName"]
        if BAD.search(title) or not name_pred(r["artistName"]): continue
        k = norm(title)
        if k in out and out[k]["trackCount"] >= r["trackCount"]: continue
        out[k] = r
    return list(out.values())
def tracks_of(cid):
    rs = get(API % (cid, "song"))["results"][1:]
    ts = [r for r in rs if r.get("wrapperType") == "track"]
    ts.sort(key=lambda r: (r.get("discNumber", 1), r.get("trackNumber", 0)))
    return [{"no": i + 1, "title": r["trackName"], "spotify": None} for i, r in enumerate(ts)]
def conv(r, label=None, note=None):
    time.sleep(0.4)
    a = {"id": str(r["collectionId"]), "title": r["collectionName"], "type": "EP" if "- EP" in r["collectionName"] else ("Single" if "- Single" in r["collectionName"] else "Album"),
         "cover": re.sub(r"/\d+x\d+bb\.", "/600x600bb.", r["artworkUrl100"]), "release": r["releaseDate"][:10],
         "spotify": None, "appleMusic": r["collectionViewUrl"].split("?")[0], "tracks": tracks_of(r["collectionId"])}
    if label: a["label"] = label
    if note: a["note"] = note
    return a
SP = {  # ลิงก์ Spotify ที่ตรวจด้วย oEmbed แล้วเท่านั้น
 "1795979743": "https://open.spotify.com/album/1vWMw6pu3err6qqZzI3RhH",   # Ruby (15 tracks)
 "1882164463": "https://open.spotify.com/album/4LOrSSPct7B6yCzW1IltRd",   # Ruby (The Complete Collection)
}
def spot_verified(url):
    d = get("https://open.spotify.com/oembed?url=" + urllib.parse.quote(url, safe=""))
    return d
jennie_all = albums_of(913944, lambda n: True)
jennie = []
for r in jennie_all:
    n = r["artistName"]
    if n.startswith("JENNIE"): jennie.append(conv(r))
    else: jennie.append(conv(r, label="ร่วมงาน", note=n))
ive = [conv(r, label="IVE") for r in albums_of(1594159996, lambda n: n.startswith("IVE"))]
won = [conv(r, label="ร่วมศิลปิน", note=r["artistName"]) for r in albums_of(1550754662, lambda n: "Jang Wonyoung" in n)]
for a in jennie + ive + won:
    if a["id"] in SP:
        spot_verified(SP[a["id"]]); a["spotify"] = SP[a["id"]]
for L in (jennie, ive, won): L.sort(key=lambda a: a["release"], reverse=True)
# ตรวจ ZEN อยู่ใน Ruby จริง
ruby = next(a for a in jennie if a["id"] == "1795979743")
zen = next(t for t in ruby["tracks"] if t["title"] == "ZEN")
art_j = spot_verified("https://open.spotify.com/artist/250b0Wlc5Vk0CoUsaCY84M")
art_i = spot_verified("https://open.spotify.com/artist/6RHTUrRF63xao58xh9FXYJ")
data = {
 "meta": {"generated": datetime.date.today().isoformat(), "source": "iTunes Search/Lookup API (country=us) + Spotify oEmbed",
          "note": "ข้อมูลที่ยืนยันไม่ได้ให้ใส่ TODO หรือ null ห้ามเดา"},
 "importantDates": [],
 "groups": [{"id": "ive", "name": "IVE", "label": "IVE", "albums": ive}],
 "artists": [
  {"id": "jennie", "name": "JENNIE", "group": "BLACKPINK / ODDATELIER (solo)", "theme": "#e11d48",
   "image": art_j["thumbnail_url"], "spotifyArtist": "https://open.spotify.com/artist/250b0Wlc5Vk0CoUsaCY84M",
   "spotifyMatch": ["JENNIE"], "groups": [],
   "favoriteSong": {"title": "ZEN", "albumId": "1795979743", "trackNo": zen["no"]}, "albums": jennie},
  {"id": "wonyoung", "name": "Jang Wonyoung", "group": "IVE", "theme": "#ec4899",
   "image": None, "spotifyArtist": None, "spotifyMatch": ["IVE", "Jang Wonyoung", "장원영"], "groups": ["ive"],
   "favoriteSong": None, "albums": won},
  {"id": "todo-artist", "name": "TODO: ศิลปินคนที่ 3", "group": "TODO", "theme": "#64748b", "todo": True,
   "todoNote": "Mill พิมพ์ว่า \"นัทนี้\" ยังไม่ยืนยันว่าเป็นใคร ห้ามเดา — แก้ name/group/theme แล้วเพิ่ม albums ใน data/artists.json (ดู README)",
   "image": None, "spotifyArtist": None, "spotifyMatch": [], "groups": [], "favoriteSong": None, "albums": []}
 ]}
json.dump(data, open("data/artists.json", "w"), ensure_ascii=False, indent=1)
print("jennie", len(jennie), sum(len(a["tracks"]) for a in jennie)); print("ive", len(ive), sum(len(a["tracks"]) for a in ive)); print("won", len(won))

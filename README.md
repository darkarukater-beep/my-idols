# My Idols 🎧

แอพเว็บรวมศิลปินที่ชอบ **ใช้ส่วนตัวเท่านั้น ไม่ได้เผยแพร่หรือขาย** (static HTML/CSS/JS ไม่มี backend) เป็น PWA เพิ่มลงหน้าจอโฮม iPhone/iPad ได้

เว็บ: https://darkarukater-beep.github.io/my-idols/

## เพิ่มลงหน้าจอโฮม (iPhone/iPad)
เปิดใน Safari → กดปุ่มแชร์ → "เพิ่มไปยังหน้าจอโฮม"

## ข้อมูลมาจากไหน
ทุกอย่างอยู่ใน `data/artists.json` ข้อมูลอัลบั้ม/เพลง/วันที่/ปกมาจาก **iTunes Search/Lookup API** (ของจริง) และลิงก์ Spotify ที่ตรวจด้วย **Spotify oEmbed** แล้ว
- รูปปกและรูปโปรไฟล์ **โหลดจากต้นทางโดยตรง (hotlink)** ไม่ได้เก็บไฟล์รูปในรีโป
- สิ่งที่ยืนยันไม่ได้ให้เป็น `null` หรือ `"TODO"` ห้ามเดา
- ถ้าอยากดึงข้อมูลใหม่จาก iTunes: `python3 tools/build_data.py` (⚠ จะเขียนทับ artists.json ทั้งไฟล์ รวมที่คุณแก้เอง)

## เพิ่ม/แก้ศิลปิน
เปิด `data/artists.json` ใน `artists` เพิ่มออบเจ็กต์:
```json
{
  "id": "natty",                      // ตัวอักษรเล็ก ไม่มีเว้นวรรค ไม่ซ้ำ
  "name": "ชื่อศิลปิน",
  "group": "วง / ค่าย",
  "theme": "#e11d48",                 // สีประจำตัว (เปลี่ยนสีทั้งแอพเมื่อเปิดหน้าศิลปิน)
  "image": "https://...jpg",          // รูปโปรไฟล์ (หรือ assets/natty/profile.jpg) หรือ null
  "spotifyArtist": null,              // https://open.spotify.com/artist/xxxx (ถ้ามี จะมีเครื่องเล่นในหน้าอัลบั้มทั้งหมด)
  "spotifyMatch": ["ชื่อใน Spotify"], // ใช้นับสถิติการฟัง
  "groups": [],                       // ใส่ ["ive"] ถ้าอยากให้แสดงอัลบั้มของวงจาก groups ด้วย
  "favoriteSong": {"title": "...", "albumId": "..."},   // หรือ null
  "albums": []
}
```
ช่อง **ศิลปินคนที่ 3** ตอนนี้เป็นการ์ด `todo-artist` (มี `"todo": true`) — แก้ `id`, `name`, `group`, `theme` แล้วลบ `"todo": true` และ `todoNote` ออก

## เพิ่มอัลบั้ม
ใน `albums` ของศิลปิน:
```json
{
  "id": "unique-id",
  "title": "ชื่ออัลบั้ม",
  "type": "Album",                    // Album / EP / Single
  "cover": "https://...jpg",          // หรือ assets/<artist-id>/cover.jpg
  "release": "2025-03-07",            // YYYY-MM-DD
  "spotify": "https://open.spotify.com/album/xxxx",   // ถ้าไม่มีใส่ null (จะใช้ปุ่มค้นหาแทน)
  "appleMusic": null,
  "tracks": [{"no": 1, "title": "ชื่อเพลง", "spotify": null}]
}
```
อัลบั้มของวง (เช่น IVE) เก็บใน `groups[].albums` ที่เดียว แล้วศิลปินที่อยู่วงนั้นใส่ `"groups": ["ive"]`

## ใช้รูปของตัวเอง
วางไฟล์ใน `assets/<artist-id>/` (สร้างโฟลเดอร์เอง) แล้วอ้างใน JSON เช่น `"cover": "assets/jennie/ruby.jpg"` (รูปที่มีลิขสิทธิ์: ใช้ส่วนตัวเท่านั้น อย่าเผยแพร่)

## วันสำคัญ / countdown
เพิ่มใน `importantDates` (หน้าแรกจะแสดงวันที่ใกล้ที่สุดที่ยังมาไม่ถึง):
```json
{"title": "วันเกิด JENNIE", "date": "2027-01-16", "artistId": "jennie"}
```
ตอนนี้ว่างไว้ เพราะยังไม่มีวันที่ที่ยืนยันจากแหล่งจริง

## โหมดดิสครีต
ปุ่มรูปตา (มุมขวาบน หรือในหน้า ตั้งค่า) ซ่อนรูปและปกทั้งหมดเป็นบล็อกสี และซ่อนเครื่องเล่น Spotify (เพราะแสดงปก) จำค่าไว้ในเครื่อง

## ตั้งค่า Spotify (ไม่บังคับ — สำหรับสถิติการฟัง)
เครื่องเล่น/ลิงก์ในหน้าอัลบั้มใช้ได้เลยโดยไม่ต้องตั้งค่า ส่วนปุ่ม "เชื่อม Spotify" (ตั้งค่า → Spotify) ต้องทำดังนี้
1. เข้า https://developer.spotify.com/dashboard → Create app
2. ช่อง **Redirect URI** ใส่ `https://darkarukater-beep.github.io/my-idols/` (ต้องตรงทุกตัวอักษร รวม `/` ท้าย) และเลือก Web API
3. คัดลอก **Client ID** (ไม่ต้องใช้ Client Secret) ใส่ใน `config.js`:
   ```js
   window.IDOLS_CONFIG = { spotifyClientId: "xxxx", redirectUri: "https://darkarukater-beep.github.io/my-idols/" };
   ```
4. ในแอป Spotify (โหมด Development) ต้องเพิ่มอีเมลบัญชีที่จะล็อกอินใน **User Management** ของแอปด้วย
5. commit + push แล้วกดเชื่อมในหน้า ตั้งค่า (ใช้ Authorization Code + PKCE, scope `user-top-read user-read-recently-played`, token เก็บในเครื่องเท่านั้น)

## ดีพลอย (GitHub Pages)
```bash
git add -A && git commit -m "update" && git push
```
Pages ตั้งไว้ที่ branch `main` โฟลเดอร์ root ถ้าแก้ไฟล์ CSS/JS แล้วไม่เปลี่ยนบนมือถือ ให้เปลี่ยนเลข `?v=` ใน index.html และ `sw.js` (และ `V` ใน sw.js) เพื่อล้างแคช

## หน้าจอ
- มือถือ (<768px): แท็บล่าง · iPad (768–1199px): 2 คอลัมน์ · คอม (≥1200px): เมนูซ้าย

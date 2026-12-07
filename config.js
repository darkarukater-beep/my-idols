// ตั้งค่า Spotify (ไม่บังคับ) — ดูวิธีใน README.md
// ถ้าเว้นว่างไว้ ปุ่ม "เชื่อม Spotify" จะแสดงข้อความแนะนำแทน ไม่ใส่ client secret ที่นี่เด็ดขาด
window.IDOLS_CONFIG = {
  spotifyClientId: "",   // Client ID จาก Spotify Developer Dashboard
  redirectUri: ""        // เช่น https://darkarukater-beep.github.io/my-idols/  (ต้องตรงกับที่ตั้งใน Dashboard)
};

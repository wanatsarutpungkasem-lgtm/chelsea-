# ohm-fanchelsea

โค้ดจาก Vercel production วันที่ 12 ธันวาคม 2026 (CDx8AA6wptUDRVuBXg1ZYCdDBgcb) รวม Match Centre โลโก้พรีเมียร์ลีก หน้าแยก และ Bot Chelsea ฉบับล่าสุด

- ใช้ Node.js 22 ขึ้นไป
- เปิดตัวอย่างในเครื่อง: `node scripts/preview.mjs --test-data` แล้วเปิด http://127.0.0.1:4173 (ข้อมูลจำลอง)
- ทดสอบ: `npm test`
- สร้าง CSS ใหม่: `npm ci && npm run build`

หน้าเว็บอยู่ใน `dist/` และ API อยู่ใน `api/` โค้ดชุดนี้ใช้ build ที่ไม่ต้องดึง GitHub มาทับไฟล์ ไม่รวมคีย์ลับ .env หรือข้อมูลจริงของผู้ใช้

ข้อจำกัดที่ทราบ: Bot Chelsea อาจเลือกนัดถัดไประหว่างมีการแข่งขันสด ยังไม่ได้แก้ในสำเนานี้

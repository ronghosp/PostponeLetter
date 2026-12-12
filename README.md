# จดหมายเลื่อนนัด รพ.ร้องกวาง v1.9.1

## ติดตั้ง
### 1. ระบบล็อกอิน (Google Apps Script)
1. script.google.com > New project > วางโค้ดจาก `gas/Code.gs`
2. Project Settings > Script properties > เพิ่ม `ALLOWED_EMAILS` = Gmail ผู้รับผิดชอบ (คั่นหลายคนด้วย ,) — กลุ่มนี้เป็น admin; ถ้าต้องการแยก ให้เพิ่ม `ADMIN_EMAILS`
3. เลือกฟังก์ชัน `authorize` > Run > กดอนุญาต
4. Deploy > New deployment > Web app > Execute as **Me** / Who has access **Anyone**
5. คัดลอก URL ที่ลงท้าย `/exec`

### 2. เว็บ (GitHub Pages)
1. สร้าง repository ใหม่ แล้วอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ (รวมโฟลเดอร์ vendor, fonts, gas)
2. แก้ `config.js` ใส่ URL `/exec`
3. Settings > Pages > Deploy from a branch > main / (root)

## ความปลอดภัย
- ไฟล์ผู้ป่วยอ่านในเบราว์เซอร์เท่านั้น ไม่ส่งออก ไม่บันทึกลงเครื่อง
- นโยบาย CSP จำกัดให้หน้าเว็บเชื่อมต่อได้เฉพาะ Google Apps Script
- ออกจากระบบ หรือไม่ใช้งาน 30 นาที จะล้างข้อมูลผู้ป่วย; ล็อกอินอยู่ได้สูงสุด 6 ชั่วโมง
- หน้าล็อกอินเป็นการกั้นฝั่งเบราว์เซอร์: ตัวโปรแกรมบน GitHub Pages เป็นสาธารณะ (ไม่มีข้อมูลผู้ป่วยอยู่ในนั้น)
- **ห้ามอัปโหลดไฟล์รายชื่อผู้ป่วย (Excel/PDF) ขึ้น repository**
- ไม่ใส่อีเมลหรือรหัสใด ๆ ในไฟล์บน GitHub

## การใช้ประจำ
1. ล็อกอิน > นำเข้า Excel 5 คอลัมน์: HN, ชื่อผู้ป่วย, ที่อยู่ผู้ป่วย, คลินิก, วันที่นัด
2. ตั้งวันนัดใหม่ > ตรวจรายชื่อ > พิมพ์
3. admin จัดฟอร์มแล้วกด "ใช้ฟอร์มนี้กับทุกคน"
4. admin เพิ่ม/ลบ staff ที่เมนู "ผู้ใช้งาน"

## อัปเดต Apps Script (คง URL เดิม)
วางโค้ด `gas/Code.gs` ทับของเดิม > Save > Deploy > Manage deployments > ✏️ > Version **New version** > Deploy

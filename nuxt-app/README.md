# Assessment Hub

ตัวอย่างระบบจัดการแบบประเมินแบบแยกส่วน **frontend / backend / database**
พัฒนาด้วย Nuxt 4, Express และ MySQL มีบัญชีผู้ดูแลระบบ ครูผู้รับการประเมิน
และกรรมการผู้ประเมิน พร้อม Login ด้วย JWT, CRUD, การมอบหมายและบันทึกคะแนน

## โครงสร้าง

```text
frontend/        Nuxt 4 — หน้าจอและการเรียก API
backend/         Express — REST API, validation, JWT และ file upload
database/        SQL schema และข้อมูลตัวอย่าง
docker-compose.yml  Frontend, Backend/API, MySQL และ phpMyAdmin
```

## เริ่มใช้งานผ่าน Docker

ต้องติดตั้งและเปิด Docker Desktop จากนั้นเปิด PowerShell ที่โฟลเดอร์โปรเจกต์ แล้วรัน:

```powershell
docker compose up -d --build
docker compose ps
```

รอให้ `backend` และ `frontend` แสดงสถานะ `healthy` ก่อนใช้งาน:

| Service | URL | ใช้ทำอะไร |
|---|---|---|
| Frontend | `http://localhost:3000` | เข้าใช้งานเว็บไซต์ |
| Backend/API | `http://localhost:4000` | เรียก API; ตรวจระบบที่ `/health` |
| MySQL | `localhost:3306` | ฐานข้อมูล |
| phpMyAdmin | `http://localhost:5050` | จัดการ MySQL ผ่านเว็บ |

บัญชีเข้าเว็บไซต์:

| บทบาท | Username | Password |
|---|---|---|
| ผู้ดูแลระบบ | `admin` | `AdminPass123!` |
| ครูผู้รับการประเมิน | `teacher` | `TeacherPass123!` |
| กรรมการผู้ประเมิน | `committee` | `CommitteePass123!` |

ใน phpMyAdmin เลือก server `database` แล้วล็อกอินด้วย:

| Field | Value |
|---|---|
| Username | `assessment` |
| Password | `assessment_dev` |

Backend เชื่อมต่อฐานข้อมูลด้วย hostname `database`; ห้ามใช้ `localhost` ระหว่าง container
ตารางเริ่มต้นมาจาก `database/init.sql`; Backend จะสร้างบัญชีและข้อมูลประเมินตัวอย่างให้อัตโนมัติ
ค่าเริ่มต้นทั้งหมดเป็นค่าทดลองสำหรับเครื่อง local เท่านั้น ห้ามนำไปใช้เปิดบริการจริง
ข้อมูลฐานข้อมูลและไฟล์อัปโหลดจะคงอยู่ใน Docker volumes

หยุด services โดยไม่ลบข้อมูล:

```powershell
docker compose down
```

### พัฒนาโดยรัน Frontend/Backend บนเครื่อง (ทางเลือก)

เปิดเฉพาะฐานข้อมูลก่อน:

```powershell
docker compose up -d database
Copy-Item backend\.env.example backend\.env
```

เปิดเทอร์มินัลหนึ่งเพื่อรัน Backend และอีกเทอร์มินัลเพื่อรัน Frontend:

```powershell
Set-Location backend
npm install
npm run dev
```

```powershell
Set-Location frontend
npm install
npm run dev
```

เปลี่ยน `JWT_SECRET` และรหัสผ่านบัญชีใน `backend\.env` ก่อนใช้งานนอกเครื่องพัฒนา
รหัสผ่านจะถูกแฮชด้วย scrypt ก่อนบันทึกลงฐานข้อมูล

### ตั้งค่า JWT secret แบบสุ่ม (PowerShell)

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

นำค่าที่ได้ไปใส่ใน `JWT_SECRET` ของ `backend/.env` ห้ามนำไฟล์ `.env` หรือ secret ขึ้น Git

## API

ทุก API ตอบ JSON รูปแบบ `{ "status": "success|error", "message": "...", "data": ... }`
ยกเว้น endpoint ดาวน์โหลดไฟล์ที่ส่งเนื้อหาไฟล์กลับโดยตรง

| Method | Endpoint | สิทธิ์ | Parameters / Body |
|---|---|---|---|
| `GET` | `/health` | สาธารณะ | ตรวจการเชื่อมต่อฐานข้อมูล |
| `POST` | `/auth/login` | สาธารณะ | JSON body: `username`, `password`; ตั้ง JWT ใน HttpOnly cookie |
| `GET` | `/auth/me` | สาธารณะ | ตรวจ cookie และคืนผู้ใช้ หรือ `data: null` หากยังไม่ Login |
| `POST` | `/auth/logout` | สาธารณะ | ล้าง cookie |
| `GET` | `/users/assignees` | Admin | คืนรายชื่อครูและกรรมการสำหรับมอบหมาย |
| `GET` | `/assessments?search=&status=` | Login | Query: `search`, `status`; ครู/กรรมการเห็นเฉพาะงานที่ได้รับมอบหมาย |
| `GET` | `/assessments/:id` | Login | Path: `id`; ต้องเป็นงานที่ได้รับมอบหมายหรือเป็น Admin |
| `POST` | `/assessments` | Admin | JSON body: `title`, `department`, `teacherId`, `committeeId`, `periodStart`, `periodEnd`, `status`, `score` |
| `PUT` | `/assessments/:id` | Admin | Path: `id`; JSON body เหมือน POST |
| `DELETE` | `/assessments/:id` | Admin | Path: `id` |
| `POST` | `/workflow/:assessmentId/topics` | Admin | Path: `assessmentId`; JSON body: `name`, optional `description`, `sortOrder` |
| `POST` | `/workflow/topics/:topicId/indicators` | Admin | Path: `topicId`; JSON body: `name`, `weight`, `evaluationType`, optional `description`, `evidenceRequirement`, `sortOrder` |
| `PUT` | `/workflow/:assessmentId/committees` | Admin | Path: `assessmentId`; body `committeeAssignments` (กรรมการและ role chair/member) |
| `PUT` | `/workflow/:assessmentId/self` | Teacher | Path: `assessmentId`; body `items` (คะแนนตนเอง, รายละเอียด, URL หลักฐาน) |
| `PUT` | `/workflow/:assessmentId/committee` | กรรมการที่ได้รับมอบหมาย | Path: `assessmentId`; body `scores`, `overallComment`, `status` (draft/submitted) |
| `POST` | `/workflow/:assessmentId/signature` | กรรมการที่ได้รับมอบหมาย | multipart: `file` (PNG/JPG ไม่เกิน 2 MB) |
| `GET` | `/workflow/:assessmentId` | Login และได้รับมอบหมาย | Path: `assessmentId`; workspace ตามบทบาท |
| `GET` | `/workflow/:assessmentId/report` | Login และได้รับมอบหมาย | Path: `assessmentId`; รายงานผลรายบุคคล |
| `POST` | `/uploads` | Login และได้รับมอบหมาย | multipart fields: `assessmentId`, `file` (PDF/PNG/JPG/DOCX ไม่เกิน 10 MB) |
| `GET` | `/uploads/:id` | Login และได้รับมอบหมาย | Path: `id`; ดาวน์โหลดไฟล์ |

ตัวอย่างข้อมูลแบบประเมิน:

```json
{
  "title": "ประเมินมาตรฐานประจำปี",
  "department": "ฝ่ายพัฒนาระบบ",
  "teacherId": 2,
  "committeeId": 3,
  "status": "กำลังประเมิน",
  "score": 85
}
```

ผู้ดูแลระบบเป็นผู้สร้างแบบประเมิน, หัวข้อ, ตัวชี้วัด และกำหนดกรรมการ/ประธาน ส่วนกรรมการบันทึกร่างและยืนยันผลได้เฉพาะงานที่ได้รับมอบหมาย และครูบันทึกการประเมินตนเองพร้อมส่งเอกสารประกอบได้ คะแนนคณะกรรมการใช้ค่าเฉลี่ยแบบถ่วงน้ำหนัก; มี/ไม่มี คิดเป็น 100%/0% และคะแนน 1–4 คิดเป็น score/4

API ใช้ cookie `assessment_token` ที่เป็น JWT ลงนาม HS256 และ HttpOnly พร้อม parameterized SQL, จำกัด Login, ตรวจสิทธิ์ตาม role/assignment และตรวจชนิดไฟล์ก่อนบันทึก ดูรายละเอียดเพิ่มเติมได้ที่ [`frontend/public/api-docs.html`](./frontend/public/api-docs.html)

## ทดสอบ

```powershell
Set-Location backend
npm test
```

ทดสอบ API ด้วยหน้าเว็บ หรือเรียก `/health`, Login, GET/POST/PUT แบบประเมิน
แล้วตรวจ Console และ Network ใน DevTools ได้ การทดสอบครอบคลุมการแฮชรหัสผ่านด้วย scrypt,
บทบาทและสิทธิ์การเข้าถึง, ข้อมูลไม่ครบ, คะแนนเกินช่วง, คะแนนที่ต้องมีเมื่อส่งงานเสร็จ และ path id ไม่ถูกต้อง

ข้อมูลฐานข้อมูลอยู่ใน Docker named volume `mysql_data`; ไฟล์อัปโหลดอยู่ใน
`backend/data/uploads` และไม่ถูกเปิดเป็น static public URL ต้องใช้ API ที่ยืนยันตัวตนแล้วเพื่อดาวน์โหลด

> รหัสผ่านตัวอย่างและรหัสผ่านฐานข้อมูลมีไว้สำหรับ local development เท่านั้น
> เปลี่ยนบัญชีเริ่มต้น, JWT secret/รหัสผ่าน และเปิด HTTPS ก่อนนำระบบขึ้นใช้งานจริง

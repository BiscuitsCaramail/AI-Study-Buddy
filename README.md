# 📚 AI Study Buddy

เว็บแอปที่ช่วยให้นักศึกษาอ่านหนังสือจากไฟล์เลคเชอร์ของตัวเอง แค่อัปโหลด PDF ของแต่ละวิชาเข้าไป AI จะสรุปเนื้อหา สร้างแฟลชการ์ด ออกข้อสอบ และตอบคำถามจากเนื้อหาในไฟล์ โดยทุกคำตอบบอกที่มาว่าอยู่ไฟล์ไหน หน้าไหน

> แผนงานและรายละเอียดการออกแบบทั้งหมดอยู่ที่ [project.MD](project.MD)

## โปรเจคนี้แก้ปัญหาอะไร

ก่อนสอบ นักศึกษามักมีสไลด์และชีทหลายสิบไฟล์ต่อวิชา หาเนื้อหาที่ต้องการได้ยาก และต้องทำสรุปหรือแฟลชการ์ดเองซึ่งใช้เวลานาน ถ้าถามแชทบอท AI ทั่วไปก็ได้คำตอบที่ไม่ตรงกับที่อาจารย์สอน และตรวจไม่ได้ว่าข้อมูลถูกไหม

AI Study Buddy ให้ AI ตอบจากไฟล์ของผู้ใช้เท่านั้น ถ้าในไฟล์ไม่มีข้อมูล ระบบจะตอบว่า "ไม่พบข้อมูลนี้ในเอกสาร" แทนการเดา และทุกคำตอบมีเลขอ้างอิงที่กดดูเนื้อหาต้นฉบับได้

## ใช้งานยังไง

1. สมัครสมาชิกแล้วสร้าง "วิชา" เช่น Computer Networks
2. อัปโหลด PDF เลคเชอร์ของวิชานั้น ระบบจะอ่านไฟล์และเตรียมข้อมูลไว้ค้นหา
3. เลือกสิ่งที่ต้องการ:
   - **ถามคำถาม** เช่น "TCP ต่างจาก UDP ยังไง" แล้วได้คำตอบพร้อมอ้างอิง [1], [2] ที่บอกไฟล์และเลขหน้า
   - **สรุปเนื้อหา** ทั้งไฟล์หรือรายหัวข้อ
   - **แฟลชการ์ด** สร้างให้อัตโนมัติจากเนื้อหา
   - **ข้อสอบปรนัย** พร้อมเฉลย คำอธิบาย และคะแนน

## ทำงานยังไง (RAG)

แอปใช้เทคนิค RAG (Retrieval-Augmented Generation) คือค้นเนื้อหาที่เกี่ยวข้องก่อน แล้วค่อยส่งให้ AI ตอบ

1. **นำเข้าไฟล์:** ดึงข้อความจาก PDF ทีละหน้า ตัดเป็นท่อนย่อย (chunk) แล้วแปลงเป็นเวกเตอร์ (embedding) เก็บใน Postgres + pgvector พร้อมเลขหน้า
2. **ค้นหา:** เมื่อผู้ใช้ถาม ระบบแปลงคำถามเป็นเวกเตอร์ แล้วหา chunk ที่ใกล้เคียงที่สุดเฉพาะในวิชานั้น
3. **ตอบ:** ส่ง chunk ที่ได้พร้อมเลขกำกับให้ LLM ตอบแบบ streaming แล้วแปลงเลขกำกับกลับเป็นลิงก์ไปยังไฟล์และหน้าต้นฉบับ

รายละเอียดแต่ละขั้นอยู่ใน [project.MD](project.MD#2-สถาปัตยกรรมและการทำงานของ-rag)

## สถานะปัจจุบัน

โปรเจคแบ่งทำเป็น 6 สัปดาห์ ตอนนี้อยู่ **สัปดาห์ 1**

| ส่วน | สถานะ |
|---|---|
| สมัคร / ล็อกอิน | ✅ เสร็จ |
| สร้าง แก้ ลบวิชา | ✅ เสร็จ |
| อัปโหลด เปิดดู ลบ PDF | ✅ เสร็จ |
| อ่านไฟล์และสร้าง embedding (ingestion) | ⏳ สัปดาห์ 2 |
| แชทถามจากเนื้อหา | ⏳ สัปดาห์ 3 |
| สรุป + แฟลชการ์ด | ⏳ สัปดาห์ 4 |
| ข้อสอบ + Dashboard | ⏳ สัปดาห์ 5 |

> ตอนนี้ไฟล์ที่อัปโหลดจะค้างสถานะ "กำลังประมวลผล" จนกว่าจะทำ ingestion ในสัปดาห์ 2

## Tech Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) · Supabase (Auth, Postgres + pgvector, Storage) · Drizzle ORM · Zod · Vitest

ส่วนที่จะเพิ่มในสัปดาห์ถัดไป: Claude ผ่าน Vercel AI SDK (LLM), Voyage multilingual หรือ bge-m3 (embedding ที่รองรับภาษาไทย), Inngest (background job)

## รันในเครื่อง

### 1. สร้างโปรเจค Supabase

1. สร้างโปรเจคที่ [supabase.com](https://supabase.com) (ใช้ free tier ได้)
2. **Authentication → Sign In / Providers → Email:** ช่วงพัฒนาแนะนำให้ปิด "Confirm email" จะได้ล็อกอินได้ทันทีหลังสมัคร
3. **Authentication → URL Configuration:** ตั้ง Site URL เป็น `http://localhost:3000` และเพิ่ม `http://localhost:3000/auth/confirm` ใน Redirect URLs

### 2. ตั้งค่า environment

```bash
cp .env.example .env.local
```

กรอกค่าใน `.env.local` (ดูคำอธิบายแต่ละตัวในไฟล์):

| ตัวแปร | หาได้จาก |
|---|---|
| `DATABASE_URL` | Connect → Transaction pooler (พอร์ต 6543) |
| `DATABASE_URL_MIGRATE` | Connect → Direct connection หรือ Session pooler (พอร์ต 5432) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API (ห้ามเปิดเผย) |

### 3. สร้างตารางและรันแอป

```bash
npm install
npm run db:migrate   # เปิด pgvector, สร้างตาราง, trigger สร้าง profile, bucket "documents"
npm run dev
```

เปิด <http://localhost:3000>

## คำสั่งที่ใช้บ่อย

| คำสั่ง | หน้าที่ |
|---|---|
| `npm run dev` | รัน dev server |
| `npm test` | รันเทส (Vitest) |
| `npm run typecheck` | สร้าง route types แล้วตรวจ TypeScript |
| `npm run lint` | ESLint |
| `npm run db:generate` | สร้าง migration จาก `src/db/schema.ts` |
| `npm run db:migrate` | รัน migration |
| `npm run db:studio` | เปิด Drizzle Studio ดูข้อมูล |

## การออกแบบที่สำคัญ

- **อัปโหลดตรงไป Storage:** browser ขอ signed upload URL จาก `/api/documents/upload-url` แล้วอัปโหลดตรงไป Supabase Storage จากนั้นแจ้ง `/api/documents/:id/complete` ไฟล์ไม่ผ่าน server จึงไม่ติดขนาด request ของ Vercel (~4.5MB)
- **ตรวจสิทธิ์ในโค้ด:** แอปต่อฐานข้อมูลผ่าน Drizzle ซึ่งข้าม RLS ทุก route จึงตรวจความเป็นเจ้าของผ่าน `assertCourseOwner` / `assertDocumentOwner` ใน [src/lib/auth.ts](src/lib/auth.ts) และตอบ 404 ถ้าไม่ใช่เจ้าของ
- **RLS เปิดทุกตารางโดยไม่มี policy:** กันไม่ให้ใครใช้ anon key อ่านข้อมูลผ่าน Supabase Data API
- **Rate limit:** นับจากตาราง `usage_event` ย้อนหลัง 24 ชั่วโมง ([src/lib/rate-limit.ts](src/lib/rate-limit.ts)) เพราะตัวนับในหน่วยความจำใช้กับ serverless ไม่ได้

## โครงสร้าง

```
src/
├── app/
│   ├── (auth)/login/          หน้าล็อกอิน/สมัคร + server actions
│   ├── (dashboard)/courses/   รายการวิชา และหน้าวิชา (อัปโหลด/รายการไฟล์)
│   ├── api/                   courses, documents
│   └── auth/confirm/          ปลายทางลิงก์ยืนยันอีเมล
├── components/                course/, document/, ui/ (shadcn)
├── db/                        schema.ts, index.ts
├── lib/                       auth, env, http, rate-limit, supabase/
└── proxy.ts                   รีเฟรช session + กันหน้าที่ต้องล็อกอิน
drizzle/                       migrations
tests/                         unit tests
```

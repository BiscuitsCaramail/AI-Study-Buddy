# 📚 AI Study Buddy

เว็บแอปช่วยติวหนังสือจากไฟล์เลคเชอร์ อัปโหลด PDF หรือสไลด์ แล้ว AI จะสรุปเนื้อหา สร้างแฟลชการ์ด ออกข้อสอบ และตอบคำถามโดยอ้างอิงจากเนื้อหาในไฟล์ พร้อมบอกชื่อไฟล์และเลขหน้าที่มาของคำตอบ

> โปรเจค Full Stack + AI (RAG) สำหรับใส่ Portfolio

---

## สารบัญ

1. [ขอบเขตฟีเจอร์](#1-ขอบเขตฟีเจอร์)
2. [สถาปัตยกรรมและการทำงานของ RAG](#2-สถาปัตยกรรมและการทำงานของ-rag)
3. [Tech Stack](#3-tech-stack)
4. [โครงสร้างฐานข้อมูล](#4-โครงสร้างฐานข้อมูล)
5. [API Routes](#5-api-routes)
6. [โครงสร้างโฟลเดอร์](#6-โครงสร้างโฟลเดอร์)
7. [Environment Variables](#7-environment-variables)
8. [แผนทำ 6 สัปดาห์](#8-แผนทำ-6-สัปดาห์)
9. [จุดที่มักติดและวิธีแก้](#9-จุดที่มักติดและวิธีแก้)
10. [ตัวอย่าง Prompt](#10-ตัวอย่าง-prompt)
11. [Checklist ก่อนส่ง Portfolio](#11-checklist-ก่อนส่ง-portfolio)
12. [สิ่งที่เปลี่ยนจากแผนเดิม](#12-สิ่งที่เปลี่ยนจากแผนเดิม)

---

## 1. ขอบเขตฟีเจอร์

### MVP (ต้องมี)

- [ ] สมัคร / ล็อกอิน
- [ ] สร้าง "วิชา" แล้วอัปโหลด PDF เข้าไปในแต่ละวิชา
- [ ] **แชทถามจากเนื้อหา** โดย AI ต้องอ้างอิงว่าคำตอบมาจากไฟล์ไหน หน้าไหน กดแล้วเห็นเนื้อหาต้นฉบับ
- [ ] **สรุปเนื้อหา** รายไฟล์ หรือรายหัวข้อ (section)
- [ ] **สร้างแฟลชการ์ด** อัตโนมัติ
- [ ] **สร้างข้อสอบ** แบบปรนัย เก็บคะแนน มีเฉลยพร้อมคำอธิบาย และระบุหัวข้อของแต่ละข้อ

### ทำเพิ่มทีหลัง (Nice to have)

- [ ] ระบบทวนซ้ำ (Spaced Repetition) ด้วยอัลกอริทึม SM-2 หรือ FSRS
- [ ] Dashboard บอกว่าอ่อนหัวข้อไหน แล้วสร้างข้อสอบเฉพาะหัวข้อนั้น
- [ ] รองรับ PPTX, รูปภาพ และไฟล์สแกน (OCR)
- [ ] แชร์ชุดแฟลชการ์ดให้เพื่อน (ต้องแยกสถานะทวนซ้ำเป็นรายผู้ใช้ ดูหมายเหตุในข้อ 4)
- [ ] Hybrid search (vector + keyword) สำหรับคำเฉพาะ เช่น ชื่อสูตร รหัสวิชา
- [ ] โหมดมืด / PWA ติดตั้งบนมือถือ

---

## 2. สถาปัตยกรรมและการทำงานของ RAG

### ขั้นที่ 1: นำเข้าเอกสาร (Ingestion)

```
[ผู้ใช้เลือกไฟล์]
     ↓
 POST /api/documents/upload-url
   - ตรวจสิทธิ์วิชา, ขนาดไฟล์, โควต้ารายวัน
   - สร้างแถว Document (status = uploading)
   - คืน signed upload URL
     ↓
 Browser อัปโหลดไฟล์ตรงไป Supabase Storage (ไม่ผ่าน Vercel)
     ↓
 POST /api/documents/:id/complete → ส่ง event ให้ Inngest
     ↓
 Background Job (status = processing) แบ่งเป็น step:
   1. ดึงข้อความรายหน้า + ตรวจคุณภาพข้อความ
      หน้าที่เพี้ยน → ส่งหน้านั้นให้ LLM อ่านจาก PDF โดยตรง
   2. ตรวจหาหัวข้อ (section) จากหัวเรื่องในแต่ละหน้า
   3. ตัด chunk ~500–800 tokens ซ้อนกัน 10–15% (ไม่ตัดคำไทยขาด)
   4. สร้าง embedding ทีละ batch (batch ละ 1 step ของ Inngest)
   5. บันทึกลง pgvector พร้อม courseId, เลขหน้า, section
     ↓
 สถานะไฟล์: uploading → processing → ready (หรือ failed + errorMessage)
```

> ทำไมไม่อัปโหลดผ่าน API: Serverless Function บน Vercel รับ request body ได้ราว 4.5MB ไฟล์ 20MB จึงต้องอัปโหลดตรงไปที่ Storage

### ขั้นที่ 2: ถาม-ตอบ (Retrieval + Generation)

```
[ผู้ใช้ถามคำถาม]
     ↓
 ตรวจ rate limit
     ↓
 ถ้ามีประวัติแชท → ให้ LLM (โมเดลเล็ก) เขียนคำถามใหม่ให้สมบูรณ์
   เช่น "แล้วข้อสองล่ะ" → "ข้อดีข้อที่สองของ TCP คืออะไร"
     ↓
 แปลงคำถามเป็น embedding
     ↓
 ค้น chunk ที่ใกล้ที่สุด 5–8 ชิ้น (cosine) WHERE course_id = ?
   (เปิด hnsw.iterative_scan กันผลลัพธ์ขาดเมื่อกรอง)
     ↓
 กรองชิ้นที่ similarity ต่ำกว่าเกณฑ์ทิ้ง
   ไม่เหลือเลย → ตอบ "ไม่พบข้อมูลนี้ในเอกสาร" โดยไม่เรียก LLM
     ↓
 ใส่เลขกำกับแหล่งที่มา [1], [2], ... แล้วส่งให้ LLM พร้อมประวัติแชท
     ↓
 ตอบแบบ streaming → server แปลง [1] กลับเป็น {chunkId, documentId, page}
     ↓
 บันทึก Message + citations
```

> ทำไมใช้เลขกำกับแทน `[หน้า X]`: วิชาหนึ่งมีหลายไฟล์ "หน้า 12" อย่างเดียวไม่รู้ว่าไฟล์ไหน และ LLM พิมพ์เลขสั้นๆ ได้แม่นกว่า UUID

### ขั้นที่ 3: สร้างแฟลชการ์ด / ข้อสอบ

```
เลือก chunk จากเอกสาร (สุ่ม หรือตาม section)
     ↓
 ใส่เลขกำกับ chunk [1], [2], ... แล้วส่งให้ LLM พร้อม JSON schema
     ↓
 ตรวจผลด้วย Zod → ไม่ผ่านให้ retry (สูงสุด 2 ครั้ง)
     ↓
 แปลงเลขกำกับกลับเป็น sourceChunkId แล้วบันทึกลงฐานข้อมูล
```

---

## 3. Tech Stack

| ส่วน | ที่ใช้ | หมายเหตุ |
|---|---|---|
| Frontend + API | Next.js (App Router) + TypeScript | ใช้ Route Handlers เป็น backend |
| UI | Tailwind CSS + shadcn/ui | |
| Auth | **Supabase Auth** | ใช้ Supabase อยู่แล้ว ไม่ต้องเพิ่มตารางของ Auth.js |
| Database | Supabase PostgreSQL + pgvector (≥ 0.8) | ต้องการ iterative index scan |
| ORM | **Drizzle** | รองรับ pgvector ง่าย |
| เก็บไฟล์ | Supabase Storage (bucket แบบ private) | อัปโหลดด้วย signed upload URL |
| Background Job | Inngest | แบ่งงานเป็น step เลี่ยง timeout ของ Vercel |
| LLM | **Claude** ผ่าน Vercel AI SDK | streaming + structured output; อ่าน PDF ได้โดยตรงสำหรับหน้าที่ดึงข้อความเพี้ยน |
| Embedding | **Voyage multilingual** หรือ `bge-m3` (1024 มิติ) | **ต้องรองรับภาษาไทย** — เลือกครั้งเดียว เปลี่ยนทีหลังต้อง embed ใหม่ทั้งหมด |
| ดึงข้อความ PDF | `unpdf` | ทำงานบน serverless ได้ดี |
| ตัดคำไทย | `Intl.Segmenter('th')` | มีในตัว JavaScript |
| Rate limit | ตาราง `UsageEvent` ใน Postgres | serverless ใช้ตัวนับในหน่วยความจำไม่ได้ |
| Validation | Zod | |
| Test | Vitest | |
| Deploy | Vercel | |

---

## 4. โครงสร้างฐานข้อมูล

```
Profile                              -- ข้อมูลเสริมของผู้ใช้ (auth อยู่ใน auth.users ของ Supabase)
  id            uuid PK FK → auth.users (on delete cascade)
  name          text
  isDemo        boolean default false   -- บัญชีทดลอง ใช้ limit ที่ต่ำกว่า
  createdAt     timestamp

Course
  id            uuid PK
  userId        uuid FK → Profile (on delete cascade)
  name          text
  color         text
  createdAt     timestamp

Document
  id            uuid PK
  courseId      uuid FK → Course (on delete cascade)
  userId        uuid FK → Profile          -- denormalize ไว้ตรวจสิทธิ์เร็ว
  title         text
  storagePath   text                       -- path ใน bucket (private) ไม่ใช่ public URL
  fileSize      int
  pageCount     int nullable
  status        enum (uploading | processing | ready | failed)
  errorMessage  text nullable
  createdAt     timestamp

Chunk
  id            uuid PK
  documentId    uuid FK → Document (on delete cascade)
  courseId      uuid                       -- denormalize ไว้กรองตอน vector search
  content       text
  pageNumber    int
  section       text nullable              -- หัวข้อ/บท ที่ chunk นี้อยู่
  chunkIndex    int
  tokenCount    int
  embedding     vector(1024)               -- ต้องตรงกับโมเดล embedding ที่เลือก

Summary
  id            uuid PK
  documentId    uuid FK → Document (on delete cascade)
  section       text nullable              -- null = สรุปทั้งไฟล์
  content       text (markdown)
  createdAt     timestamp
  UNIQUE (documentId, section)             -- cache: สร้างครั้งเดียว

Flashcard
  id            uuid PK
  documentId    uuid FK → Document (on delete cascade)
  sourceChunkId uuid FK → Chunk (on delete set null)
  front         text
  back          text
  ease          float  default 2.5       -- Spaced Repetition
  interval      int    default 0         -- จำนวนวัน
  repetitions   int    default 0
  dueAt         timestamp default now()
  createdAt     timestamp

Quiz
  id            uuid PK
  courseId      uuid FK → Course (on delete cascade)
  title         text
  documentIds   uuid[]                     -- สร้างจากไฟล์ไหนบ้าง
  createdAt     timestamp

Question
  id            uuid PK
  quizId        uuid FK → Quiz (on delete cascade)
  question      text
  choices       jsonb                      -- ["ก", "ข", "ค", "ง"]
  correctIndex  int
  explanation   text
  topic         text                       -- ใช้ทำ Dashboard "อ่อนหัวข้อไหน"
  sourceChunkId uuid FK → Chunk (on delete set null)

QuizAttempt
  id            uuid PK
  quizId        uuid FK → Quiz (on delete cascade)
  userId        uuid FK → Profile
  score         int
  total         int
  finishedAt    timestamp

QuizAnswer                                 -- แยกตารางแทน jsonb เพื่อ query สถิติง่าย
  id            uuid PK
  attemptId     uuid FK → QuizAttempt (on delete cascade)
  questionId    uuid FK → Question (on delete cascade)
  selectedIndex int
  isCorrect     boolean

ChatSession
  id            uuid PK
  courseId      uuid FK → Course (on delete cascade)
  title         text
  createdAt     timestamp

Message
  id            uuid PK
  sessionId     uuid FK → ChatSession (on delete cascade)
  role          enum (user | assistant)
  content       text
  citations     jsonb                      -- [{ref: 1, chunkId, documentId, documentTitle, page}]
  createdAt     timestamp

UsageEvent                                 -- สำหรับ rate limit และดูค่าใช้จ่าย
  id            uuid PK
  userId        uuid FK → Profile (on delete cascade)
  kind          enum (chat | upload | summary | flashcards | quiz)
  tokens        int nullable
  createdAt     timestamp
```

**Index ที่ควรมี**

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE INDEX chunk_embedding_idx ON chunk
  USING hnsw (embedding vector_cosine_ops);
CREATE INDEX chunk_course_idx      ON chunk (course_id);
CREATE INDEX flashcard_due_idx     ON flashcard (due_at);
CREATE INDEX usage_user_time_idx   ON usage_event (user_id, created_at);
CREATE INDEX question_topic_idx    ON question (topic);
```

**ตอน query แบบกรองวิชา**

```sql
SET LOCAL hnsw.iterative_scan = relaxed_order;   -- ให้ index หาต่อจนได้ครบ k ชิ้นหลังกรอง
SELECT id, content, page_number, 1 - (embedding <=> $1) AS similarity
FROM chunk
WHERE course_id = $2
ORDER BY embedding <=> $1
LIMIT 8;
```

**หมายเหตุการออกแบบ**

- **ตรวจสิทธิ์ทุก route:** server ต่อฐานข้อมูลผ่าน Drizzle โดยตรง RLS ของ Supabase จึงไม่ทำงาน ต้องเช็คว่า `userId` ตรงกับผู้ใช้ที่ล็อกอินเองทุกครั้ง (กัน IDOR) รวมไว้ใน helper เดียว เช่น `assertCourseOwner(courseId, userId)`
- **ลบเอกสารแล้วข้อสอบยังอยู่:** `Question.sourceChunkId` เป็น `set null` ข้อสอบเดิมจึงไม่พัง แค่กดดูที่มาไม่ได้
- **ถ้าจะทำฟีเจอร์แชร์การ์ด:** ย้าย `ease / interval / repetitions / dueAt` ไปตาราง `FlashcardReview (flashcardId, userId, ...)` เพื่อให้แต่ละคนมีสถานะทวนซ้ำของตัวเอง

---

## 5. API Routes

| Method | Path | หน้าที่ |
|---|---|---|
| GET / POST | `/api/courses` | ดู / สร้างวิชา |
| PATCH / DELETE | `/api/courses/:id` | แก้ / ลบวิชา |
| POST | `/api/documents/upload-url` | ตรวจโควต้า สร้าง Document และคืน signed upload URL |
| POST | `/api/documents/:id/complete` | แจ้งว่าอัปโหลดเสร็จ → สั่งเริ่ม job |
| GET | `/api/documents/:id/status` | เช็คสถานะการประมวลผล |
| DELETE | `/api/documents/:id` | ลบไฟล์ใน Storage + แถวในฐานข้อมูล (chunk ลบตาม) |
| GET | `/api/documents/:id/file` | คืน signed URL สำหรับเปิดดู PDF |
| GET | `/api/chunks/:id` | ดูเนื้อหาต้นฉบับเมื่อกดอ้างอิง |
| POST | `/api/chat` | ถาม-ตอบแบบ streaming |
| GET | `/api/chat/sessions?courseId=` | ดูรายการแชท |
| GET | `/api/chat/sessions/:id` | ดูข้อความในแชท |
| POST | `/api/documents/:id/summary` | สร้างสรุป (มี cache แล้วคืนของเดิม) |
| POST | `/api/documents/:id/flashcards` | สร้างแฟลชการ์ด |
| GET | `/api/flashcards/due?courseId=` | การ์ดที่ถึงวันต้องทวน |
| POST | `/api/flashcards/:id/review` | บันทึกผลทวน (ง่าย / ปานกลาง / ยาก) |
| POST | `/api/courses/:id/quiz` | สร้างข้อสอบ |
| GET | `/api/quiz/:id` | ดึงข้อสอบ (**ไม่ส่ง** correctIndex / explanation จนกว่าจะส่งคำตอบ) |
| POST | `/api/quiz/:id/submit` | ส่งคำตอบ + คิดคะแนนฝั่ง server + คืนเฉลย |
| GET | `/api/stats` | ข้อมูลสำหรับ Dashboard |
| GET | `/api/inngest` | endpoint ของ Inngest |

ทุก route ที่เรียก LLM ต้องผ่าน rate limit และบันทึก `UsageEvent`

---

## 6. โครงสร้างโฟลเดอร์

```
ai-study-buddy/
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (dashboard)/
│   │   │   ├── courses/
│   │   │   │   └── [courseId]/
│   │   │   │       ├── chat/
│   │   │   │       ├── flashcards/
│   │   │   │       ├── quiz/
│   │   │   │       └── documents/
│   │   │   └── stats/
│   │   └── api/
│   ├── components/
│   │   ├── ui/              # shadcn
│   │   ├── chat/
│   │   ├── flashcard/
│   │   └── quiz/
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── models.ts     # ตั้งค่าโมเดล LLM / embedding จุดเดียว
│   │   │   ├── embed.ts      # สร้าง embedding แบบ batch
│   │   │   ├── retrieve.ts   # rewrite คำถาม + vector search + กรอง score
│   │   │   ├── citations.ts  # ใส่เลขกำกับแหล่ง [n] และแปลงกลับ
│   │   │   ├── prompts.ts    # รวม prompt ทั้งหมด
│   │   │   └── schemas.ts    # Zod schema ของ output
│   │   ├── pdf/
│   │   │   ├── extract.ts    # ดึงข้อความรายหน้า + ตรวจคุณภาพ
│   │   │   ├── sections.ts   # ตรวจหาหัวข้อ
│   │   │   └── chunk.ts      # ตัด chunk (รองรับภาษาไทย)
│   │   ├── supabase/
│   │   │   ├── server.ts     # client ฝั่ง server (session ผู้ใช้)
│   │   │   ├── admin.ts      # client service role (Storage)
│   │   │   └── browser.ts
│   │   ├── auth.ts           # getUser(), assertCourseOwner() ฯลฯ
│   │   ├── srs.ts            # อัลกอริทึม Spaced Repetition
│   │   └── rate-limit.ts     # นับจาก UsageEvent
│   ├── db/
│   │   ├── schema.ts
│   │   └── index.ts
│   └── jobs/
│       ├── client.ts         # Inngest client
│       └── ingest-document.ts
├── tests/                    # chunk, srs, schemas, citations
├── drizzle/                  # migrations
├── .env.example
└── README.md
```

---

## 7. Environment Variables

```bash
# Database
DATABASE_URL=                       # connection string ของ Supabase (ใช้ pooler สำหรับ serverless)

# Supabase (Auth + Storage)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # ใช้ฝั่ง server เท่านั้น ห้ามขึ้นต้นด้วย NEXT_PUBLIC_
SUPABASE_STORAGE_BUCKET=documents

# AI
ANTHROPIC_API_KEY=
EMBEDDING_API_KEY=
EMBEDDING_MODEL=
EMBEDDING_DIMENSIONS=1024
SIMILARITY_THRESHOLD=               # ปรับจากการทดสอบกับไฟล์จริง

# Background jobs
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=

# Limits (ต่อผู้ใช้ต่อวัน)
DAILY_MESSAGE_LIMIT=50
DAILY_UPLOAD_LIMIT=10
DAILY_GENERATION_LIMIT=20           # สรุป + แฟลชการ์ด + ข้อสอบ
DEMO_DAILY_MESSAGE_LIMIT=10         # บัญชีทดลองสาธารณะ
MAX_FILE_SIZE_MB=20
MAX_PAGES=150
```

> ⚠️ ห้าม commit ไฟล์ `.env` ขึ้น Git ให้ commit แค่ `.env.example`

---

## 8. แผนทำ 6 สัปดาห์

### สัปดาห์ 1: พื้นฐาน
- [x] สร้างโปรเจค Next.js + Tailwind + shadcn/ui
- [x] ตั้งค่า Drizzle + migration (pgvector, ตารางทั้งหมด, trigger profile, bucket)
- [ ] สร้างโปรเจค Supabase จริง + รัน `npm run db:migrate` (ดู README)
- [x] ล็อกอินด้วย Supabase Auth + สร้าง Profile อัตโนมัติ
- [x] helper ตรวจสิทธิ์ (`assertCourseOwner`, `assertDocumentOwner`)
- [x] CRUD วิชา
- [x] อัปโหลดไฟล์ด้วย signed upload URL ตรงไป Storage
- [ ] ทดสอบ flow ทั้งหมดกับ Supabase จริง (สมัคร → สร้างวิชา → อัปโหลด → ลบ)
- [ ] **ตัดสินใจโมเดล embedding ให้เสร็จ** (ลองกับ PDF ภาษาไทยจริง 2–3 ไฟล์)

> หมายเหตุ: ตอนนี้ไฟล์ที่อัปโหลดจะค้างสถานะ "กำลังประมวลผล" จนกว่าจะทำ ingestion job ในสัปดาห์ 2

**เสร็จแล้วได้:** ล็อกอินแล้วอัปโหลดไฟล์ได้

### สัปดาห์ 2: Ingestion Pipeline ⚠️ (สัปดาห์ที่เสี่ยงที่สุด)
- [ ] ดึงข้อความ PDF รายหน้า + ตรวจคุณภาพข้อความภาษาไทย
- [ ] fallback: หน้าที่เพี้ยนส่งให้ Claude อ่านจาก PDF
- [ ] ฟังก์ชันตัด chunk ที่ไม่ตัดคำไทยขาด + เทส
- [ ] ตรวจหา section จากหัวเรื่อง
- [ ] สร้าง embedding แบบ batch
- [ ] Inngest job แบ่ง step + อัปเดตสถานะ + บันทึก errorMessage
- [ ] หน้า UI แสดงสถานะ processing / ready / failed (มีปุ่มลองใหม่)

**เสร็จแล้วได้:** ไฟล์เปลี่ยนสถานะเป็น "พร้อมใช้"

> ถ้าไม่ทันในสัปดาห์นี้ ให้ตัด fallback และการตรวจ section ไปทำสัปดาห์ 6 ก่อน

### สัปดาห์ 3: แชท RAG ⭐
- [ ] ฟังก์ชัน retrieve (กรองตามวิชา + iterative scan + กรอง score)
- [ ] เขียนคำถามใหม่จากประวัติแชท (query rewriting)
- [ ] ปรับค่า `SIMILARITY_THRESHOLD` จากคำถามทดสอบ ~20 ข้อ
- [ ] API แชทแบบ streaming + ระบบอ้างอิง `[n]`
- [ ] แสดงอ้างอิง (ชื่อไฟล์ + หน้า) กดแล้วเห็นเนื้อหาต้นฉบับ
- [ ] บันทึกประวัติแชท + rate limit

**เสร็จแล้วได้:** เดโมหลักใช้งานได้

### สัปดาห์ 4: สรุป + แฟลชการ์ด
- [ ] สร้างสรุปรายไฟล์ / ราย section (cache ไว้)
- [ ] สร้างแฟลชการ์ดด้วย structured output + เก็บ sourceChunkId
- [ ] หน้าทบทวนแบบพลิกการ์ด
- [ ] อัลกอริทึม Spaced Repetition (SM-2) + เทส

**เสร็จแล้วได้:** หน้าโหมดทบทวน

### สัปดาห์ 5: ข้อสอบ + Dashboard
- [ ] สร้างข้อสอบปรนัย พร้อม topic ของแต่ละข้อ
- [ ] หน้าทำข้อสอบ (ไม่ส่งเฉลยไป client ก่อนส่งคำตอบ) + คิดคะแนนฝั่ง server + เฉลย
- [ ] Dashboard คะแนนย้อนหลัง และหัวข้อที่ตอบผิดบ่อย (query จาก QuizAnswer + Question.topic)

**เสร็จแล้วได้:** ดูได้ว่าอ่อนหัวข้อไหน

### สัปดาห์ 6: เก็บงาน
- [ ] ตรวจ rate limit และการตรวจสิทธิ์ครบทุก route
- [ ] บัญชีทดลอง + ข้อมูลตัวอย่าง (seed) + limit แยก
- [ ] จัดการ error และ loading state ทุกหน้า
- [ ] เทสส่วนสำคัญ (chunk, srs, schemas, citations)
- [ ] เช็คหน้าจอมือถือ
- [ ] Deploy ขึ้น Vercel + ตั้งค่า Inngest production
- [ ] เขียน README + ถ่าย GIF เดโม

**เสร็จแล้วได้:** พร้อมใส่ Portfolio

---

## 9. จุดที่มักติดและวิธีแก้

### อัปโหลดไฟล์ใหญ่บน Vercel ไม่ได้
Serverless Function รับ body ได้ราว 4.5MB

**วิธีแก้:** ขอ signed upload URL จาก server แล้วให้ browser อัปโหลดตรงไป Supabase Storage (ดูขั้นที่ 1)

### Background job timeout
งานประมวลผลไฟล์ใหญ่ทำใน request เดียวไม่ทัน

**วิธีแก้:** แบ่งเป็น `step.run()` ของ Inngest เช่น 1 step ต่อการ embed 1 batch แต่ละ step ทำงานแยกกันและ retry เองได้

### ตัดคำภาษาไทย
ภาษาไทยไม่เว้นวรรคระหว่างคำ ถ้าตัด chunk ตามจำนวนตัวอักษรตรงๆ คำจะขาดกลางคัน

**วิธีแก้:** ตัดตามย่อหน้าก่อน → ถ้ายาวเกินค่อยตัดตามประโยค (เว้นวรรค, `\n`) → รวมชิ้นเล็กๆ ให้ได้ขนาด 500–800 tokens และให้แต่ละชิ้นซ้อนกัน 10–15% ถ้าต้องตัดระดับคำ ใช้ `Intl.Segmenter('th', { granularity: 'word' })`

### นับ token ภาษาไทย
tokenizer ส่วนใหญ่นับภาษาไทยได้หลาย token ต่อคำ ถ้าประมาณจากจำนวนคำแบบภาษาอังกฤษ chunk จะใหญ่เกิน

**วิธีแก้:** ส่งข้อความตัวอย่างให้ API แล้วดู token usage ที่คืนมา หาอัตราส่วน "ตัวอักษรต่อ token" ของภาษาไทยและอังกฤษแยกกัน แล้วใช้ประมาณใน `chunk.ts`

### PDF ภาษาไทยดึงข้อความออกมาเพี้ยน
บางไฟล์ได้สระลอยหรือตัวอักษรเรียงผิด

**วิธีแก้:** เช็คคุณภาพข้อความแต่ละหน้า (เช่น สัดส่วนอักขระแปลกๆ สระ/วรรณยุกต์ที่ขึ้นต้นคำ) ถ้าไม่ผ่าน ให้แยกหน้านั้นออกเป็น PDF หน้าเดียว (`pdf-lib`) แล้วส่งให้ Claude อ่าน ไม่ต้องแปลงเป็นรูปเอง ซึ่งทำยากบน serverless

### ค้นแบบกรองวิชาแล้วได้ผลไม่ครบ
HNSW หาเพื่อนบ้านใกล้สุดก่อนแล้วค่อยกรอง ถ้าวิชานั้นมี chunk น้อยเมื่อเทียบกับทั้งตาราง อาจได้กลับมาน้อยกว่าที่ขอ

**วิธีแก้:** เก็บ `courseId` ไว้ใน Chunk และเปิด `hnsw.iterative_scan` (pgvector ≥ 0.8)

### คำถามต่อเนื่องในแชท
"แล้วข้อสองล่ะ" แปลงเป็น embedding แล้วค้นไม่เจออะไร

**วิธีแก้:** ให้โมเดลเล็กเขียนคำถามใหม่จากประวัติแชทก่อนค้น แต่ตอนตอบยังส่งคำถามเดิมของผู้ใช้

### ข้อสอบที่ AI สร้างผิดรูปแบบ
**วิธีแก้:** บังคับ JSON schema → ตรวจด้วย Zod → retry ถ้าไม่ผ่าน ให้ LLM อ้าง chunk ด้วยเลขกำกับ `[n]` แทน UUID แล้วแปลงกลับเป็น `sourceChunkId` ฝั่ง server

### AI แต่งคำตอบเอง (Hallucination)
**วิธีแก้:**
- ใน prompt สั่งชัดว่า "ถ้าในเนื้อหาไม่มีข้อมูล ให้ตอบว่าไม่พบ"
- ถ้า similarity ของทุก chunk ต่ำกว่าเกณฑ์ ให้ตอบว่าไม่พบโดยไม่ต้องเรียก LLM
- บังคับให้ทุกคำตอบมีอ้างอิง `[n]` และตัดเลขอ้างอิงที่ไม่มีอยู่จริงทิ้งก่อนแสดงผล

### ผู้ใช้เข้าถึงข้อมูลคนอื่น (IDOR)
server ใช้ Drizzle ต่อฐานข้อมูลตรง RLS จึงไม่ช่วย

**วิธีแก้:** ทุก route เรียก helper ตรวจเจ้าของก่อนเสมอ และเขียนเทสว่าผู้ใช้ B เปิดวิชาของผู้ใช้ A ไม่ได้

### ค่า API บานปลาย
**วิธีแก้:**
- จำกัดข้อความ ไฟล์ และการสร้างเนื้อหาต่อวันต่อผู้ใช้ (นับจาก `UsageEvent`)
- บัญชีทดลองใช้ limit ต่ำกว่า และมีข้อมูลตัวอย่างพร้อมใช้ ผู้ชมไม่ต้องอัปโหลดเอง
- Cache สรุปที่สร้างแล้ว ไม่สร้างซ้ำ
- สร้าง embedding แบบ batch
- จำกัดขนาดไฟล์และจำนวนหน้า

---

## 10. ตัวอย่าง Prompt

### เขียนคำถามใหม่ (Query rewriting)

```
จากประวัติแชทและคำถามล่าสุด เขียนคำถามใหม่ให้เข้าใจได้โดยไม่ต้องอ่านประวัติ
ตอบเฉพาะคำถามที่เขียนใหม่ ห้ามตอบคำถาม ถ้าคำถามสมบูรณ์อยู่แล้วให้คืนคำถามเดิม

<ประวัติ>
{history}
</ประวัติ>

คำถามล่าสุด: {question}
```

### แชท RAG

```
คุณคือผู้ช่วยติวหนังสือ ตอบคำถามโดยใช้เฉพาะเนื้อหาที่ให้มาเท่านั้น

กฎ:
- ตอบเป็นภาษาเดียวกับคำถาม
- ทุกข้อความที่อ้างจากเนื้อหา ให้ใส่เลขแหล่งที่มาแบบ [1] หรือ [1][3]
- ใช้เฉพาะเลขแหล่งที่มีอยู่ในเนื้อหาด้านล่าง
- ถ้าเนื้อหาไม่มีข้อมูลพอ ให้ตอบว่า "ไม่พบข้อมูลนี้ในเอกสาร" ห้ามเดา
- อธิบายให้เข้าใจง่าย ยกตัวอย่างได้ถ้าช่วยให้เข้าใจ

<เนื้อหา>
[1] (Lecture3.pdf หน้า 12)
...
[2] (Lecture3.pdf หน้า 13)
...
[3] (Lecture5.pdf หน้า 4)
...
</เนื้อหา>

คำถาม: {question}
```

### สร้างข้อสอบ

```
จากเนื้อหาด้านล่าง สร้างข้อสอบปรนัย {n} ข้อ

กฎ:
- แต่ละข้อมี 4 ตัวเลือก และมีคำตอบที่ถูกเพียงข้อเดียว
- ตัวลวงต้องดูน่าเชื่อ ไม่ใช่ตัวเลือกที่ผิดชัดเจน
- วัดความเข้าใจ ไม่ใช่แค่ความจำ
- explanation อธิบายว่าทำไมข้อที่ถูกจึงถูก
- topic คือหัวข้อสั้นๆ ของข้อนั้น (ใช้คำเดิมซ้ำถ้าเป็นหัวข้อเดียวกัน)
- source คือเลขของเนื้อหาที่ใช้ออกข้อนั้น

<เนื้อหา>
[1] ...
[2] ...
</เนื้อหา>

ตอบเป็น JSON ตาม schema:
{ "questions": [{ "question": string, "choices": string[4],
  "correctIndex": 0-3, "explanation": string, "topic": string, "source": number }] }
```

### สร้างแฟลชการ์ด

```
จากเนื้อหาด้านล่าง สร้างแฟลชการ์ดไม่เกิน {n} ใบ
- ด้านหน้า: คำถามหรือคำศัพท์สั้นๆ
- ด้านหลัง: คำตอบกระชับ ไม่เกิน 2 ประโยค
- เลือกเฉพาะประเด็นสำคัญที่ควรจำ
- source คือเลขของเนื้อหาที่ใช้สร้างการ์ดใบนั้น

ตอบเป็น JSON: { "cards": [{ "front": string, "back": string, "source": number }] }
```

---

## 11. Checklist ก่อนส่ง Portfolio

- [ ] มีลิงก์เดโมที่เข้าใช้ได้จริง (มีบัญชีทดลองพร้อมข้อมูลตัวอย่าง กดเข้าได้เลย)
- [ ] บัญชีทดลองมี limit แยก ไม่ทำให้ค่า API บานปลาย
- [ ] README มี: ภาพหน้าจอ / GIF, ฟีเจอร์, Tech Stack, diagram สถาปัตยกรรม, วิธีรันในเครื่อง
- [ ] อธิบายใน README ว่าแก้ปัญหาอะไรบ้าง เช่น การตัดคำไทย, PDF ไทยเพี้ยน, การกัน hallucination, ระบบอ้างอิงหลายไฟล์
- [ ] ไม่มี API key หลุดใน repo (`SUPABASE_SERVICE_ROLE_KEY` ไม่ได้ขึ้นต้นด้วย `NEXT_PUBLIC_`)
- [ ] ทุก route ตรวจสิทธิ์เจ้าของข้อมูล
- [ ] หน้าเว็บใช้บนมือถือได้
- [ ] มี loading และ error state ครบ
- [ ] commit message อ่านรู้เรื่อง

---

## 12. สิ่งที่เปลี่ยนจากแผนเดิม

| เรื่อง | เดิม | ใหม่ | เหตุผล |
|---|---|---|---|
| อัปโหลดไฟล์ | ส่งผ่าน `POST /api/documents` | signed upload URL ตรงไป Storage | Vercel รับ body ได้ราว 4.5MB |
| อ้างอิง | `[หน้า X]` | `[n]` แล้วแปลงเป็น ไฟล์ + หน้า | วิชาหนึ่งมีหลายไฟล์ และ LLM พิมพ์ UUID พลาดบ่อย |
| Auth | Auth.js หรือ Supabase Auth | Supabase Auth | ใช้ Supabase อยู่แล้ว |
| User | ตาราง User | Profile ผูกกับ `auth.users` | Supabase Auth เก็บผู้ใช้ให้แล้ว |
| Chunk | ไม่มี courseId / section | เพิ่มทั้งสองฟิลด์ | กรองตามวิชาตอนค้น + สรุปรายหัวข้อ |
| Flashcard | ไม่มี sourceChunkId | เพิ่ม | ให้ตรงกับขั้นที่ 3 |
| Question | ไม่มี topic | เพิ่ม topic | Dashboard "อ่อนหัวข้อไหน" |
| QuizAttempt.answers | jsonb | ตาราง QuizAnswer | query สถิติง่ายกว่า |
| Foreign key | ไม่ได้ระบุ | cascade / set null ครบ | ลบเอกสารแล้วไม่ติด FK |
| Rate limit | ไม่ได้ระบุวิธี | ตาราง UsageEvent | serverless ใช้ตัวนับในหน่วยความจำไม่ได้ |
| แชท | ค้นด้วยคำถามตรงๆ | เขียนคำถามใหม่จากประวัติก่อนค้น | คำถามต่อเนื่องค้นไม่เจอ |
| PDF เพี้ยน | แปลงเป็นรูปให้ Vision model | ส่งหน้านั้นเป็น PDF ให้ Claude | แปลง PDF เป็นรูปบน serverless ยาก |
| Quiz API | — | ไม่ส่งเฉลยก่อนส่งคำตอบ | กันดูเฉลยจาก network tab |

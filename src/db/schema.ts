import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  unique,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

/** ต้องตรงกับมิติของโมเดล embedding ที่เลือก เปลี่ยนทีหลังต้อง embed ใหม่ทั้งหมด */
export const EMBEDDING_DIMENSIONS = 1024;

// ทุกตารางเปิด RLS โดยไม่มี policy: กัน anon key อ่านผ่าน Supabase Data API
// แอปต่อฐานข้อมูลผ่าน Drizzle (role postgres) ซึ่งข้าม RLS จึงต้องตรวจสิทธิ์ในโค้ดเอง (ดู lib/auth.ts)

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const documentStatus = pgEnum("document_status", [
  "uploading",
  "processing",
  "ready",
  "failed",
]);
export const messageRole = pgEnum("message_role", ["user", "assistant"]);
export const usageKind = pgEnum("usage_kind", [
  "chat",
  "upload",
  "summary",
  "flashcards",
  "quiz",
]);

/** ข้อมูลเสริมของผู้ใช้ สร้างอัตโนมัติด้วย trigger เมื่อมีแถวใหม่ใน auth.users */
export const profile = pgTable("profile", {
  id: uuid()
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  name: text(),
  isDemo: boolean().notNull().default(false),
  createdAt: createdAt(),
}).enableRLS();

export const course = pgTable(
  "course",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => profile.id, { onDelete: "cascade" }),
    name: text().notNull(),
    color: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("course_user_idx").on(t.userId)],
).enableRLS();

export const document = pgTable(
  "document",
  {
    id: id(),
    courseId: uuid()
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    userId: uuid()
      .notNull()
      .references(() => profile.id, { onDelete: "cascade" }),
    title: text().notNull(),
    storagePath: text().notNull(),
    fileSize: integer().notNull(),
    pageCount: integer(),
    status: documentStatus().notNull().default("uploading"),
    errorMessage: text(),
    createdAt: createdAt(),
  },
  (t) => [index("document_course_idx").on(t.courseId)],
).enableRLS();

export const chunk = pgTable(
  "chunk",
  {
    id: id(),
    documentId: uuid()
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    courseId: uuid()
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    content: text().notNull(),
    pageNumber: integer().notNull(),
    section: text(),
    chunkIndex: integer().notNull(),
    tokenCount: integer().notNull(),
    embedding: vector({ dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  },
  (t) => [
    index("chunk_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
    index("chunk_course_idx").on(t.courseId),
    index("chunk_document_idx").on(t.documentId),
  ],
).enableRLS();

export const summary = pgTable(
  "summary",
  {
    id: id(),
    documentId: uuid()
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    /** null = สรุปทั้งไฟล์ */
    section: text(),
    content: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique("summary_document_section_uq").on(t.documentId, t.section).nullsNotDistinct()],
).enableRLS();

export const flashcard = pgTable(
  "flashcard",
  {
    id: id(),
    documentId: uuid()
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    sourceChunkId: uuid().references(() => chunk.id, { onDelete: "set null" }),
    front: text().notNull(),
    back: text().notNull(),
    ease: real().notNull().default(2.5),
    interval: integer().notNull().default(0),
    repetitions: integer().notNull().default(0),
    dueAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    index("flashcard_due_idx").on(t.dueAt),
    index("flashcard_document_idx").on(t.documentId),
  ],
).enableRLS();

export const quiz = pgTable(
  "quiz",
  {
    id: id(),
    courseId: uuid()
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    title: text().notNull(),
    documentIds: uuid().array().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index("quiz_course_idx").on(t.courseId)],
).enableRLS();

export const question = pgTable(
  "question",
  {
    id: id(),
    quizId: uuid()
      .notNull()
      .references(() => quiz.id, { onDelete: "cascade" }),
    question: text().notNull(),
    choices: jsonb().$type<string[]>().notNull(),
    correctIndex: integer().notNull(),
    explanation: text().notNull(),
    topic: text().notNull(),
    sourceChunkId: uuid().references(() => chunk.id, { onDelete: "set null" }),
  },
  (t) => [index("question_quiz_idx").on(t.quizId), index("question_topic_idx").on(t.topic)],
).enableRLS();

export const quizAttempt = pgTable(
  "quiz_attempt",
  {
    id: id(),
    quizId: uuid()
      .notNull()
      .references(() => quiz.id, { onDelete: "cascade" }),
    userId: uuid()
      .notNull()
      .references(() => profile.id, { onDelete: "cascade" }),
    score: integer().notNull(),
    total: integer().notNull(),
    finishedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("quiz_attempt_user_idx").on(t.userId)],
).enableRLS();

export const quizAnswer = pgTable(
  "quiz_answer",
  {
    id: id(),
    attemptId: uuid()
      .notNull()
      .references(() => quizAttempt.id, { onDelete: "cascade" }),
    questionId: uuid()
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    selectedIndex: integer().notNull(),
    isCorrect: boolean().notNull(),
  },
  (t) => [index("quiz_answer_attempt_idx").on(t.attemptId)],
).enableRLS();

export const chatSession = pgTable(
  "chat_session",
  {
    id: id(),
    courseId: uuid()
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    title: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("chat_session_course_idx").on(t.courseId)],
).enableRLS();

export type Citation = {
  ref: number;
  chunkId: string;
  documentId: string;
  documentTitle: string;
  page: number;
};

export const message = pgTable(
  "message",
  {
    id: id(),
    sessionId: uuid()
      .notNull()
      .references(() => chatSession.id, { onDelete: "cascade" }),
    role: messageRole().notNull(),
    content: text().notNull(),
    citations: jsonb().$type<Citation[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index("message_session_idx").on(t.sessionId, t.createdAt)],
).enableRLS();

export const usageEvent = pgTable(
  "usage_event",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => profile.id, { onDelete: "cascade" }),
    kind: usageKind().notNull(),
    tokens: integer(),
    createdAt: createdAt(),
  },
  (t) => [index("usage_user_time_idx").on(t.userId, t.kind, t.createdAt)],
).enableRLS();

export type Course = typeof course.$inferSelect;
export type Document = typeof document.$inferSelect;
export type DocumentStatus = (typeof documentStatus.enumValues)[number];
export type UsageKind = (typeof usageKind.enumValues)[number];

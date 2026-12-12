import "server-only";
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UsageKind } from "@/db/schema";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";

const WINDOW_MS = 24 * 60 * 60 * 1000;

/** ประเภทที่ใช้โควต้าร่วมกัน */
const GROUPS: Record<UsageKind, UsageKind[]> = {
  chat: ["chat"],
  upload: ["upload"],
  summary: ["summary", "flashcards", "quiz"],
  flashcards: ["summary", "flashcards", "quiz"],
  quiz: ["summary", "flashcards", "quiz"],
};

const LABELS: Record<UsageKind, string> = {
  chat: "ส่งข้อความ",
  upload: "อัปโหลดไฟล์",
  summary: "สร้างเนื้อหา",
  flashcards: "สร้างเนื้อหา",
  quiz: "สร้างเนื้อหา",
};

async function limitFor(userId: string, kind: UsageKind): Promise<number> {
  const e = env();
  if (kind === "chat") {
    const [p] = await db()
      .select({ isDemo: schema.profile.isDemo })
      .from(schema.profile)
      .where(eq(schema.profile.id, userId))
      .limit(1);
    return p?.isDemo ? e.DEMO_DAILY_MESSAGE_LIMIT : e.DAILY_MESSAGE_LIMIT;
  }
  if (kind === "upload") return e.DAILY_UPLOAD_LIMIT;
  return e.DAILY_GENERATION_LIMIT;
}

/** โยน 429 ถ้าใช้ครบโควต้าใน 24 ชั่วโมงที่ผ่านมา */
export async function enforceDailyLimit(userId: string, kind: UsageKind) {
  const since = new Date(Date.now() - WINDOW_MS);
  const [{ used }] = await db()
    .select({ used: count() })
    .from(schema.usageEvent)
    .where(
      and(
        eq(schema.usageEvent.userId, userId),
        inArray(schema.usageEvent.kind, GROUPS[kind]),
        gt(schema.usageEvent.createdAt, since),
      ),
    );
  const limit = await limitFor(userId, kind);
  if (used >= limit) {
    throw new HttpError(429, `${LABELS[kind]}ครบ ${limit} ครั้งใน 24 ชั่วโมงแล้ว ลองใหม่ภายหลัง`);
  }
}

export async function recordUsage(userId: string, kind: UsageKind, tokens?: number) {
  await db().insert(schema.usageEvent).values({ userId, kind, tokens });
}

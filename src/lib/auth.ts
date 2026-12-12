import "server-only";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { HttpError, notFound, uuidParam } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";

/** id ของผู้ใช้ที่ล็อกอิน หรือ null (ตรวจลายเซ็น JWT ด้วย getClaims) */
export async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error) return null;
  return data?.claims?.sub ?? null;
}

/** ใช้ใน route handler: ไม่ล็อกอิน → 401 */
export async function requireUserId(): Promise<string> {
  const userId = await getUserId();
  if (!userId) throw new HttpError(401, "กรุณาเข้าสู่ระบบ");
  return userId;
}

/** ใช้ในหน้าเว็บ: ไม่ล็อกอิน → ไปหน้า login */
export async function requirePageUserId(): Promise<string> {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  return userId;
}

// ตรวจความเป็นเจ้าของ: ถ้าไม่ใช่ของผู้ใช้คนนี้ตอบ 404 (ไม่ใช่ 403) เพื่อไม่บอกว่ามีข้อมูลนี้อยู่

export async function assertCourseOwner(courseId: string, userId: string) {
  if (!uuidParam.safeParse(courseId).success) throw notFound("วิชา");
  const [row] = await db()
    .select()
    .from(schema.course)
    .where(and(eq(schema.course.id, courseId), eq(schema.course.userId, userId)))
    .limit(1);
  if (!row) throw notFound("วิชา");
  return row;
}

export async function assertDocumentOwner(documentId: string, userId: string) {
  if (!uuidParam.safeParse(documentId).success) throw notFound("เอกสาร");
  const [row] = await db()
    .select()
    .from(schema.document)
    .where(and(eq(schema.document.id, documentId), eq(schema.document.userId, userId)))
    .limit(1);
  if (!row) throw notFound("เอกสาร");
  return row;
}

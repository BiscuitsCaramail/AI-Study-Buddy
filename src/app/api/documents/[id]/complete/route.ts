import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { assertDocumentOwner, requireUserId } from "@/lib/auth";
import { PDF_MIME } from "@/lib/documents";
import { env } from "@/lib/env";
import { HttpError, route } from "@/lib/http";
import { documentsBucket } from "@/lib/supabase/admin";

/**
 * ขั้นที่ 2 ของการอัปโหลด: browser แจ้งว่าอัปโหลดเสร็จ
 * ตรวจว่าไฟล์อยู่ใน Storage จริงและถูกต้อง แล้วเปลี่ยนสถานะเป็น processing
 */
export const POST = route(async (_req, ctx: RouteContext<"/api/documents/[id]/complete">) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  const doc = await assertDocumentOwner(id, userId);

  if (doc.status !== "uploading") {
    return Response.json({ document: doc });
  }

  const { data: info, error } = await documentsBucket().info(doc.storagePath);
  if (error || !info) {
    throw new HttpError(409, "ยังไม่พบไฟล์ที่อัปโหลด ลองอัปโหลดใหม่อีกครั้ง");
  }

  const maxBytes = env().MAX_FILE_SIZE_MB * 1024 * 1024;
  const problem =
    info.contentType && info.contentType !== PDF_MIME
      ? "ไฟล์ไม่ใช่ PDF"
      : info.size !== undefined && info.size > maxBytes
        ? `ไฟล์ใหญ่เกิน ${env().MAX_FILE_SIZE_MB}MB`
        : null;

  if (problem) {
    await documentsBucket().remove([doc.storagePath]);
    const [failed] = await db()
      .update(schema.document)
      .set({ status: "failed", errorMessage: problem })
      .where(eq(schema.document.id, id))
      .returning();
    return Response.json({ document: failed }, { status: 422 });
  }

  const [updated] = await db()
    .update(schema.document)
    .set({ status: "processing", fileSize: info.size ?? doc.fileSize })
    .where(and(eq(schema.document.id, id), eq(schema.document.status, "uploading")))
    .returning();

  // TODO (สัปดาห์ 2): ส่ง event "document/uploaded" ให้ Inngest เริ่ม ingestion job

  return Response.json({ document: updated ?? doc });
});

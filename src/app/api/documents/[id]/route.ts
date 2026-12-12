import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { assertDocumentOwner, requireUserId } from "@/lib/auth";
import { route } from "@/lib/http";
import { documentsBucket } from "@/lib/supabase/admin";

/** ลบไฟล์ใน Storage และแถวในฐานข้อมูล (chunk / summary / flashcard ลบตามด้วย cascade) */
export const DELETE = route(async (_req, ctx: RouteContext<"/api/documents/[id]">) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  const doc = await assertDocumentOwner(id, userId);

  const { error } = await documentsBucket().remove([doc.storagePath]);
  if (error) console.error("ลบไฟล์ใน Storage ไม่สำเร็จ", error);

  await db().delete(schema.document).where(eq(schema.document.id, id));
  return new Response(null, { status: 204 });
});

import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { assertCourseOwner, requireUserId } from "@/lib/auth";
import { updateCourseSchema } from "@/lib/courses";
import { parseBody, route } from "@/lib/http";
import { documentsBucket } from "@/lib/supabase/admin";

type Ctx = RouteContext<"/api/courses/[id]">;

export const PATCH = route(async (req, ctx: Ctx) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  await assertCourseOwner(id, userId);
  const input = await parseBody(req, updateCourseSchema);
  const [course] = await db()
    .update(schema.course)
    .set(input)
    .where(eq(schema.course.id, id))
    .returning();
  return Response.json({ course });
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  await assertCourseOwner(id, userId);

  // ลบไฟล์ใน Storage ก่อน แล้วค่อยลบแถว (document/chunk/quiz ฯลฯ ลบตามด้วย cascade)
  const docs = await db()
    .select({ storagePath: schema.document.storagePath })
    .from(schema.document)
    .where(eq(schema.document.courseId, id));
  if (docs.length > 0) {
    const { error } = await documentsBucket().remove(docs.map((d) => d.storagePath));
    if (error) console.error("ลบไฟล์ใน Storage ไม่สำเร็จ", error);
  }

  await db().delete(schema.course).where(eq(schema.course.id, id));
  return new Response(null, { status: 204 });
});

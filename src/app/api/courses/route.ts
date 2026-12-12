import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUserId } from "@/lib/auth";
import { createCourseSchema } from "@/lib/courses";
import { parseBody, route } from "@/lib/http";

export const GET = route(async () => {
  const userId = await requireUserId();
  const courses = await db()
    .select()
    .from(schema.course)
    .where(eq(schema.course.userId, userId))
    .orderBy(desc(schema.course.createdAt));
  return Response.json({ courses });
});

export const POST = route(async (req) => {
  const userId = await requireUserId();
  const input = await parseBody(req, createCourseSchema);
  const [course] = await db()
    .insert(schema.course)
    .values({ userId, name: input.name, color: input.color })
    .returning();
  return Response.json({ course }, { status: 201 });
});

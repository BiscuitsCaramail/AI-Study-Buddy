import { db, schema } from "@/db";
import { assertCourseOwner, requireUserId } from "@/lib/auth";
import {
  storagePathFor,
  titleFromFileName,
  uploadRequestSchema,
  type UploadUrlResponse,
} from "@/lib/documents";
import { env } from "@/lib/env";
import { HttpError, parseBody, route } from "@/lib/http";
import { enforceDailyLimit, recordUsage } from "@/lib/rate-limit";
import { documentsBucket } from "@/lib/supabase/admin";

/**
 * ขั้นที่ 1 ของการอัปโหลด: ตรวจสิทธิ์และโควต้า สร้าง Document (status = uploading)
 * แล้วคืน token ให้ browser อัปโหลดไฟล์ตรงไป Supabase Storage (ไม่ผ่าน Vercel)
 */
export const POST = route(async (req) => {
  const userId = await requireUserId();
  const input = await parseBody(req, uploadRequestSchema(env().MAX_FILE_SIZE_MB));
  await assertCourseOwner(input.courseId, userId);
  await enforceDailyLimit(userId, "upload");

  const documentId = crypto.randomUUID();
  const storagePath = storagePathFor(userId, documentId);

  const { data, error } = await documentsBucket().createSignedUploadUrl(storagePath);
  if (error || !data) {
    console.error("สร้าง signed upload URL ไม่สำเร็จ", error);
    throw new HttpError(502, "เตรียมการอัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง");
  }

  await db().insert(schema.document).values({
    id: documentId,
    courseId: input.courseId,
    userId,
    title: titleFromFileName(input.fileName),
    storagePath,
    fileSize: input.fileSize,
    status: "uploading",
  });
  await recordUsage(userId, "upload");

  const body: UploadUrlResponse = {
    documentId,
    bucket: env().SUPABASE_STORAGE_BUCKET,
    path: data.path,
    token: data.token,
  };
  return Response.json(body, { status: 201 });
});


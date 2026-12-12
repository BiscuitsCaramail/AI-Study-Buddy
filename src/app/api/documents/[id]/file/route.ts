import { assertDocumentOwner, requireUserId } from "@/lib/auth";
import { HttpError, route } from "@/lib/http";
import { documentsBucket } from "@/lib/supabase/admin";

const EXPIRES_IN_SECONDS = 10 * 60;

/** คืน signed URL อายุสั้นสำหรับเปิดดู PDF (bucket เป็น private) */
export const GET = route(async (_req, ctx: RouteContext<"/api/documents/[id]/file">) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  const doc = await assertDocumentOwner(id, userId);
  if (doc.status === "uploading") throw new HttpError(409, "ไฟล์ยังอัปโหลดไม่เสร็จ");

  const { data, error } = await documentsBucket().createSignedUrl(
    doc.storagePath,
    EXPIRES_IN_SECONDS,
  );
  if (error || !data) throw new HttpError(502, "เปิดไฟล์ไม่สำเร็จ");
  return Response.json({ url: data.signedUrl, expiresIn: EXPIRES_IN_SECONDS });
});

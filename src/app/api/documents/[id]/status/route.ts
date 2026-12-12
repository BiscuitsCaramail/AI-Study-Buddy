import { assertDocumentOwner, requireUserId } from "@/lib/auth";
import { route } from "@/lib/http";

export const GET = route(async (_req, ctx: RouteContext<"/api/documents/[id]/status">) => {
  const userId = await requireUserId();
  const { id } = await ctx.params;
  const doc = await assertDocumentOwner(id, userId);
  return Response.json({
    id: doc.id,
    status: doc.status,
    errorMessage: doc.errorMessage,
    pageCount: doc.pageCount,
  });
});

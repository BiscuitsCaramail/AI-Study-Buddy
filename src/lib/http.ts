import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (what = "ข้อมูล") => new HttpError(404, `ไม่พบ${what}`);

/**
 * ห่อ route handler ให้แปลง error เป็น JSON response แบบเดียวกันทั้งแอป
 * { error: string } พร้อม status code ที่เหมาะสม
 */
export function route<Ctx>(handler: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return Response.json({ error: err.message }, { status: err.status });
      }
      if (err instanceof z.ZodError) {
        return Response.json(
          { error: err.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง", issues: err.issues },
          { status: 400 },
        );
      }
      console.error(err);
      return Response.json({ error: "เกิดข้อผิดพลาดในระบบ" }, { status: 500 });
    }
  };
}

/** อ่าน JSON body แล้วตรวจด้วย schema */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "รูปแบบข้อมูลไม่ถูกต้อง (ต้องเป็น JSON)");
  }
  return schema.parse(body);
}

export const uuidParam = z.uuid({ message: "รหัสไม่ถูกต้อง" });

import "server-only";
import { z } from "zod";

const int = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default("documents"),

  DAILY_MESSAGE_LIMIT: int(50),
  DAILY_UPLOAD_LIMIT: int(10),
  DAILY_GENERATION_LIMIT: int(20),
  DEMO_DAILY_MESSAGE_LIMIT: int(10),
  MAX_FILE_SIZE_MB: int(20),
  MAX_PAGES: int(150),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** อ่านและตรวจ env ครั้งแรกที่เรียก (ไม่ตรวจตอน build) */
export function env(): Env {
  if (cached) return cached;
  // ค่าว่างใน .env ให้ถือว่าไม่ได้ตั้ง เพื่อให้ default ทำงาน
  const raw = Object.fromEntries(
    Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ""),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Environment variables ไม่ถูกต้องหรือขาด: ${missing} (ดู .env.example)`);
  }
  cached = parsed.data;
  return cached;
}

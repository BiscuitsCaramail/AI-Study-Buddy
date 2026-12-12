import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

function createDb() {
  // prepare: false — Supabase transaction pooler ไม่รองรับ prepared statements
  const client = postgres(env().DATABASE_URL, { prepare: false, max: 5 });
  return drizzle({ client, schema, casing: "snake_case" });
}

type Db = ReturnType<typeof createDb>;

// เก็บ instance ไว้ใน globalThis กัน hot reload ตอน dev เปิด connection ซ้ำ
const globalForDb = globalThis as unknown as { db?: Db };

export function db(): Db {
  globalForDb.db ??= createDb();
  return globalForDb.db;
}

export { schema };

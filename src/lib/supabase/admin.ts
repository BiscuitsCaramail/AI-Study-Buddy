import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let admin: ReturnType<typeof createClient> | undefined;

/** Client ที่ใช้ service role — ข้าม RLS ทั้งหมด ใช้ฝั่ง server หลังตรวจสิทธิ์แล้วเท่านั้น */
function adminClient() {
  admin ??= createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export function documentsBucket() {
  return adminClient().storage.from(env().SUPABASE_STORAGE_BUCKET);
}

"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string; email?: string };

const credentials = z.object({
  intent: z.enum(["signin", "signup"]),
  email: z.email({ message: "อีเมลไม่ถูกต้อง" }),
  password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร"),
});

const ERRORS: Record<string, string> = {
  invalid_credentials: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  email_not_confirmed: "กรุณายืนยันอีเมลก่อน (ดูลิงก์ในกล่องจดหมาย)",
  user_already_exists: "อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน",
  weak_password: "รหัสผ่านง่ายเกินไป",
  over_email_send_rate_limit: "ส่งอีเมลบ่อยเกินไป รอสักครู่แล้วลองใหม่",
  over_request_rate_limit: "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่",
};

export async function authenticate(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message, email };
  }

  const supabase = await createClient();
  const { intent, password } = parsed.data;

  if (intent === "signin") {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: ERRORS[error.code ?? ""] ?? error.message, email };
    redirect("/courses");
  }

  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=/courses` },
  });
  if (error) return { error: ERRORS[error.code ?? ""] ?? error.message, email };

  // ถ้าปิด "Confirm email" ใน Supabase จะได้ session ทันที
  if (data.session) redirect("/courses");
  return { message: "สมัครสำเร็จ กรุณากดลิงก์ยืนยันในอีเมลของคุณ", email };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

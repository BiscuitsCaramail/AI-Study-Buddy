import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

const ERRORS: Record<string, string> = {
  confirm_failed: "ลิงก์ยืนยันไม่ถูกต้องหรือหมดอายุแล้ว ลองเข้าสู่ระบบหรือสมัครใหม่",
};

/** อ่าน ?error= จาก URL (ข้อมูลตอน request จึงต้องอยู่ใน Suspense) */
async function LoginFormFromParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  const initialError = typeof error === "string" ? ERRORS[error] : undefined;
  return <LoginForm initialError={initialError} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">📚 AI Study Buddy</CardTitle>
          <CardDescription>
            อัปโหลดเลคเชอร์ แล้วให้ AI ช่วยสรุป ออกข้อสอบ และตอบคำถามจากเนื้อหา
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<LoginForm />}>
            <LoginFormFromParams searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

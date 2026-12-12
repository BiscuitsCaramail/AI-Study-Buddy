import { eq } from "drizzle-orm";
import { LogOutIcon } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { db, schema } from "@/db";
import { getUserId } from "@/lib/auth";
import { signOut } from "../(auth)/login/actions";

// การกันหน้าที่ต้องล็อกอินทำใน proxy.ts และในแต่ละหน้า (requirePageUserId)
// layout จึงไม่ต้องอ่าน session และ render ส่วนหัวได้ทันที

async function UserName() {
  const userId = await getUserId();
  if (!userId) return null;
  const [profile] = await db()
    .select({ name: schema.profile.name })
    .from(schema.profile)
    .where(eq(schema.profile.id, userId))
    .limit(1);
  if (!profile?.name) return null;
  return <span className="hidden text-sm text-muted-foreground sm:inline">{profile.name}</span>;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link href="/courses" className="font-semibold">
            📚 AI Study Buddy
          </Link>
          <div className="flex items-center gap-2">
            <Suspense>
              <UserName />
            </Suspense>
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOutIcon />
                ออกจากระบบ
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}

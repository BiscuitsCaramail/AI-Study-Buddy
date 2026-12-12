import { count, desc, eq } from "drizzle-orm";
import { BookOpenIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CourseFormDialog } from "@/components/course/course-form-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db, schema } from "@/db";
import { requirePageUserId } from "@/lib/auth";
import { courseColorHex } from "@/lib/courses";

export const metadata: Metadata = { title: "วิชาของฉัน" };

export default function CoursesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">วิชาของฉัน</h1>
        <CourseFormDialog
          trigger={
            <Button>
              <PlusIcon />
              สร้างวิชา
            </Button>
          }
        />
      </div>
      <Suspense fallback={<CourseGridSkeleton />}>
        <CourseGrid />
      </Suspense>
    </div>
  );
}

async function CourseGrid() {
  const userId = await requirePageUserId();
  const { course, document } = schema;

  const courses = await db()
    .select({
      id: course.id,
      name: course.name,
      color: course.color,
      documentCount: count(document.id),
    })
    .from(course)
    .leftJoin(document, eq(document.courseId, course.id))
    .where(eq(course.userId, userId))
    .groupBy(course.id)
    .orderBy(desc(course.createdAt));

  if (courses.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
        <BookOpenIcon className="size-10 text-muted-foreground" />
        <p className="font-medium">ยังไม่มีวิชา</p>
        <p className="text-sm text-muted-foreground">
          กด &ldquo;สร้างวิชา&rdquo; แล้วอัปโหลดไฟล์เลคเชอร์ PDF เข้าไปได้เลย
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => (
        <li key={c.id}>
          <Link
            href={`/courses/${c.id}`}
            className="block h-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Card
              className="h-full border-l-4 transition hover:bg-muted/50"
              style={{ borderLeftColor: courseColorHex(c.color) }}
            >
              <CardHeader>
                <CardTitle className="text-base">{c.name}</CardTitle>
                <CardDescription>{c.documentCount} ไฟล์</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CourseGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy aria-label="กำลังโหลด">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-20 rounded-xl" />
      ))}
    </div>
  );
}

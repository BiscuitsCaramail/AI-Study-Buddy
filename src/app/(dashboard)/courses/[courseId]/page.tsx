import { desc, eq } from "drizzle-orm";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseActions } from "@/components/course/course-actions";
import { DocumentList } from "@/components/document/document-list";
import { DocumentUploader } from "@/components/document/document-uploader";
import { Skeleton } from "@/components/ui/skeleton";
import { db, schema } from "@/db";
import { assertCourseOwner, requirePageUserId } from "@/lib/auth";
import { courseColorHex } from "@/lib/courses";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";

type Props = PageProps<"/courses/[courseId]">;

// ฟีเจอร์ที่จะเปิดในสัปดาห์ถัดไป
const UPCOMING = ["แชท", "แฟลชการ์ด", "ข้อสอบ"];

export default function CoursePage({ params }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/courses"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon className="size-4" />
        วิชาทั้งหมด
      </Link>
      <Suspense fallback={<CourseSkeleton />}>
        <CourseContent params={params} />
      </Suspense>
    </div>
  );
}

async function CourseContent({ params }: { params: Props["params"] }) {
  const { courseId } = await params;
  const userId = await requirePageUserId();

  let course;
  try {
    course = await assertCourseOwner(courseId, userId);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }

  const documents = await db()
    .select({
      id: schema.document.id,
      title: schema.document.title,
      fileSize: schema.document.fileSize,
      pageCount: schema.document.pageCount,
      status: schema.document.status,
      errorMessage: schema.document.errorMessage,
      createdAt: schema.document.createdAt,
    })
    .from(schema.document)
    .where(eq(schema.document.courseId, course.id))
    .orderBy(desc(schema.document.createdAt));

  return (
    <>
      <title>{`${course.name} · AI Study Buddy`}</title>
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="size-3 shrink-0 rounded-full"
            style={{ backgroundColor: courseColorHex(course.color) }}
            aria-hidden
          />
          <h1 className="truncate text-2xl font-semibold">{course.name}</h1>
        </div>
        <CourseActions course={{ id: course.id, name: course.name, color: course.color }} />
      </div>

      <nav aria-label="เมนูวิชา" className="flex gap-1 overflow-x-auto border-b">
        <span
          className="border-b-2 border-foreground px-3 py-2 text-sm font-medium"
          aria-current="page"
        >
          เอกสาร
        </span>
        {UPCOMING.map((label) => (
          <span
            key={label}
            className="cursor-not-allowed px-3 py-2 text-sm whitespace-nowrap text-muted-foreground/60"
            title="เร็วๆ นี้"
          >
            {label}
          </span>
        ))}
      </nav>

      <DocumentUploader courseId={course.id} maxFileSizeMb={env().MAX_FILE_SIZE_MB} />
      <DocumentList
        documents={documents.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() }))}
      />
    </>
  );
}

function CourseSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="กำลังโหลด">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-16 w-full rounded-xl" />
    </div>
  );
}

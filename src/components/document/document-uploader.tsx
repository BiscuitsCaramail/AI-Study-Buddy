"use client";

import { FileUpIcon, Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { PDF_MIME, type UploadUrlResponse } from "@/lib/documents";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Props = { courseId: string; maxFileSizeMb: number };

/**
 * อัปโหลด 3 ขั้น: ขอ token จาก API → อัปโหลดตรงไป Supabase Storage → แจ้ง API ว่าเสร็จ
 * ไฟล์ไม่ผ่าน server ของเรา จึงไม่ติดขนาด body ของ Vercel
 */
export function DocumentUploader({ courseId, maxFileSizeMb }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);

  function validate(file: File): string | null {
    const isPdf = file.type === PDF_MIME || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) return `${file.name}: รองรับเฉพาะไฟล์ PDF`;
    if (file.size > maxFileSizeMb * 1024 * 1024)
      return `${file.name}: ไฟล์ต้องมีขนาดไม่เกิน ${maxFileSizeMb}MB`;
    if (file.size === 0) return `${file.name}: ไฟล์ว่างเปล่า`;
    return null;
  }

  async function uploadOne(file: File) {
    const target = await apiFetch<UploadUrlResponse>("/api/documents/upload-url", {
      method: "POST",
      body: JSON.stringify({
        courseId,
        fileName: file.name,
        fileSize: file.size,
        contentType: PDF_MIME,
      }),
    });
    router.refresh(); // แสดงแถว "กำลังอัปโหลด" ทันที

    const { error } = await createClient()
      .storage.from(target.bucket)
      .uploadToSignedUrl(target.path, target.token, file, { contentType: PDF_MIME });

    if (error) {
      // อัปโหลดไม่สำเร็จ: ลบแถวที่สร้างไว้ทิ้ง
      await apiFetch(`/api/documents/${target.documentId}`, { method: "DELETE" }).catch(() => {});
      throw new Error(`${file.name}: อัปโหลดไม่สำเร็จ (${error.message})`);
    }

    await apiFetch(`/api/documents/${target.documentId}/complete`, { method: "POST" });
  }

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0 || current) return;

    for (const file of list) {
      const problem = validate(file);
      if (problem) {
        toast.error(problem);
        continue;
      }
      setCurrent(file.name);
      try {
        await uploadOne(file);
        toast.success(`อัปโหลด ${file.name} แล้ว`);
      } catch (err) {
        toast.error(errorMessage(err));
      }
      router.refresh();
    }
    setCurrent(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const busy = current !== null;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!busy) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "relative flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition",
        dragging ? "border-primary bg-primary/5" : "border-border",
        busy && "opacity-80",
      )}
    >
      {busy ? (
        <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
      ) : (
        <FileUpIcon className="size-8 text-muted-foreground" />
      )}
      <div className="flex flex-col gap-1">
        <p className="font-medium">
          {busy ? `กำลังอัปโหลด ${current}…` : "ลากไฟล์ PDF มาวางที่นี่"}
        </p>
        <p className="text-sm text-muted-foreground">ไฟล์ละไม่เกิน {maxFileSizeMb}MB</p>
      </div>
      <label
        className={cn(
          "cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/80 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          busy && "pointer-events-none opacity-50",
        )}
      >
        เลือกไฟล์
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={(e) => e.target.files && void handleFiles(e.target.files)}
        />
      </label>
    </div>
  );
}

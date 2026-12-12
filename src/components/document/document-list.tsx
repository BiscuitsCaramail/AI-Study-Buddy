"use client";

import { ExternalLinkIcon, FileTextIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DocumentStatus } from "@/db/schema";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { formatFileSize } from "@/lib/documents";

export type DocumentRow = {
  id: string;
  title: string;
  fileSize: number;
  pageCount: number | null;
  status: DocumentStatus;
  errorMessage: string | null;
  createdAt: string;
};

const STATUS: Record<DocumentStatus, { label: string; variant: "secondary" | "outline" | "destructive" | "default" }> = {
  uploading: { label: "กำลังอัปโหลด", variant: "outline" },
  processing: { label: "กำลังประมวลผล", variant: "secondary" },
  ready: { label: "พร้อมใช้", variant: "default" },
  failed: { label: "ไม่สำเร็จ", variant: "destructive" },
};

const POLL_MS = 5000;

const dateFormat = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeZone: "Asia/Bangkok", // ค่าคงที่ กัน server กับ browser แสดงต่างกัน
});

export function DocumentList({ documents }: { documents: DocumentRow[] }) {
  const router = useRouter();
  const [toDelete, setToDelete] = useState<DocumentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // เช็คสถานะไฟล์ที่กำลังประมวลผลเป็นระยะ เปลี่ยนเมื่อไหร่ค่อยโหลดหน้าใหม่
  const pending = documents.filter((d) => d.status === "processing");
  const pendingKey = pending.map((d) => d.id).join(",");
  useEffect(() => {
    if (!pendingKey) return;
    const ids = pendingKey.split(",");
    const timer = setInterval(async () => {
      try {
        const statuses = await Promise.all(
          ids.map((id) => apiFetch<{ status: DocumentStatus }>(`/api/documents/${id}/status`)),
        );
        if (statuses.some((s) => s.status !== "processing")) router.refresh();
      } catch {
        // ลองใหม่รอบถัดไป
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [pendingKey, router]);

  async function openFile(doc: DocumentRow) {
    // เปิดแท็บก่อน await กัน popup blocker
    const tab = window.open("", "_blank");
    try {
      const { url } = await apiFetch<{ url: string }>(`/api/documents/${doc.id}/file`);
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
    } catch (err) {
      tab?.close();
      toast.error(errorMessage(err));
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/documents/${toDelete.id}`, { method: "DELETE" });
      toast.success(`ลบ ${toDelete.title} แล้ว`);
      setToDelete(null);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  if (documents.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        ยังไม่มีไฟล์ในวิชานี้
      </p>
    );
  }

  return (
    <>
      <ul className="divide-y rounded-xl border">
        {documents.map((doc) => {
          const status = STATUS[doc.status];
          return (
            <li key={doc.id} className="flex items-center gap-3 px-4 py-3">
              <FileTextIcon className="size-5 shrink-0 text-muted-foreground" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate font-medium" title={doc.title}>
                  {doc.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(doc.fileSize)}
                  {doc.pageCount !== null && ` · ${doc.pageCount} หน้า`}
                  {` · ${dateFormat.format(new Date(doc.createdAt))}`}
                </p>
                {doc.status === "failed" && doc.errorMessage && (
                  <p className="text-xs text-destructive">{doc.errorMessage}</p>
                )}
              </div>
              <Badge variant={status.variant} className="shrink-0">
                {status.label}
              </Badge>
              <div className="flex shrink-0 items-center">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`เปิด ${doc.title}`}
                  disabled={doc.status === "uploading"}
                  onClick={() => void openFile(doc)}
                >
                  <ExternalLinkIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`ลบ ${doc.title}`}
                  onClick={() => setToDelete(doc)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ลบ &ldquo;{toDelete?.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              ไฟล์ สรุป และแฟลชการ์ดที่สร้างจากไฟล์นี้จะถูกลบถาวร
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting ? "กำลังลบ…" : "ลบไฟล์"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

"use client";

import { CheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactElement } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { COURSE_COLORS, type CourseColor } from "@/lib/courses";

type Props = {
  /** ไม่ส่ง = สร้างวิชาใหม่ */
  course?: { id: string; name: string; color: string };
  /** ปุ่มที่ใช้เปิด dialog (โหมดสร้าง) */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function CourseFormDialog({ course, trigger, open, onOpenChange }: Props) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const [name, setName] = useState(course?.name ?? "");
  const [color, setColor] = useState<CourseColor>((course?.color as CourseColor) ?? "indigo");
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(course);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (course) {
        await apiFetch(`/api/courses/${course.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name, color }),
        });
        toast.success("บันทึกแล้ว");
      } else {
        const { course: created } = await apiFetch<{ course: { id: string } }>("/api/courses", {
          method: "POST",
          body: JSON.stringify({ name, color }),
        });
        setName("");
        router.push(`/courses/${created.id}`);
      }
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{isEdit ? "แก้ไขวิชา" : "สร้างวิชาใหม่"}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <Label htmlFor="course-name">ชื่อวิชา</Label>
            <Input
              id="course-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น ระบบปฏิบัติการ"
              maxLength={100}
              required
              autoFocus
            />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">สี</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.entries(COURSE_COLORS) as [CourseColor, string][]).map(([key, hex]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={color === key}
                  onClick={() => setColor(key)}
                  className="flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:ring-2 aria-pressed:ring-foreground"
                  style={{ backgroundColor: hex }}
                >
                  {color === key && <CheckIcon className="size-4 text-white" />}
                </button>
              ))}
            </div>
          </fieldset>

          <DialogFooter>
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving ? "กำลังบันทึก…" : isEdit ? "บันทึก" : "สร้างวิชา"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

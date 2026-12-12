import { z } from "zod";

export const PDF_MIME = "application/pdf";

/** ตรวจข้อมูลไฟล์ก่อนออก signed upload URL (ขนาดสูงสุดส่งมาจาก env) */
export function uploadRequestSchema(maxFileSizeMb: number) {
  return z.object({
    courseId: z.uuid({ message: "รหัสวิชาไม่ถูกต้อง" }),
    fileName: z
      .string()
      .trim()
      .min(1, "ไม่มีชื่อไฟล์")
      .max(255, "ชื่อไฟล์ยาวเกินไป")
      .refine((n) => n.toLowerCase().endsWith(".pdf"), "รองรับเฉพาะไฟล์ PDF"),
    fileSize: z
      .number()
      .int()
      .positive("ไฟล์ว่างเปล่า")
      .max(maxFileSizeMb * 1024 * 1024, `ไฟล์ต้องมีขนาดไม่เกิน ${maxFileSizeMb}MB`),
    contentType: z.literal(PDF_MIME, { message: "รองรับเฉพาะไฟล์ PDF" }),
  });
}

/** ชื่อเอกสารที่แสดง: ตัด .pdf ออก */
export function titleFromFileName(fileName: string): string {
  const title = fileName.trim().replace(/\.pdf$/i, "").trim();
  return title || "เอกสารไม่มีชื่อ";
}

/**
 * path ใน Storage ไม่ใช้ชื่อไฟล์ของผู้ใช้ (กันอักขระแปลกและ path traversal)
 * ขึ้นต้นด้วย userId เผื่อเพิ่ม storage policy รายผู้ใช้ภายหลัง
 */
export function storagePathFor(userId: string, documentId: string): string {
  return `${userId}/${documentId}.pdf`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export type UploadUrlResponse = {
  documentId: string;
  bucket: string;
  path: string;
  token: string;
};

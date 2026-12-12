import { describe, expect, it } from "vitest";
import {
  formatFileSize,
  storagePathFor,
  titleFromFileName,
  uploadRequestSchema,
} from "@/lib/documents";

const courseId = "6f1c2a1e-8a4b-4c3d-9e2f-1a2b3c4d5e6f";
const valid = { courseId, fileName: "บทที่ 1.pdf", fileSize: 1024, contentType: "application/pdf" };
const schema = uploadRequestSchema(20);

describe("uploadRequestSchema", () => {
  it("รับไฟล์ PDF ที่ถูกต้อง", () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  it("ปฏิเสธไฟล์ที่ไม่ใช่ PDF", () => {
    expect(schema.safeParse({ ...valid, fileName: "notes.docx" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, contentType: "image/png" }).success).toBe(false);
  });

  it("ปฏิเสธไฟล์ที่ใหญ่เกินกำหนด", () => {
    const tooBig = { ...valid, fileSize: 20 * 1024 * 1024 + 1 };
    const result = schema.safeParse(tooBig);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain("20MB");
  });

  it("ปฏิเสธไฟล์ว่างและรหัสวิชาผิดรูปแบบ", () => {
    expect(schema.safeParse({ ...valid, fileSize: 0 }).success).toBe(false);
    expect(schema.safeParse({ ...valid, courseId: "abc" }).success).toBe(false);
  });
});

describe("titleFromFileName", () => {
  it("ตัดนามสกุล .pdf ออก (ไม่สนตัวพิมพ์)", () => {
    expect(titleFromFileName("Lecture 3.PDF")).toBe("Lecture 3");
    expect(titleFromFileName("  บทที่ 2 การจัดการหน่วยความจำ.pdf ")).toBe(
      "บทที่ 2 การจัดการหน่วยความจำ",
    );
  });

  it("มีชื่อสำรองเมื่อเหลือแต่นามสกุล", () => {
    expect(titleFromFileName(".pdf")).toBe("เอกสารไม่มีชื่อ");
  });
});

describe("storagePathFor", () => {
  it("ไม่ใช้ชื่อไฟล์ของผู้ใช้ใน path", () => {
    expect(storagePathFor("user-1", "doc-1")).toBe("user-1/doc-1.pdf");
  });
});

describe("formatFileSize", () => {
  it("แสดงหน่วยที่เหมาะสม", () => {
    expect(formatFileSize(500)).toBe("500 B");
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(5.5 * 1024 * 1024)).toBe("5.5 MB");
  });
});

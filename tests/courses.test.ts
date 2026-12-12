import { describe, expect, it } from "vitest";
import { courseColorHex, createCourseSchema, updateCourseSchema } from "@/lib/courses";

describe("createCourseSchema", () => {
  it("ตัดช่องว่างและใช้สี indigo เป็นค่าเริ่มต้น", () => {
    expect(createCourseSchema.parse({ name: "  ระบบปฏิบัติการ  " })).toEqual({
      name: "ระบบปฏิบัติการ",
      color: "indigo",
    });
  });

  it("ปฏิเสธชื่อว่างและสีที่ไม่มีในรายการ", () => {
    expect(createCourseSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createCourseSchema.safeParse({ name: "OS", color: "#000" }).success).toBe(false);
  });
});

describe("updateCourseSchema", () => {
  it("ต้องมีอย่างน้อยหนึ่งฟิลด์", () => {
    expect(updateCourseSchema.safeParse({}).success).toBe(false);
    expect(updateCourseSchema.safeParse({ color: "red" }).success).toBe(true);
  });
});

describe("courseColorHex", () => {
  it("สีที่ไม่รู้จักใช้ slate แทน", () => {
    expect(courseColorHex("red")).toBe("#ef4444");
    expect(courseColorHex("unknown")).toBe("#64748b");
  });
});

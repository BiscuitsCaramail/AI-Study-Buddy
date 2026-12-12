import { z } from "zod";

/** สีของวิชา เก็บเป็น key ในฐานข้อมูล แสดงผลด้วยค่า hex */
export const COURSE_COLORS = {
  slate: "#64748b",
  red: "#ef4444",
  orange: "#f97316",
  amber: "#f59e0b",
  emerald: "#10b981",
  teal: "#14b8a6",
  sky: "#0ea5e9",
  indigo: "#6366f1",
  violet: "#8b5cf6",
  pink: "#ec4899",
} as const;

export type CourseColor = keyof typeof COURSE_COLORS;
export const COURSE_COLOR_KEYS = Object.keys(COURSE_COLORS) as [CourseColor, ...CourseColor[]];

export function courseColorHex(color: string): string {
  return COURSE_COLORS[color as CourseColor] ?? COURSE_COLORS.slate;
}

const name = z
  .string()
  .trim()
  .min(1, "กรุณาใส่ชื่อวิชา")
  .max(100, "ชื่อวิชายาวเกิน 100 ตัวอักษร");
const color = z.enum(COURSE_COLOR_KEYS, { message: "สีไม่ถูกต้อง" });

export const createCourseSchema = z.object({ name, color: color.default("indigo") });

export const updateCourseSchema = z
  .object({ name: name.optional(), color: color.optional() })
  .refine((v) => v.name !== undefined || v.color !== undefined, {
    message: "ไม่มีข้อมูลที่จะแก้ไข",
  });

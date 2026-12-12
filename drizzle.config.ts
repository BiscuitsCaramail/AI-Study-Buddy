import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  // จัดการเฉพาะ schema public ของเรา ไม่ยุ่งกับ auth / storage ของ Supabase
  schemaFilter: ["public"],
  dbCredentials: {
    url: process.env.DATABASE_URL_MIGRATE ?? process.env.DATABASE_URL ?? "",
  },
});

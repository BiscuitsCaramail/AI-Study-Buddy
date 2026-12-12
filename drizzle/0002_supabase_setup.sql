-- 1) สร้าง profile อัตโนมัติเมื่อมีผู้ใช้สมัครใหม่ใน Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profile (id, name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
--> statement-breakpoint
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
--> statement-breakpoint
-- เติม profile ให้ผู้ใช้ที่สมัครไว้ก่อนมี trigger
INSERT INTO public.profile (id, name)
SELECT id, split_part(email, '@', 1) FROM auth.users
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
-- 2) Bucket แบบ private สำหรับไฟล์ PDF (จำกัด 20MB, รับเฉพาะ PDF)
-- ถ้าเปลี่ยน MAX_FILE_SIZE_MB ให้แก้ file_size_limit ใน Supabase Dashboard ด้วย
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('documents', 'documents', false, 20 * 1024 * 1024, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

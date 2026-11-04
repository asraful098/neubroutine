CREATE TABLE public.announcement_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 announcement_id uuid NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
 storage_path text NOT NULL UNIQUE,
 url text NOT NULL,
 filename text NOT NULL,
 mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
 width integer NOT NULL CHECK (width > 0),
 height integer NOT NULL CHECK (height > 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcement_images TO authenticated;
GRANT ALL ON public.announcement_images TO service_role;
ALTER TABLE public.announcement_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers see images of accessible announcements" ON public.announcement_images FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.announcements a WHERE a.id = announcement_id));
CREATE POLICY "Authorized admins manage announcement images" ON public.announcement_images FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.announcements a WHERE a.id = announcement_id AND CASE WHEN a.department_id IS NULL THEN public.is_super_admin(auth.uid()) ELSE public.can_manage_department(auth.uid(), a.department_id) END)) WITH CHECK (storage_path LIKE announcement_id::text || '/%' AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id = announcement_id AND CASE WHEN a.department_id IS NULL THEN public.is_super_admin(auth.uid()) ELSE public.can_manage_department(auth.uid(), a.department_id) END));
CREATE INDEX announcement_images_parent ON public.announcement_images(announcement_id, created_at);
CREATE POLICY "Read accessible announcement objects" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'announcement-images' AND EXISTS (SELECT 1 FROM public.announcement_images i WHERE i.storage_path = name));
CREATE POLICY "Admins upload announcement objects" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'announcement-images' AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp') AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id::text = (storage.foldername(name))[1] AND CASE WHEN a.department_id IS NULL THEN public.is_super_admin(auth.uid()) ELSE public.can_manage_department(auth.uid(), a.department_id) END));
CREATE POLICY "Admins remove announcement objects" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'announcement-images' AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id::text = (storage.foldername(name))[1] AND CASE WHEN a.department_id IS NULL THEN public.is_super_admin(auth.uid()) ELSE public.can_manage_department(auth.uid(), a.department_id) END));
CREATE POLICY "Admins inspect announcement objects" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'announcement-images' AND EXISTS (SELECT 1 FROM public.announcements a WHERE a.id::text = (storage.foldername(name))[1] AND CASE WHEN a.department_id IS NULL THEN public.is_super_admin(auth.uid()) ELSE public.can_manage_department(auth.uid(), a.department_id) END));
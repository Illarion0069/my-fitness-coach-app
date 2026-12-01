DROP POLICY IF EXISTS "Trainers can upload progress photos" ON storage.objects;
DROP POLICY IF EXISTS "Trainers can update progress photos" ON storage.objects;
DROP POLICY IF EXISTS "Trainers can delete progress photos" ON storage.objects;
CREATE POLICY "Trainers can upload progress photos" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'progress-photos' AND public.is_my_client(((storage.foldername(name))[1])::uuid));
CREATE POLICY "Trainers can update progress photos" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'progress-photos' AND public.is_my_client(((storage.foldername(name))[1])::uuid))
WITH CHECK (bucket_id = 'progress-photos' AND public.is_my_client(((storage.foldername(name))[1])::uuid));
CREATE POLICY "Trainers can delete progress photos" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'progress-photos' AND public.is_my_client(((storage.foldername(name))[1])::uuid));
-- Rollback: make bucket public again via storage_update_bucket(progress-photos, public=true), then:
DROP POLICY IF EXISTS "Trainers can upload progress photos" ON storage.objects;
DROP POLICY IF EXISTS "Trainers can update progress photos" ON storage.objects;
DROP POLICY IF EXISTS "Trainers can delete progress photos" ON storage.objects;
CREATE POLICY "Trainers can upload progress photos" ON storage.objects FOR INSERT WITH CHECK ((bucket_id = 'progress-photos') AND has_role(auth.uid(), 'trainer'::app_role));
CREATE POLICY "Trainers can update progress photos" ON storage.objects FOR UPDATE USING ((bucket_id = 'progress-photos') AND has_role(auth.uid(), 'trainer'::app_role));
CREATE POLICY "Trainers can delete progress photos" ON storage.objects FOR DELETE USING ((bucket_id = 'progress-photos') AND has_role(auth.uid(), 'trainer'::app_role));

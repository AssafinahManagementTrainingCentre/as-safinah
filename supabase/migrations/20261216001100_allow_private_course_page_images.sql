update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg']
where id = 'course-materials' and public = false;

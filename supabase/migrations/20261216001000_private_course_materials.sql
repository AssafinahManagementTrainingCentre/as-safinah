insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-materials', 'course-materials', false, 10485760, array['application/pdf']);

-- Students use the authenticated Edge endpoint for every download. This also
-- prevents another permissive Storage policy from enabling signed links here.
create policy course_materials_server_only
on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'course-materials')
with check (bucket_id <> 'course-materials');

/*
# Create chat-files storage bucket

Creates a public storage bucket for chat file attachments (images, documents)
with a 5MB file size limit and appropriate MIME type restrictions.

## Notes
- Bucket is public so file URLs can be embedded in messages
- RLS policies on the bucket control who can upload
- File size and type limits are enforced at the application layer
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-files',
  'chat-files',
  true,
  5242880,
  ARRAY[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf', 'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: authenticated users can upload to their own folder
DROP POLICY IF EXISTS "upload_chat_files" ON storage.objects;
CREATE POLICY "upload_chat_files" ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'chat-files' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "read_chat_files" ON storage.objects;
CREATE POLICY "read_chat_files" ON storage.objects FOR SELECT
  TO authenticated, anon
  USING (bucket_id = 'chat-files');

DROP POLICY IF EXISTS "delete_own_chat_files" ON storage.objects;
CREATE POLICY "delete_own_chat_files" ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'chat-files' AND (storage.foldername(name))[1] = auth.uid()::text);

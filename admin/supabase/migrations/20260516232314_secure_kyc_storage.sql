-- Secure the verification-docs bucket by making it private
-- This overrides the previous public setting in 20260514132845_create_storage_buckets.sql

-- 1. Make the bucket private
UPDATE storage.buckets
SET public = false
WHERE id = 'verification-docs';

-- 2. Drop the insecure public access policy
DROP POLICY IF EXISTS "Public Access verification-docs" ON storage.objects;

-- 3. Create a secure policy that only allows admins and the owner to read documents
-- Note: Admin check matches the logic in our RLS policies for other tables
CREATE POLICY "Admin/Owner access to verification-docs" ON storage.objects
FOR SELECT USING (
  bucket_id = 'verification-docs' 
  AND (
    (auth.jwt() -> 'user_metadata' ->> 'is_admin')::boolean = true
    OR 
    (SELECT (auth.uid() = owner))
  )
);

-- 4. Ensure authenticated users can still upload their own docs
-- (This policy is mostly a refinement of the previous 'Auth Upload' policy)
DROP POLICY IF EXISTS "Auth Upload verification-docs" ON storage.objects;
CREATE POLICY "Authenticated users can upload verification-docs" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'verification-docs' 
  AND auth.role() = 'authenticated'
);

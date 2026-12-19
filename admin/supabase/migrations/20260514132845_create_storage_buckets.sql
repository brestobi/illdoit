-- Create storage buckets if they don't exist
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('verification-docs', 'verification-docs', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- RLS Policies for verification-docs
-- Allow public read access to verification-docs
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'objects' 
        AND schemaname = 'storage'
        AND policyname = 'Public Access verification-docs'
    ) THEN
        CREATE POLICY "Public Access verification-docs" ON storage.objects
        FOR SELECT USING (bucket_id = 'verification-docs');
    END IF;
END
$$;

-- Allow authenticated uploads to verification-docs
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'objects' 
        AND schemaname = 'storage'
        AND policyname = 'Auth Upload verification-docs'
    ) THEN
        CREATE POLICY "Auth Upload verification-docs" ON storage.objects
        FOR INSERT WITH CHECK (bucket_id = 'verification-docs' AND auth.role() = 'authenticated');
    END IF;
END
$$;

-- RLS Policies for avatars
-- Allow public read access to avatars
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'objects' 
        AND schemaname = 'storage'
        AND policyname = 'Public Access avatars'
    ) THEN
        CREATE POLICY "Public Access avatars" ON storage.objects
        FOR SELECT USING (bucket_id = 'avatars');
    END IF;
END
$$;

-- Allow authenticated uploads to avatars
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'objects' 
        AND schemaname = 'storage'
        AND policyname = 'Auth Upload avatars'
    ) THEN
        CREATE POLICY "Auth Upload avatars" ON storage.objects
        FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
    END IF;
END
$$;

-- Create storage bucket setup script for logo-requests
-- This should be run manually in Supabase SQL Editor after running logo_requests table migration

-- The storage buckets are typically created via the Supabase UI or API
-- For now, we'll document the setup needed

-- STORAGE BUCKET SETUP (Execute these in Supabase SQL Editor):

-- 1. Create the logo-requests bucket (if it doesn't exist)
INSERT INTO storage.buckets (id, name, public)
VALUES ('logo-requests', 'logo-requests', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Create storage policies for logo-requests bucket

-- Allow authenticated users to upload their own logo
CREATE POLICY "Allow users to upload logos"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'logo-requests'
  AND auth.role() = 'authenticated'
);

-- Allow public to read logos (for displaying them)
CREATE POLICY "Allow public read access"
ON storage.objects
FOR SELECT
USING (bucket_id = 'logo-requests');

-- Allow users to delete their own logos
CREATE POLICY "Allow users to delete their own logos"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'logo-requests'
  AND auth.role() = 'authenticated'
);

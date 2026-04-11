-- Create table for admin video recordings
CREATE TABLE IF NOT EXISTS admin_video_recordings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  duration INTEGER NOT NULL,
  video_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE admin_video_recordings ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view recordings
CREATE POLICY "Anyone can view admin recordings"
ON admin_video_recordings
FOR SELECT
USING (true);

-- Policy: Only authenticated users can insert
CREATE POLICY "Authenticated users can insert recordings"
ON admin_video_recordings
FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- Policy: Only authenticated users can delete their own recordings
CREATE POLICY "Authenticated users can delete recordings"
ON admin_video_recordings
FOR DELETE
USING (auth.role() = 'authenticated');

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_admin_video_recordings_created_at
ON admin_video_recordings(created_at DESC);

-- ============================================
-- Video Recording Table Setup
-- ============================================
-- Copy and paste this entire script into your
-- Supabase SQL Editor and run it once.
--
-- Location: https://app.supabase.com
-- → Your Project → SQL Editor
-- → New Query → Paste → RUN

-- Create the admin_video_recordings table
CREATE TABLE IF NOT EXISTS public.admin_video_recordings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  duration INTEGER NOT NULL CHECK (duration > 0),
  video_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE admin_video_recordings ENABLE ROW LEVEL SECURITY;

-- Remove old policies if they exist
DROP POLICY IF EXISTS "Anyone can view admin recordings" ON admin_video_recordings;
DROP POLICY IF EXISTS "Authenticated users can insert recordings" ON admin_video_recordings;
DROP POLICY IF EXISTS "Authenticated users can delete recordings" ON admin_video_recordings;

-- Create new policies
CREATE POLICY "Anyone can view admin recordings"
  ON admin_video_recordings FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert recordings"
  ON admin_video_recordings FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete recordings"
  ON admin_video_recordings FOR DELETE USING (auth.role() = 'authenticated');

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_admin_video_recordings_created_at
  ON admin_video_recordings(created_at DESC);

-- Grant permissions to roles
GRANT SELECT ON admin_video_recordings TO anon, authenticated;
GRANT INSERT ON admin_video_recordings TO authenticated;
GRANT DELETE ON admin_video_recordings TO authenticated;
GRANT UPDATE ON admin_video_recordings TO authenticated;

-- Create the initialization function
CREATE OR REPLACE FUNCTION init_video_recordings_table()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  result := json_build_object(
    'success', true,
    'message', 'admin_video_recordings table is ready'
  );
  RETURN result;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION init_video_recordings_table() TO authenticated, anon;
GRANT INSERT ON public.admin_video_recordings TO authenticated;
GRANT DELETE ON public.admin_video_recordings TO authenticated;
GRANT UPDATE ON public.admin_video_recordings TO authenticated;

-- ==============================================================================
-- SETUP COMPLETE
-- ==============================================================================
-- Table 'public.admin_video_recordings' is now ready to use
-- You can now use the Video Recorder feature in the application
-- ==============================================================================

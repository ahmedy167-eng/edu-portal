-- Create a stored procedure that initializes the video table
-- This allows the app to create the table if it doesn't exist

CREATE OR REPLACE FUNCTION create_video_table()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create table if it doesn't exist
  CREATE TABLE IF NOT EXISTS public.admin_video_recordings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    duration INTEGER NOT NULL,
    video_url TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Enable RLS
  ALTER TABLE admin_video_recordings ENABLE ROW LEVEL SECURITY;

  -- Drop existing policies to avoid conflicts
  DROP POLICY IF EXISTS "Anyone can view admin recordings" ON admin_video_recordings;
  DROP POLICY IF EXISTS "Authenticated users can insert recordings" ON admin_video_recordings;
  DROP POLICY IF EXISTS "Authenticated users can delete recordings" ON admin_video_recordings;

  -- Create policies
  CREATE POLICY "Anyone can view admin recordings"
    ON admin_video_recordings
    FOR SELECT
    USING (true);

  CREATE POLICY "Authenticated users can insert recordings"
    ON admin_video_recordings
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

  CREATE POLICY "Authenticated users can delete recordings"
    ON admin_video_recordings
    FOR DELETE
    USING (auth.role() = 'authenticated');

  -- Create index
  CREATE INDEX IF NOT EXISTS idx_admin_video_recordings_created_at
    ON admin_video_recordings(created_at DESC);

  -- Grant permissions
  GRANT SELECT ON admin_video_recordings TO anon, authenticated;
  GRANT INSERT ON admin_video_recordings TO authenticated;
  GRANT DELETE ON admin_video_recordings TO authenticated;
  GRANT UPDATE ON admin_video_recordings TO authenticated;

  RAISE NOTICE 'admin_video_recordings table initialized successfully';
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION create_video_table() TO authenticated, anon;

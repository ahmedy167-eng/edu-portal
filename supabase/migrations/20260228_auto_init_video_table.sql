-- Create a function that can execute SQL (requires superuser or specific role)
-- This function is called by the Edge Function to initialize the video table

CREATE OR REPLACE FUNCTION exec(sql text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  EXECUTE sql;
END;
$$;

-- Create or replace the main table initialization function
CREATE OR REPLACE FUNCTION init_video_recordings_table()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result json;
BEGIN
  -- Create the table if it doesn't exist
  CREATE TABLE IF NOT EXISTS public.admin_video_recordings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    duration INTEGER NOT NULL,
    video_url TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );

  -- Enable Row Level Security
  ALTER TABLE admin_video_recordings ENABLE ROW LEVEL SECURITY;

  -- Drop existing policies (ignore if they don't exist)
  DROP POLICY IF EXISTS "Anyone can view admin recordings" ON admin_video_recordings;
  DROP POLICY IF EXISTS "Authenticated users can insert recordings" ON admin_video_recordings;
  DROP POLICY IF EXISTS "Authenticated users can delete recordings" ON admin_video_recordings;

  -- Create policies
  CREATE POLICY "Anyone can view admin recordings"
    ON admin_video_recordings FOR SELECT USING (true);

  CREATE POLICY "Authenticated users can insert recordings"
    ON admin_video_recordings FOR INSERT WITH CHECK (auth.role() = 'authenticated');

  CREATE POLICY "Authenticated users can delete recordings"
    ON admin_video_recordings FOR DELETE USING (auth.role() = 'authenticated');

  -- Create index if it doesn't exist
  CREATE INDEX IF NOT EXISTS idx_admin_video_recordings_created_at
    ON admin_video_recordings(created_at DESC);

  -- Grant permissions
  GRANT SELECT ON admin_video_recordings TO anon, authenticated;
  GRANT INSERT ON admin_video_recordings TO authenticated;
  GRANT DELETE ON admin_video_recordings TO authenticated;
  GRANT UPDATE ON admin_video_recordings TO authenticated;

  result := json_build_object(
    'success', true,
    'message', 'admin_video_recordings table initialized successfully'
  );

  RETURN result;
END;
$$;

-- Grant execute permissions to the function
GRANT EXECUTE ON FUNCTION init_video_recordings_table() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION exec(text) TO authenticated, anon;

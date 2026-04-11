import { supabase } from '@/integrations/supabase/client';

/**
 * Auto-initialize the admin_video_recordings table if it doesn't exist
 * This runs once on app startup to ensure the table is created
 */
export async function initializeDatabase() {
  try {
    // First, invoke the Edge Function to create the table if it doesn't exist
    // The Edge Function has admin privileges to create tables
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-video-table`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || ''}`,
          },
        }
      );

      const result = await response.json();
      if (result.success) {
        console.log('✅ Database initialized:', result.message);
      }
    } catch (functionError) {
      console.warn('Edge Function not available, checking table manually:', functionError);
    }

    // Test if table exists by trying to select from it
    const { error: checkError } = await supabase
      .from('admin_video_recordings')
      .select('id', { count: 'exact' })
      .limit(1);

    if (!checkError) {
      console.log('✅ Video table is ready');
    } else if (checkError?.message?.includes('does not exist') || checkError?.message?.includes('not found')) {
      console.warn('⚠️ Video table not found. Please run the setup SQL in Supabase dashboard.');
      localStorage.setItem('videoTableMissing', 'true');
    }
  } catch (error) {
    console.warn('Database initialization error:', error);
    // Don't throw - app should continue even if table doesn't exist
  }
}

/**
 * Get the SQL needed to set up the video table
 * Can be copy-pasted into Supabase SQL Editor as a fallback
 */
export function getVideoTableSetupSQL(): string {
  return `-- Create admin video recordings table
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
  ON admin_video_recordings FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert recordings"
  ON admin_video_recordings FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete recordings"
  ON admin_video_recordings FOR DELETE USING (auth.role() = 'authenticated');

-- Create index
CREATE INDEX IF NOT EXISTS idx_admin_video_recordings_created_at
  ON admin_video_recordings(created_at DESC);

-- Grant permissions
GRANT SELECT ON admin_video_recordings TO anon, authenticated;
GRANT INSERT ON admin_video_recordings TO authenticated;
GRANT DELETE ON admin_video_recordings TO authenticated;
GRANT UPDATE ON admin_video_recordings TO authenticated;`;
}


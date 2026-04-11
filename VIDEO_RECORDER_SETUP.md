# Video Recorder Setup Guide

## Issue
The error "Could not find the table 'public.admin_video_recordings' in the schema cache" means the database table hasn't been created yet.

## Solution: Quick Setup (5 minutes)

### Step 1: Go to Supabase Dashboard
1. Open your browser and go to https://app.supabase.com
2. Sign in with your credentials
3. Select your project (edu-learn-9a218)

### Step 2: Open SQL Editor
1. In the left sidebar, click on **SQL Editor**
2. Click on **New Query**

### Step 3: Copy and Paste the Setup SQL
Copy the entire SQL script below and paste it into the SQL Editor:

```sql
-- Create the main table
CREATE TABLE IF NOT EXISTS public.admin_video_recordings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  duration INTEGER NOT NULL CHECK (duration > 0),
  video_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_admin_video_recordings_created_at 
ON public.admin_video_recordings(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.admin_video_recordings ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view recordings
DROP POLICY IF EXISTS "Anyone can view admin recordings" ON public.admin_video_recordings;
CREATE POLICY "Anyone can view admin recordings"
ON public.admin_video_recordings
FOR SELECT
USING (true);

-- Policy: Authenticated users can insert recordings
DROP POLICY IF EXISTS "Authenticated users can insert recordings" ON public.admin_video_recordings;
CREATE POLICY "Authenticated users can insert recordings"
ON public.admin_video_recordings
FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- Policy: Authenticated users can delete recordings
DROP POLICY IF EXISTS "Authenticated users can delete recordings" ON public.admin_video_recordings;
CREATE POLICY "Authenticated users can delete recordings"
ON public.admin_video_recordings
FOR DELETE
USING (auth.role() = 'authenticated');

-- Grant permissions to anon and authenticated roles
GRANT SELECT ON public.admin_video_recordings TO anon, authenticated;
GRANT INSERT ON public.admin_video_recordings TO authenticated;
GRANT DELETE ON public.admin_video_recordings TO authenticated;
GRANT UPDATE ON public.admin_video_recordings TO authenticated;
```

### Step 4: Execute the Query
1. Click the **Run** button (blue play icon) or press **Ctrl+Enter**
2. Wait for the query to complete (should take a few seconds)
3. You should see a success message

### Step 5: Verify
1. Go back to the app
2. Go to the Admin Dashboard
3. Scroll down to the **Video Recorder** section
4. Try recording and uploading a video - it should now work!

## Troubleshooting

### If you see errors:
- **"relation ... already exists"** → This is fine, it means the table was already partially created. Click **Run** again.
- **"Permission denied"** → Make sure you're logged in as an authenticated user with sufficient permissions
- **"Table still not found"** → Refresh the page in your browser after running the SQL

## What This Creates
- **Table:** `admin_video_recordings` - stores video metadata and base64-encoded video data
- **Columns:**
  - `id`: Unique identifier for each recording
  - `title`: Name of the recording with timestamp
  - `duration`: Length of video in seconds
  - `video_url`: Base64-encoded video data
  - `created_at`: When the video was uploaded
  - `updated_at`: Last modification time

- **Security Policies:**
  - Everyone can view recordings (SELECT)
  - Only authenticated users can upload (INSERT)
  - Only authenticated users can delete (DELETE)

## Support
If you still have issues:
1. Check the browser console (F12 → Console tab) for error messages
2. Make sure you're using the correct Supabase project
3. Verify you have admin access to the Supabase project
4. Contact your administrator for help

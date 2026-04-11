#!/usr/bin/env node

/**
 * One-time setup script to initialize the video recording table in Supabase
 * Run this once: node setup-video-table.js
 * 
 * This script requires environment variables:
 * - SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY
 * 
 * You can find these in your Supabase project settings
 */

const https = require('https');

async function setupVideoTable() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('❌ Missing environment variables!');
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables');
    console.error('\nExample:');
    console.error('set SUPABASE_URL=https://your-project.supabase.co');
    console.error('set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key');
    console.error('node setup-video-table.js');
    process.exit(1);
  }

  // SQL to create the table and functions
  const setupSQL = `
    -- Create or replace the initialization function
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

      -- Drop existing policies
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
      GRANT UPDATE ON admin_video_recordings TO authenticated;

      result := json_build_object(
        'success', true,
        'message', 'admin_video_recordings table initialized successfully'
      );

      RETURN result;
    END;
    $$;

    -- Grant execute permissions
    GRANT EXECUTE ON FUNCTION init_video_recordings_table() TO authenticated, anon;

    -- Run the initialization
    SELECT init_video_recordings_table();
  `;

  try {
    console.log('🚀 Starting video table setup...');
    
    const endpoint = `${supabaseUrl}/rest/v1/rpc/exec`;
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
      },
    };

    const success = await executeSQL(setupSQL, supabaseUrl, serviceRoleKey);
    
    if (success) {
      console.log('✅ Video table setup complete!');
      console.log('You can now use the video recorder feature.');
    } else {
      console.log('⚠️  Setup completed with warnings. Check the output above.');
    }
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  }
}

async function executeSQL(sql, supabaseUrl, serviceRoleKey) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ sql });

    const options = new URL(supabaseUrl);
    options.pathname = '/rest/v1/rpc/exec';

    const req = https.request(options, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
        'Content-Length': Buffer.byteLength(payload),
      },
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200 || res.statusCode === 201) {
          console.log('✅ Query executed successfully');
          resolve(true);
        } else {
          console.log('Response status:', res.statusCode);
          console.log('Response:', data);
          resolve(false);
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

setupVideoTable();

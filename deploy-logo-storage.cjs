#!/usr/bin/env node

/*
 * LOGO UPLOAD STORAGE SETUP
 * 
 * This script provides instructions for setting up the logo-requests
 * storage bucket in Supabase for the student logo upload feature.
 */

const fs = require('fs');
const path = require('path');

// Read environment variables from .env file
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  const envContent = fs.readFileSync(envPath, 'utf-8');
  const env = {};
  
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      const value = valueParts.join('=').replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
      env[key] = value;
    }
  });
  
  return env;
}

const env = loadEnv();
const SUPABASE_URL = env.VITE_SUPABASE_URL;

console.log('\n' + '='.repeat(70));
console.log('🎨 STUDENT LOGO UPLOAD - STORAGE BUCKET SETUP');
console.log('='.repeat(70) + '\n');

console.log('📍 Supabase Project:');
console.log('   ' + SUPABASE_URL + '\n');

console.log('---\n');
console.log('⚠️  IMPORTANT: Storage bucket setup is required for logo uploads to work!\n');

console.log('📝 SETUP INSTRUCTIONS:\n');

console.log('METHOD 1: Using Supabase Dashboard (Recommended)');
console.log('-'.repeat(50) + '\n');
console.log('1. Go to: ' + SUPABASE_URL);
console.log('2. Click "Storage" in the left sidebar');
console.log('3. Click "Create new bucket" button');
console.log('4. Enter bucket name: logo-requests');
console.log('5. Check "Public bucket" checkbox');
console.log('6. Click "Create bucket"');
console.log('7. Done! ✅\n');

console.log('METHOD 2: Using SQL (Alternative)');
console.log('-'.repeat(50) + '\n');
console.log('1. Go to SQL Editor in Supabase Dashboard');
console.log('2. Create a new query');
console.log('3. Copy and run this SQL:\n');

console.log('```sql\n');
console.log(`-- Create the logo-requests storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('logo-requests', 'logo-requests', true)
ON CONFLICT (id) DO NOTHING;

-- Create upload policy for authenticated users
CREATE POLICY "Allow authenticated uploads"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'logo-requests'
  AND auth.role() = 'authenticated'
);

-- Create public read policy
CREATE POLICY "Allow public read"
ON storage.objects
FOR SELECT
USING (bucket_id = 'logo-requests');

-- Create delete policy for users
CREATE POLICY "Allow user delete"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'logo-requests'
  AND auth.role() = 'authenticated'
);
`);
console.log('```\n');

console.log('---\n');
console.log('✨ VERIFICATION:\n');
console.log('After creating the bucket:');
console.log('1. Go to Storage in Supabase Dashboard');
console.log('2. You should see "logo-requests" bucket');
console.log('3. Try uploading a logo in the student portal');
console.log('4. Upload should succeed and show "Waiting for approval"\n');

console.log('---\n');
console.log('❓ TROUBLESHOOTING:\n');
console.log('If uploads still fail after bucket creation:');
console.log('• Check browser console for detailed error messages');
console.log('• Verify student is logged in properly');
console.log('• Check Supabase SQL policies are correct');
console.log('• Make sure logo_requests table was created (run logo_requests migration)');
console.log('• Verify file is valid image (PNG, JPG, WebP)');
console.log('• Check file size is under 5MB\n');

console.log('---\n');
console.log('📚 RELATED MIGRATIONS:\n');
console.log('Make sure you\'ve also run these SQL migrations:');
console.log('  1. 20260215_logo_requests.sql - Creates the logo_requests table');
console.log('  2. 20260215_logo_storage.sql - Storage bucket setup (this file)\n');

console.log('='.repeat(70) + '\n');

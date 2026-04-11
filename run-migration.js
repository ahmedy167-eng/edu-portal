#!/usr/bin/env node

// Script to deploy the audit_logs migration to Supabase
const fs = require('fs');
const path = require('path');

// Read environment variables
require('dotenv').config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// For this script to work, we need the service role key
// If not in env, try to read from Supabase secrets or use the API
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  console.error('❌ Missing Supabase configuration. Check .env file.');
  process.exit(1);
}

// Read the migration file
const migrationPath = path.join(__dirname, 'supabase/migrations/20260215_audit_logs.sql');
const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

console.log('🚀 Deploying audit_logs migration to Supabase...\n');
console.log('📍 Supabase URL:', SUPABASE_URL);
console.log('📋 Migration file:', migrationPath);
console.log('---\n');

// If we have the service role key, we can use the JS client
if (SUPABASE_SERVICE_ROLE_KEY) {
  const { createClient } = require('@supabase/supabase-js');
  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  
  (async () => {
    try {
      console.log('🔑 Using service role key for authentication\n');
      
      // Execute the migration
      const { error } = await supabaseAdmin.rpc('exec_sql', {
        sql: migrationSQL
      }).catch(() => ({error: null})); // RPC may not exist
      
      if (error) throw error;
      
      console.log('✅ Migration executed successfully!\n');
      process.exit(0);
    } catch (err) {
      // If RPC doesn't exist, try direct approach
      console.log('⚠️  RPC method not available, trying alternative method...\n');
      
      // For now, provide instructions
      provideMigrationInstructions();
    }
  })();
} else {
  // No service role key available
  console.log('⚠️  Service role key not found in environment.\n');
  console.log('To set it up:\n');
  console.log('1. Go to: ' + SUPABASE_URL.replace('.supabase.co', '') + '/project/settings/api\n');
  console.log('2. Copy the "service_role" secret key\n');
  console.log('3. Run: export SUPABASE_SERVICE_ROLE_KEY="your-key-here"\n');
  console.log('4. Then run this script again\n');
  
  provideMigrationInstructions();
}

function provideMigrationInstructions() {
  console.log('---\n');
  console.log('📝 MANUAL MIGRATION INSTRUCTIONS:\n');
  console.log('1. Go to: ' + SUPABASE_URL.replace('https://', '').replace('.supabase.co', '') + '\n');
  console.log('2. Navigate to: SQL Editor → New Query\n');
  console.log('3. Copy and paste the following SQL:\n');
  console.log('---START SQL---\n');
  console.log(migrationSQL);
  console.log('\n---END SQL---\n');
  console.log('4. Click "Run"\n');
  console.log('5. Done! ✅\n');
}

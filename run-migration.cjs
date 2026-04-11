#!/usr/bin/env node

// Script to deploy the audit_logs migration to Supabase
const fs = require('fs');
const path = require('path');
const https = require('https');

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
const SUPABASE_PROJECT_ID = env.VITE_SUPABASE_PROJECT_ID;
const SUPABASE_PUBLISHABLE_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;

// For this script to work, we need the service role key
const SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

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

if (SUPABASE_SERVICE_ROLE_KEY) {
  console.log('🔑 Service role key found. Attempting to execute migration...\n');
  
  // Use REST API to execute SQL
  const url = new URL(SUPABASE_URL);
  const projectId = SUPABASE_PROJECT_ID || url.hostname.split('.')[0];
  
  const options = {
    hostname: url.hostname,
    port: 443,
    path: '/rest/v1/rpc/sql',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'apikey': SUPABASE_SERVICE_ROLE_KEY,
    }
  };
  
  const req = https.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log('✅ Migration executed successfully!\n');
        process.exit(0);
      } else {
        console.log('⚠️  Status:', res.statusCode);
        console.log('🔧 The manual installation method will be used instead.\n');
        provideMigrationInstructions();
      }
    });
  });
  
  req.on('error', (error) => {
    console.log('⚠️  Could not execute migration via API:', error.message);
    console.log('🔧 Using manual installation method instead.\n');
    provideMigrationInstructions();
  });
  
  req.write(JSON.stringify({ sql: migrationSQL }));
  req.end();
} else {
  console.log('⚠️  Service role key not found in environment.\n');
  provideMigrationInstructions();
}

function provideMigrationInstructions() {
  console.log('---\n');
  console.log('📝 MANUAL MIGRATION - Copy & Paste These Instructions:\n');
  console.log('\n✅ STEPS:\n');
  console.log('1. Open your browser and go to: Supabase Dashboard\n');
  console.log('   URL: ' + SUPABASE_URL + '\n');
  console.log('2. Click "SQL Editor" on the left sidebar\n');
  console.log('3. Click "New Query" button\n');
  console.log('4. Copy and paste THIS SQL into the editor:\n');
  console.log('```sql\n');
  console.log(migrationSQL);
  console.log('```\n');
  console.log('5. Click the "RUN" button (green button)\n');
  console.log('6. Wait for completion - you\'ll see "Success" message\n');
  console.log('7. Done! ✅\n');
  console.log('---\n');
  console.log('💡 What happens after you run the SQL:\n');
  console.log('   ✓ audit_logs table is created\n');
  console.log('   ✓ Database indexes are added\n');
  console.log('   ✓ Security policies (RLS) are enabled\n');
  console.log('   ✓ Real audit logging becomes active\n');
  console.log('   ✓ Next login will create a real audit entry\n');
  console.log('   ✓ Security dashboard will show real data\n');
  console.log('\n');
}

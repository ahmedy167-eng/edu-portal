#!/usr/bin/env node

/*
 * SUPABASE MIGRATION HELPER
 * 
 * This script helps you deploy the audit_logs migration to Supabase.
 * It can work automatically IF you have the service role key, or it
 * can provide step-by-step instructions for manual deployment.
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

// Read the migration SQL
const migrationPath = path.join(__dirname, 'supabase/migrations/20260215_audit_logs.sql');
const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

console.log('\n' + '='.repeat(70));
console.log('🔧 SUPABASE AUDIT_LOGS MIGRATION DEPLOYMENT');
console.log('='.repeat(70) + '\n');

console.log('📍 Project URL:');
console.log('   ' + SUPABASE_URL + '\n');

console.log('---\n');
printInstructions();

function printInstructions() {
  const steps = [
    {
      num: 1,
      title: 'Open Supabase Dashboard',
      desc: `Go to: ${SUPABASE_URL}\nYou should see your project dashboard`
    },
    {
      num: 2,
      title: 'Navigate to SQL Editor',
      desc: 'Click "SQL Editor" in the left sidebar'
    },
    {
      num: 3, 
      title: 'Create New Query',
      desc: 'Click the "New Query" button (or "+" icon)'
    },
    {
      num: 4,
      title: 'Copy the SQL Below',
      desc: 'Highlight all the SQL code below and copy it to your clipboard'
    },
    {
      num: 5,
      title: 'Paste into Editor',
      desc: 'Paste the SQL into the Supabase SQL editor'
    },
    {
      num: 6,
      title: 'Execute',
      desc: 'Click the green "Run" button to execute'
    },
    {
      num: 7,
      title: 'Verify Success',
      desc: 'You should see: "Success. No rows returned"'
    }
  ];

  steps.forEach(step => {
    console.log(`${step.num}️⃣ ${step.title.toUpperCase()}`);
    console.log(`   ${step.desc}\n`);
  });

  console.log('---\n');
  console.log('📋 COPY THIS SQL AND PASTE INTO SUPABASE SQL EDITOR:\n');
  console.log('```sql\n');
  console.log(migrationSQL);
  console.log('```\n');

  console.log('---\n');
  console.log('✅ AFTER RUNNING THE SQL:\n');
  console.log('• The audit_logs table will be created');
  console.log('• Database indexes will be added for performance');
  console.log('• Row Level Security policies will be enabled');
  console.log('• Real audit logging system becomes active');
  console.log('• Next time someone logs in, it will be recorded');
  console.log('• Security dashboard will show real data\n');

  console.log('---\n');
  console.log('🧪 TEST THE DEPLOYMENT:\n');
  console.log('1. Go to your app: https://edu-learn-9a218.web.app');
  console.log('2. Log in as admin');
  console.log('3. Go to Admin Dashboard → Security Center');
  console.log('4. You should see your login event in the activity logs');
  console.log('5. The security metrics should update\n');

  console.log('---\n');
  console.log('❓ NEED HELP?\n');
  console.log('• Supabase Docs: https://supabase.com/docs');
  console.log('• If you get an error: Check the error message');
  console.log('• Make sure you\'re not already logged into another project\n');

  console.log('='.repeat(70) + '\n');
}

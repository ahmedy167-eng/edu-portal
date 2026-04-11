#!/usr/bin/env node

/*
 * LOGO REQUESTS MIGRATION HELPER
 * 
 * This script displays the SQL migration needed to enable
 * the student logo upload and admin approval system.
 */

const fs = require('fs');
const path = require('path');

// Read environment variables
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
const migrationPath = path.join(__dirname, 'supabase/migrations/20260215_logo_requests.sql');
const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

console.log('\n' + '='.repeat(80));
console.log('🎨 STUDENT LOGO UPLOAD & ADMIN APPROVAL SYSTEM');
console.log('='.repeat(80) + '\n');

console.log('📍 Supabase Project:');
console.log('   ' + SUPABASE_URL + '\n');

console.log('---\n');

console.log('📝 MIGRATION INSTRUCTIONS:\n');

const steps = [
  {
    num: 1,
    title: 'Open Supabase Dashboard',
    desc: `Go to: ${SUPABASE_URL}`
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
    title: 'Copy This SQL',
    desc: 'Copy the entire SQL block below'
  },
  {
    num: 5,
    title: 'Paste and Run',
    desc: 'Paste into the editor and click the green "Run" button'
  }
];

steps.forEach(step => {
  console.log(`${step.num}️⃣ ${step.title.toUpperCase()}`);
  console.log(`   ${step.desc}\n`);
});

console.log('---\n');
console.log('📋 COPY THIS SQL:\n');
console.log('```sql\n');
console.log(migrationSQL);
console.log('```\n');

console.log('---\n');
console.log('✨ FEATURE OVERVIEW:\n');
console.log('STUDENTS CAN:');
console.log('  • Upload custom logo images (PNG, JPG, WebP)');
console.log('  • See upload status (pending, approved, denied)');
console.log('  • Receive feedback if logo is rejected\n');

console.log('ADMINS/TEACHERS CAN:');
console.log('  • View all pending logo upload requests');
console.log('  • Preview student logos before approval');
console.log('  • Approve logos with one click');
console.log('  • Deny logos with custom rejection reason');
console.log('  • Track approved and denied requests\n');

console.log('---\n');
console.log('🧪 TEST AFTER DEPLOYMENT:\n');
console.log('1. Go to: https://edu-learn-9a218.web.app');
console.log('2. Login as a student');
console.log('3. Go to Student Portal (home page)');
console.log('4. Scroll down to "Customize Your Dashboard Logo" section');
console.log('5. Upload an image');
console.log('6. Login as admin');
console.log('7. Go to Admin Dashboard');
console.log('8. Scroll down to "Student Logo Approvals" section');
console.log('9. Review and approve/deny the request\n');

console.log('---\n');
console.log('📊 DATABASE DETAILS:\n');
console.log('Table: logo_requests');
console.log('Columns:');
console.log('  • id (UUID) - Unique request ID');
console.log('  • student_id (VARCHAR) - Student ID');
console.log('  • student_email (VARCHAR) - Student email');
console.log('  • file_url (TEXT) - Uploaded logo URL');
console.log('  • file_name (VARCHAR) - Original file name');
console.log('  • file_size (INTEGER) - File size in bytes');
console.log('  • status (VARCHAR) - pending/approved/denied');
console.log('  • requested_at (TIMESTAMP) - When uploaded');
console.log('  • reviewed_by (UUID) - Admin who reviewed it');
console.log('  • reviewed_at (TIMESTAMP) - When reviewed');
console.log('  • notes (TEXT) - Admin notes/rejection reason\n');

console.log('---\n');
console.log('❓ NEED HELP?\n');
console.log('• Check Supabase documentation: https://supabase.com/docs');
console.log('• Ensure your student/admin roles are set up correctly');
console.log('• Check browser console for any errors\n');

console.log('='.repeat(80) + '\n');

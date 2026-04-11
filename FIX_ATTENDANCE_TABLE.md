# Fixing the Attendance Records Table Error

## The Problem
The `attendance_records` table hasn't been created in your Supabase database yet. This is needed to store weekly attendance records.

## Solution - Run the Migration

### Option 1: Using Supabase CLI (Recommended)
1. Open terminal in your project directory
2. Run:
```bash
supabase db push
```

This will push all pending migrations to your Supabase database.

### Option 2: Manual SQL (Supabase Dashboard)
1. Go to https://supabase.com and open your project
2. Click **SQL Editor**
3. Click **New Query**
4. Copy and paste the contents from: `supabase/migrations/20260224120000_a7b8c9d0-e1f2-43g4-h5i6-j7k8l9m0n1o2.sql`
5. Click **Run**

### Option 3: Using Terminal/Command Line
If supabase CLI is set up:
```bash
cd /supabase
supabase migration list  # See all migrations
supabase db push         # Push pending migrations
```

## After Running Migration
- Refresh the page in your browser
- Try submitting the register again - it should work now!

## Troubleshooting
If you still get errors:
- Make sure you're logged into Supabase CLI: `supabase login`
- Check that the migration ran successfully in Supabase logs
- Try clearing browser cache and refresh

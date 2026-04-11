# Fix: Attendance Records Table Setup

## Quick Fix - Copy & Run This SQL

### Step 1: Go to Supabase Dashboard
1. Visit https://supabase.com
2. Log in and select your project
3. Click **SQL Editor** (left sidebar)
4. Click **New Query**

### Step 2: Copy & Paste This SQL
```sql
-- Create attendance_records table for tracking attendance per week
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week INTEGER NOT NULL CHECK (week >= 1 AND week <= 15),
  date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'late', 'absent')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique constraint for student + date combination
CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_records_unique_student_date 
ON public.attendance_records(student_id, date);

-- Enable RLS on attendance_records
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own attendance records" ON public.attendance_records;
DROP POLICY IF EXISTS "Users can insert their own attendance records" ON public.attendance_records;
DROP POLICY IF EXISTS "Users can update their own attendance records" ON public.attendance_records;
DROP POLICY IF EXISTS "Users can delete their own attendance records" ON public.attendance_records;

-- Attendance records policies
CREATE POLICY "Users can view their own attendance records" ON public.attendance_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own attendance records" ON public.attendance_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own attendance records" ON public.attendance_records FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own attendance records" ON public.attendance_records FOR DELETE USING (auth.uid() = user_id);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_attendance_records_student_week ON public.attendance_records(student_id, week);
CREATE INDEX IF NOT EXISTS idx_attendance_records_section_week ON public.attendance_records(section_id, week);
CREATE INDEX IF NOT EXISTS idx_attendance_records_user ON public.attendance_records(user_id);
```

### Step 3: Run It
1. Click the **Run** button (or press Ctrl+Enter)
2. Wait for it to complete (should see "Success" message)

### Step 4: Test & Refresh
1. Go back to your application (localhost:8080 or wherever it's running)
2. Press **F5** to refresh the page
3. Try submitting a week register again - it should work now!

## What This Does
- Creates a table to store attendance records by week
- Sets up security rules so teachers can only see their own records
- Creates indexes for fast lookups
- Ensures data integrity with constraints

## If You Get Errors
- **"table already exists"**: That's fine, it means it was already created
- **Permission denied**: Make sure you're logged into Supabase with the right account
- **Other errors**: Check that you selected the correct Supabase project

## Alternative: Using Supabase CLI
If you have the CLI installed:
```bash
cd c:\Users\ahmed\Desktop\learn-dash-audit2
supabase db push
supabase db pull
```

Then refresh your application.

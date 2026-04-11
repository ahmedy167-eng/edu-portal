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

-- Create trigger for automatic timestamp updates if function exists
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
    DROP TRIGGER IF EXISTS update_attendance_records_updated_at ON public.attendance_records;
    CREATE TRIGGER update_attendance_records_updated_at 
    BEFORE UPDATE ON public.attendance_records 
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

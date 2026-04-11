-- Create logo_requests table for managing student logo upload approvals
CREATE TABLE IF NOT EXISTS public.logo_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id VARCHAR(255) NOT NULL,
  student_email VARCHAR(255) NOT NULL,
  file_url TEXT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_size INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending, approved, denied
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index on student_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_logo_requests_student_id ON public.logo_requests(student_id);

-- Create index on status for filtering pending requests
CREATE INDEX IF NOT EXISTS idx_logo_requests_status ON public.logo_requests(status);

-- Create index on requested_at for sorting by date
CREATE INDEX IF NOT EXISTS idx_logo_requests_requested_at ON public.logo_requests(requested_at DESC);

-- Enable Row Level Security
ALTER TABLE public.logo_requests ENABLE ROW LEVEL SECURITY;

-- Policy: Students can view their own requests
CREATE POLICY logo_requests_student_read ON public.logo_requests
  FOR SELECT
  USING (
    auth.uid()::text = student_id
  );

-- Policy: Admins and teachers can view all requests
CREATE POLICY logo_requests_admin_read ON public.logo_requests
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role IN ('admin', 'teacher')
    )
  );

-- Policy: Students can insert their own requests
CREATE POLICY logo_requests_student_insert ON public.logo_requests
  FOR INSERT
  WITH CHECK (
    auth.uid()::text = student_id
  );

-- Policy: Admins and teachers can update status and add notes
CREATE POLICY logo_requests_admin_update ON public.logo_requests
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role IN ('admin', 'teacher')
    )
  );

-- Policy: Prevent deletion
CREATE POLICY logo_requests_no_delete ON public.logo_requests
  FOR DELETE
  USING (false);

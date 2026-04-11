-- Create audit_logs table for tracking security events
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id VARCHAR(255),
  email VARCHAR(255) NOT NULL,
  action VARCHAR(50) NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  device_type VARCHAR(50),
  browser VARCHAR(50),
  os VARCHAR(50),
  status VARCHAR(20) NOT NULL,
  details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index on created_at for faster queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Create index on email for user tracking
CREATE INDEX IF NOT EXISTS idx_audit_logs_email ON public.audit_logs(email);

-- Create index on status for filtering success/failed/warning
CREATE INDEX IF NOT EXISTS idx_audit_logs_status ON public.audit_logs(status);

-- Create index on action for filtering specific actions
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);

-- Enable Row Level Security
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Create policy to allow admins to view audit logs
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );

-- Create policy to allow the system to insert audit logs
CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT
  WITH CHECK (true);

-- Create policy to prevent deletion of audit logs
CREATE POLICY audit_logs_no_delete ON public.audit_logs
  FOR DELETE
  USING (false);

-- Create policy to prevent updates to audit logs
CREATE POLICY audit_logs_no_update ON public.audit_logs
  FOR UPDATE
  USING (false);

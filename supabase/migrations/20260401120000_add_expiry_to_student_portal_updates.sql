ALTER TABLE public.student_notices
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_student_notices_student_expiry
ON public.student_notices (student_id, expires_at);

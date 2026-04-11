-- Add duration_minutes column to quizzes table
ALTER TABLE public.quizzes 
ADD COLUMN duration_minutes INTEGER DEFAULT 30 CHECK (duration_minutes > 0);

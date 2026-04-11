-- Add skill_type column to lms_progress table
ALTER TABLE public.lms_progress 
ADD COLUMN skill_type VARCHAR(50) NOT NULL DEFAULT 'Reading & Writing'
CHECK (skill_type IN ('Reading & Writing', 'Listening & Speaking'));

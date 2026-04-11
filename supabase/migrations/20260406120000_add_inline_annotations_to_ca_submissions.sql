ALTER TABLE public.ca_submissions
ADD COLUMN IF NOT EXISTS inline_annotations jsonb NOT NULL DEFAULT '[]'::jsonb;

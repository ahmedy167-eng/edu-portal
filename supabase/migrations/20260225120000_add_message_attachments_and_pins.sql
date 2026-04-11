-- Add attachment and pin metadata to staff/admin/student messages
ALTER TABLE public.messages
ADD COLUMN IF NOT EXISTS attachment_url TEXT,
ADD COLUMN IF NOT EXISTS attachment_type TEXT,
ADD COLUMN IF NOT EXISTS attachment_name TEXT,
ADD COLUMN IF NOT EXISTS attachment_size BIGINT,
ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS pinned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Helpful indexes for thread rendering and pinned filtering
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_is_pinned ON public.messages(is_pinned) WHERE is_pinned = true;

-- Bucket for chat attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('message-attachments', 'message-attachments', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated users can upload message attachments'
  ) THEN
    CREATE POLICY "Authenticated users can upload message attachments"
    ON storage.objects
    FOR INSERT
    WITH CHECK (
      bucket_id = 'message-attachments'
      AND auth.role() = 'authenticated'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Anyone can view message attachments'
  ) THEN
    CREATE POLICY "Anyone can view message attachments"
    ON storage.objects
    FOR SELECT
    USING (bucket_id = 'message-attachments');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated users can update message attachments'
  ) THEN
    CREATE POLICY "Authenticated users can update message attachments"
    ON storage.objects
    FOR UPDATE
    USING (
      bucket_id = 'message-attachments'
      AND auth.role() = 'authenticated'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated users can delete message attachments'
  ) THEN
    CREATE POLICY "Authenticated users can delete message attachments"
    ON storage.objects
    FOR DELETE
    USING (
      bucket_id = 'message-attachments'
      AND auth.role() = 'authenticated'
    );
  END IF;
END $$;

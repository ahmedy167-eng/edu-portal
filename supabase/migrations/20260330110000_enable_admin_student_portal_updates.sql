ALTER TABLE public.student_content_updates
DROP CONSTRAINT IF EXISTS student_content_updates_update_type_check;

ALTER TABLE public.student_content_updates
ADD CONSTRAINT student_content_updates_update_type_check
CHECK (update_type IN ('quiz', 'lms', 'ca_project', 'admin'));

CREATE POLICY "Admins can view student content updates"
ON public.student_content_updates
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert student content updates"
ON public.student_content_updates
FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update student content updates"
ON public.student_content_updates
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete student content updates"
ON public.student_content_updates
FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

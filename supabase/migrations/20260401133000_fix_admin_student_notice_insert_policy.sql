DROP POLICY IF EXISTS "Admins can manage all notices" ON public.student_notices;

CREATE POLICY "Admins can view all notices"
ON public.student_notices
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert all notices"
ON public.student_notices
FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update all notices"
ON public.student_notices
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete all notices"
ON public.student_notices
FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

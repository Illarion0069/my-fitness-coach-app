CREATE TABLE public.trainer_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_user_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trainer_expenses TO authenticated;
GRANT ALL ON public.trainer_expenses TO service_role;

ALTER TABLE public.trainer_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Trainers can view own expenses"
ON public.trainer_expenses
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'trainer'::public.app_role) AND auth.uid() = trainer_user_id);

CREATE POLICY "Trainers can insert own expenses"
ON public.trainer_expenses
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'trainer'::public.app_role) AND auth.uid() = trainer_user_id);

CREATE POLICY "Trainers can update own expenses"
ON public.trainer_expenses
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'trainer'::public.app_role) AND auth.uid() = trainer_user_id)
WITH CHECK (public.has_role(auth.uid(), 'trainer'::public.app_role) AND auth.uid() = trainer_user_id);

CREATE POLICY "Trainers can delete own expenses"
ON public.trainer_expenses
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'trainer'::public.app_role) AND auth.uid() = trainer_user_id);

CREATE TRIGGER update_trainer_expenses_updated_at
BEFORE UPDATE ON public.trainer_expenses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
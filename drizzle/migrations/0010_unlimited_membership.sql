ALTER TABLE public.client_packages
  ADD COLUMN package_type text NOT NULL DEFAULT 'sessions',
  ADD COLUMN activated_at timestamptz;

ALTER TABLE public.client_packages
  ADD CONSTRAINT client_packages_package_type_check CHECK (package_type IN ('sessions', 'unlimited'));

COMMENT ON COLUMN public.client_packages.package_type IS 'sessions = counted session package; unlimited = 30-day Unlimited Personal Training membership (period entitlement, no balance)';
COMMENT ON COLUMN public.client_packages.activated_at IS 'Unlimited membership only: manual trainer activation instant. expires_at is derived from it (30 Cyprus calendar days) by trigger';

CREATE INDEX IF NOT EXISTS idx_client_packages_user_type ON public.client_packages (user_id, package_type);

CREATE OR REPLACE FUNCTION public.enforce_unlimited_membership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.package_type IS DISTINCT FROM OLD.package_type THEN
    RAISE EXCEPTION 'package_type cannot be changed';
  END IF;

  IF NEW.package_type <> 'unlimited' THEN
    RETURN NEW;
  END IF;

  -- A period entitlement never carries a balance.
  NEW.total_sessions := 0;
  NEW.used_sessions := 0;

  IF TG_OP = 'UPDATE' AND OLD.activated_at IS NOT NULL
     AND NEW.activated_at IS DISTINCT FROM OLD.activated_at THEN
    RAISE EXCEPTION 'unlimited membership period is fixed once activated';
  END IF;

  IF NEW.activated_at IS NULL THEN
    NEW.expires_at := NULL;
  ELSE
    -- Valid for 30 Cyprus calendar days starting on the activation day.
    NEW.expires_at := (((NEW.activated_at AT TIME ZONE 'Asia/Nicosia')::date + 30)::timestamp AT TIME ZONE 'Asia/Nicosia');
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER enforce_unlimited_membership
  BEFORE INSERT OR UPDATE ON public.client_packages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_unlimited_membership();

CREATE OR REPLACE FUNCTION public.apply_previous_package_debt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  prev_id uuid;
  prev_used integer;
  prev_total integer;
  debt integer;
BEGIN
  -- Unlimited memberships hold no balance: they neither take over nor pass on a debt.
  IF NEW.package_type = 'unlimited' THEN
    RETURN NEW;
  END IF;

  SELECT id, used_sessions, total_sessions
    INTO prev_id, prev_used, prev_total
  FROM public.client_packages
  WHERE user_id = NEW.user_id
    AND id <> NEW.id
    AND package_type = 'sessions'
  ORDER BY created_at DESC
  LIMIT 1;

  IF prev_id IS NOT NULL THEN
    debt := COALESCE(prev_used, 0) - COALESCE(prev_total, 0);
    IF debt > 0 THEN
      NEW.used_sessions := COALESCE(NEW.used_sessions, 0) + debt;
      UPDATE public.client_packages
        SET used_sessions = total_sessions
      WHERE id = prev_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;
ALTER TABLE public.nutrition_logs
  ADD COLUMN IF NOT EXISTS ai_analyzed_at timestamptz;

UPDATE public.nutrition_logs
SET ai_analyzed_at = updated_at
WHERE ai_score IS NOT NULL AND ai_analyzed_at IS NULL;

CREATE TABLE public.telegram_link_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id text NOT NULL,
  ip text,
  success boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.telegram_link_attempts TO service_role;
ALTER TABLE public.telegram_link_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX telegram_link_attempts_chat_time_idx
  ON public.telegram_link_attempts (chat_id, created_at DESC);
CREATE INDEX telegram_link_attempts_ip_time_idx
  ON public.telegram_link_attempts (ip, created_at DESC);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _phone text;
  _existing_profile_id uuid;
BEGIN
  _phone := COALESCE(NEW.raw_user_meta_data->>'phone', '');
  IF _phone != '' THEN
    SELECT user_id INTO _existing_profile_id
    FROM public.profiles
    WHERE phone = _phone
    LIMIT 1;
    IF _existing_profile_id IS NOT NULL AND _existing_profile_id != NEW.id THEN
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public.profiles (user_id, full_name, email, phone, telegram_link_code)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email, ''),
    _phone,
    encode(gen_random_bytes(24), 'hex')
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

UPDATE public.profiles
SET telegram_link_code = encode(gen_random_bytes(24), 'hex')
WHERE telegram_chat_id IS NULL;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    auth.role() = 'service_role'
    OR (auth.uid() IS NOT NULL AND auth.uid() = _user_id)
  ) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_trainer_blocked_dates(_trainer uuid)
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(h.blocked_dates, ARRAY[]::text[])
  FROM public.trainer_working_hours h
  WHERE h.trainer_user_id = _trainer
    AND (
      auth.role() = 'service_role'
      OR auth.uid() = _trainer
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid() AND p.trainer_user_id = _trainer
      )
    )
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_public_blocked_dates()
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(h.blocked_dates, ARRAY[]::text[])
  FROM public.trainer_working_hours h
  WHERE EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = h.trainer_user_id AND r.role = 'trainer'
  )
  ORDER BY h.created_at
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.get_public_blocked_dates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_blocked_dates() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.protect_profile_security_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_role(auth.uid(), 'trainer') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.trainer_user_id := NULL;
      NEW.telegram_chat_id := NULL;
      NEW.telegram_link_code := NULL;
    ELSE
      IF NEW.trainer_user_id IS DISTINCT FROM OLD.trainer_user_id
        OR NEW.telegram_chat_id IS DISTINCT FROM OLD.telegram_chat_id
        OR NEW.telegram_link_code IS DISTINCT FROM OLD.telegram_link_code THEN
        RAISE EXCEPTION 'Profile security fields can only be changed by the server';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_profile_security_fields
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_security_fields();

CREATE OR REPLACE FUNCTION public.protect_nutrition_reward_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_role(auth.uid(), 'trainer') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.ai_score IS NOT NULL OR NEW.ai_analyzed_at IS NOT NULL
        OR NEW.trainer_override_score IS NOT NULL OR NEW.trainer_override_note IS NOT NULL THEN
        RAISE EXCEPTION 'Nutrition scores can only be written by the server or trainer';
      END IF;
      NEW.created_at := now();
      NEW.report_pending := false;
      NEW.report_marked_at := NULL;
      NEW.report_sent_at := NULL;
    ELSE
      IF (NEW.ai_score IS DISTINCT FROM OLD.ai_score AND NEW.ai_score IS NOT NULL)
        OR NEW.ai_analyzed_at IS DISTINCT FROM OLD.ai_analyzed_at
        OR NEW.trainer_override_score IS DISTINCT FROM OLD.trainer_override_score
        OR NEW.trainer_override_note IS DISTINCT FROM OLD.trainer_override_note
        OR NEW.report_pending IS DISTINCT FROM OLD.report_pending
        OR NEW.report_marked_at IS DISTINCT FROM OLD.report_marked_at
        OR NEW.report_sent_at IS DISTINCT FROM OLD.report_sent_at THEN
        RAISE EXCEPTION 'Nutrition reward fields can only be changed by the server or trainer';
      END IF;
      NEW.created_at := OLD.created_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_nutrition_reward_fields
BEFORE INSERT OR UPDATE ON public.nutrition_logs
FOR EACH ROW EXECUTE FUNCTION public.protect_nutrition_reward_fields();

CREATE OR REPLACE FUNCTION public.protect_food_photo_evidence()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_role(auth.uid(), 'trainer') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now();
    ELSE
      NEW.created_at := OLD.created_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_food_photo_evidence
BEFORE INSERT OR UPDATE ON public.food_photos
FOR EACH ROW EXECUTE FUNCTION public.protect_food_photo_evidence();
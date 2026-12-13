ALTER TABLE public.nutrition_logs
  ADD COLUMN IF NOT EXISTS ai_analysis_count integer NOT NULL DEFAULT 0;

UPDATE public.nutrition_logs
SET ai_analysis_count = GREATEST(0, COALESCE((ai_analysis->>'analysis_count')::integer, 0))
WHERE ai_analysis ? 'analysis_count';

CREATE OR REPLACE FUNCTION public.protect_nutrition_reward_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_role(auth.uid(), 'trainer') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.ai_score IS NOT NULL OR NEW.ai_analyzed_at IS NOT NULL OR NEW.ai_analysis_count != 0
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
        OR NEW.ai_analysis_count IS DISTINCT FROM OLD.ai_analysis_count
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
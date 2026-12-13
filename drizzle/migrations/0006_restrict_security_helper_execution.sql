CREATE POLICY "Deny client access to Telegram link attempts"
ON public.telegram_link_attempts FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

CREATE POLICY "Deny client access to password reset confirmations"
ON public.password_reset_confirmations FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

REVOKE ALL ON FUNCTION public.protect_profile_security_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_nutrition_reward_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_food_photo_evidence() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_trainer_blocked_dates(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_direct_messages_read(uuid) FROM PUBLIC, anon, authenticated;
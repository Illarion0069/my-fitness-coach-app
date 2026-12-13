CREATE TABLE public.password_reset_confirmations (
  token text PRIMARY KEY,
  user_id uuid NOT NULL,
  login text NOT NULL,
  telegram_chat_id text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.password_reset_confirmations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.password_reset_confirmations FROM anon, authenticated;
CREATE INDEX ON public.password_reset_confirmations (user_id, created_at);
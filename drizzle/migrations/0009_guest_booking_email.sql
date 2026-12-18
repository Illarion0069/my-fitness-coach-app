ALTER TABLE public.guest_bookings
  ADD COLUMN IF NOT EXISTS guest_email text,
  ADD COLUMN IF NOT EXISTS guest_lang text;
ALTER TABLE public.guest_bookings
  ADD CONSTRAINT guest_bookings_email_len CHECK (guest_email IS NULL OR length(guest_email) <= 254),
  ADD CONSTRAINT guest_bookings_lang CHECK (guest_lang IS NULL OR guest_lang IN ('ru','en'));
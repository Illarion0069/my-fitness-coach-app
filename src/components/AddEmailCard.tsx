import { useState } from 'react';
import { Mail, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';

const PHONE_ALIAS = '@phone.fitness.local';
export const hasRealEmail = (email?: string | null) =>
  !!email && /^\S+@\S+\.\S+$/.test(email) && !email.toLowerCase().endsWith(PHONE_ALIAS);

/** Asks a client without a real email to add one, confirmed with a 6-digit code. */
export default function AddEmailCard({
  onSaved,
  context = 'dashboard',
}: {
  onSaved: () => void;
  context?: 'dashboard' | 'booking';
}) {
  const { lang: language } = useLanguage();
  const t = (en: string, ru: string) => (language === 'en' ? en : ru);
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const call = async (body: Record<string, unknown>) => {
    const { data, error: fnErr } = await supabase.functions.invoke('client-email', { body });
    let payload: any = data;
    if (fnErr && (fnErr as any).context?.json) {
      try { payload = await (fnErr as any).context.json(); } catch { payload = { error: 'server_error' }; }
    } else if (fnErr) payload = { error: 'server_error' };
    return payload ?? {};
  };

  const messages: Record<string, string> = {
    email_taken: t('This email is already used by another account.', 'Эта почта уже используется в другом аккаунте.'),
    too_soon: t('Please wait a minute before requesting a new code.', 'Подождите минуту перед новым кодом.'),
    wrong_code: t('Wrong code. Check the email and try again.', 'Неверный код. Проверьте письмо и попробуйте ещё раз.'),
    expired: t('The code has expired. Request a new one.', 'Код устарел. Запросите новый.'),
    too_many_attempts: t('Too many attempts. Request a new code.', 'Слишком много попыток. Запросите новый код.'),
    invalid_input: t('Check the email address.', 'Проверьте адрес почты.'),
  };
  const fail = (code?: string) => setError(messages[code ?? ''] ?? t('Something went wrong. Try again.', 'Что-то пошло не так. Попробуйте ещё раз.'));

  const requestCode = async () => {
    setError(null);
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) { fail('invalid_input'); return; }
    setBusy(true);
    const r = await call({ action: 'request', email: e, lang: language });
    setBusy(false);
    if (r.success) { setStage('code'); setCode(''); } else fail(r.error);
  };

  const verify = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code)) { fail('wrong_code'); return; }
    setBusy(true);
    const r = await call({ action: 'verify', code });
    setBusy(false);
    if (r.success) {
      toast({ title: t('Email confirmed', 'Почта подтверждена') });
      onSaved();
    } else fail(r.error);
  };

  return (
    <div className="rounded-2xl border border-primary/40 bg-card p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
          <Mail className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="font-semibold text-sm text-foreground">
            {context === 'booking'
              ? t('Get training updates by email', 'Получайте новости о тренировке на почту')
              : t('Add your email', 'Добавьте почту')}
          </p>
          <p className="text-xs text-muted-foreground">
            {stage === 'email'
              ? context === 'booking'
                ? t('Add your email to receive reminders about this session and any schedule changes.', 'Добавьте почту, чтобы получать напоминания об этой тренировке и изменения расписания.')
                : t('Booking confirmations, schedule changes and password recovery will come here.', 'Сюда будут приходить подтверждения записи, изменения расписания и восстановление пароля.')
              : t(`We sent a 6-digit code to ${email.trim().toLowerCase()}. Check Spam too.`, `Мы отправили 6-значный код на ${email.trim().toLowerCase()}. Загляните и в «Спам».`)}
          </p>
        </div>
      </div>
      {stage === 'email' ? (
        <input
          type="email" inputMode="email" autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') requestCode(); }}
          placeholder="name@example.com" aria-label={t('Email', 'Почта')}
          className="w-full bg-background border border-input rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-foreground"
        />
      ) : (
        <input
          type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => { if (e.key === 'Enter') verify(); }}
          placeholder="000000" aria-label={t('Code from the email', 'Код из письма')}
          className="w-full bg-background border border-input rounded-xl px-4 py-3 text-center text-xl font-bold tracking-[0.4em] focus:outline-none focus:border-foreground"
        />
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <button
        onClick={stage === 'email' ? requestCode : verify} disabled={busy}
        className="w-full bg-primary text-primary-foreground font-bold py-2.5 rounded-xl text-sm disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : stage === 'email' ? t('Send code', 'Получить код') : t('Confirm', 'Подтвердить')}
      </button>
      {stage === 'code' && (
        <button onClick={() => { setStage('email'); setError(null); }} className="w-full text-xs text-muted-foreground underline">
          {t('Change email or resend', 'Изменить почту или отправить снова')}
        </button>
      )}
    </div>
  );
}

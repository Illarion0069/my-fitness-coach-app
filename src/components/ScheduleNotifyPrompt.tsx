import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Mail, MailX } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { deliverableClientEmail } from '@/lib/clientEmail';
import type { BiText } from '@/lib/scheduleNotifications';

export interface ScheduleNotice {
  clientUserId: string;
  clientName: string;
  clientEmail?: string | null;
  actionType: string;
  details: BiText;
}

interface Props {
  lang: string;
  notice: ScheduleNotice | null;
  onClose: () => void;
}

/**
 * Asks the trainer whether a schedule change should be emailed to the client.
 * Clients are reached by email only, so without a deliverable address nothing
 * is queued and the trainer is told to inform the client personally.
 */
const ScheduleNotifyPrompt = ({ lang, notice, onClose }: Props) => {
  const { toast } = useToast();
  const [sending, setSending] = useState(false);
  if (!notice) return null;

  const en = lang === 'en';
  const email = deliverableClientEmail(notice.clientEmail);

  const send = async () => {
    setSending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('not signed in');
      const { error } = await supabase.from('pending_notifications').insert({
        client_user_id: notice.clientUserId,
        trainer_user_id: user.id,
        action_type: notice.actionType,
        details: notice.details.ru, // legacy fallback (trainer UI)
        details_en: notice.details.en,
        details_ru: notice.details.ru,
      });
      if (error) throw error;
      toast({
        title: en ? 'Email queued' : 'Письмо поставлено в очередь',
        description: en ? `It will go to ${email} in a few minutes` : `Уйдёт на ${email} через несколько минут`,
      });
    } catch (e) {
      console.error('Queue notification failed', e);
      toast({
        title: en ? 'Email was not queued' : 'Письмо не поставлено в очередь',
        description: en ? 'Please tell the client personally' : 'Сообщите клиенту лично',
        variant: 'destructive',
      });
    }
    setSending(false);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      data-testid="schedule-notify-prompt"
    >
      <div
        className="bg-card border border-border/50 rounded-2xl w-full max-w-sm mx-4 shadow-xl animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-5 pt-5 space-y-3 pb-5">
          <div className="flex justify-center text-primary">
            {email ? <Mail className="w-6 h-6" /> : <MailX className="w-6 h-6 text-muted-foreground" />}
          </div>
          {email ? (
            <>
              <p className="text-sm font-bold text-center">
                {en ? 'Email this change to the client?' : 'Отправить изменение клиенту на почту?'}
              </p>
              <p className="text-xs text-muted-foreground text-center">
                {en ? `${notice.clientName} will get an email at` : `${notice.clientName} получит письмо на`}{' '}
                <span className="text-foreground font-medium break-all">{email}</span>
              </p>
              <p className="text-[11px] text-muted-foreground/80 text-center">
                {en
                  ? 'Sent in a few minutes; several changes in a row arrive as one email.'
                  : 'Уйдёт через несколько минут; несколько изменений подряд придут одним письмом.'}
              </p>
              <button
                onClick={send}
                disabled={sending}
                className="w-full gradient-primary text-primary-foreground text-sm font-bold py-3 rounded-xl active:scale-[0.98] transition-transform disabled:opacity-60"
              >
                {en ? 'Send email' : 'Отправить на почту'}
              </button>
              <button
                onClick={onClose}
                className="w-full bg-secondary/50 text-muted-foreground text-sm font-medium py-3 rounded-xl active:scale-[0.98] transition-transform"
              >
                {en ? "Don't send" : 'Не отправлять'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-center">
                {en ? 'No email to notify' : 'Некуда отправить уведомление'}
              </p>
              <p className="text-xs text-muted-foreground text-center">
                {en
                  ? `${notice.clientName} has no confirmed email, so this change cannot be sent. Please tell the client personally.`
                  : `У клиента ${notice.clientName} нет подтверждённой почты, поэтому изменение отправить нельзя. Сообщите о нём лично.`}
              </p>
              <button
                onClick={onClose}
                className="w-full bg-secondary/50 text-foreground text-sm font-medium py-3 rounded-xl active:scale-[0.98] transition-transform"
              >
                {en ? 'Got it' : 'Понятно'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ScheduleNotifyPrompt;

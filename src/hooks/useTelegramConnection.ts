import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Returning from Telegram may resume a suspended mobile browser without a focus event.
export function useTelegramConnection(userId: string | undefined, enabled: boolean) {
  const query = useQuery({
    queryKey: ['telegram-connection', userId],
    enabled: enabled && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles')
        .select('telegram_chat_id, telegram_link_code')
        .eq('user_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => query.state.data?.telegram_chat_id ? false : 3000,
  });
  const { refetch } = query;
  useEffect(() => {
    if (!enabled || !userId) return;
    const check = () => {
      if (document.visibilityState === 'visible') void refetch({ cancelRefetch: false });
    };
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [enabled, userId, refetch]);
  return query;
}
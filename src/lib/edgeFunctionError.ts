import { FunctionsHttpError } from '@supabase/supabase-js';

export type Message = { en: string; ru: string };

/**
 * `supabase.functions.invoke` reports every failed call as
 * "Edge Function returned a non-2xx status code". The real reason is in the
 * response body, so read it before showing anything to the user.
 */
export async function readEdgeFunctionError(error: unknown): Promise<{ status: number | null; body: unknown }> {
  if (error instanceof FunctionsHttpError) {
    const status = error.context.status;
    let body: unknown = null;
    try {
      body = await error.context.json();
    } catch {
      body = null;
    }
    return { status, body };
  }
  return { status: null, body: null };
}

function serverError(body: unknown): string {
  const value = (body as { error?: unknown } | null)?.error;
  return typeof value === 'string' ? value : '';
}

/** Turn a failed signup call into words a client can act on. */
export function signupErrorMessage(status: number | null, body: unknown): Message {
  const server = serverError(body);

  if (server.includes('already registered')) {
    return {
      en: 'This phone number or email is already registered. Please sign in.',
      ru: 'Этот номер или email уже зарегистрирован. Войдите в систему.',
    };
  }
  if (server.includes('Security check failed')) {
    return {
      en: 'Security check failed. Please refresh the page and try again.',
      ru: 'Проверка «я не робот» не прошла. Обновите страницу и попробуйте ещё раз.',
    };
  }
  if (status === 400) {
    return {
      en: 'Please check your name, phone, email and password.',
      ru: 'Проверьте имя, телефон, email и пароль.',
    };
  }
  return {
    en: 'Registration failed. Please try again.',
    ru: 'Не удалось зарегистрироваться. Попробуйте ещё раз.',
  };
}

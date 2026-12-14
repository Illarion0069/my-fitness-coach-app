import { describe, it, expect } from 'vitest';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { readEdgeFunctionError, signupErrorMessage } from './edgeFunctionError';

const httpError = (status: number, body: unknown) =>
  new FunctionsHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

describe('readEdgeFunctionError', () => {
  it('reads the status and the server message out of a failed function call', async () => {
    const { status, body } = await readEdgeFunctionError(
      httpError(422, { error: 'User already registered' }),
    );
    expect(status).toBe(422);
    expect(body).toEqual({ error: 'User already registered' });
  });

  it('returns nothing useful for a plain network error', async () => {
    const { status, body } = await readEdgeFunctionError(new Error('Failed to fetch'));
    expect(status).toBeNull();
    expect(body).toBeNull();
  });
});

describe('signupErrorMessage', () => {
  it('tells the client the account already exists', () => {
    const m = signupErrorMessage(422, { error: 'User already registered' });
    expect(m.ru).toBe('Этот номер или email уже зарегистрирован. Войдите в систему.');
    expect(m.en).toContain('already registered');
  });

  it('names the robot check when that is what failed', () => {
    const m = signupErrorMessage(403, { error: 'Security check failed. Please refresh the page and try again.' });
    expect(m.ru).toContain('я не робот');
  });

  it('asks to check the form when the server rejected the details', () => {
    const m = signupErrorMessage(400, { error: 'Invalid registration details' });
    expect(m.ru).toBe('Проверьте имя, телефон, email и пароль.');
  });

  it('never shows the raw technical message', () => {
    const m = signupErrorMessage(null, null);
    expect(m.ru).toBe('Не удалось зарегистрироваться. Попробуйте ещё раз.');
    expect(m.ru).not.toContain('non-2xx');
  });
});

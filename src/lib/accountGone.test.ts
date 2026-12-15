import { describe, expect, it } from 'vitest';
import { isAccountGoneError } from './accountGone';

describe('isAccountGoneError', () => {
  it('treats a deleted account as gone', () => {
    expect(isAccountGoneError({ status: 403, code: 'user_not_found', message: 'User from sub claim in JWT does not exist' })).toBe(true);
    expect(isAccountGoneError({ status: 403, message: 'User from sub claim in JWT does not exist' })).toBe(true);
  });

  it('treats a revoked session as gone', () => {
    expect(isAccountGoneError({ status: 403, code: 'session_not_found', message: 'Session not found' })).toBe(true);
  });

  it('keeps the client signed in on network or unknown errors', () => {
    expect(isAccountGoneError(null)).toBe(false);
    expect(isAccountGoneError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isAccountGoneError({ status: 500, message: 'Internal error' })).toBe(false);
    expect(isAccountGoneError({ status: 0, name: 'AuthRetryableFetchError', message: 'Load failed' })).toBe(false);
  });
});

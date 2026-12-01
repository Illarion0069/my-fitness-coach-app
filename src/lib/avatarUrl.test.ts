import { describe, it, expect } from 'vitest';
import { avatarPath, avatarVersion, isSignatureFresh } from './avatarUrl';

describe('avatarPath', () => {
  it('reads a legacy public URL with cache-busting', () => {
    expect(avatarPath('https://x.supabase.co/storage/v1/object/public/avatars/u1/avatar.jpg?t=123')).toBe('u1/avatar.jpg');
  });
  it('reads a signed URL', () => {
    expect(avatarPath('https://x.supabase.co/storage/v1/object/sign/avatars/u1/a%20b.png?token=abc')).toBe('u1/a b.png');
  });
  it('accepts a bare storage path', () => {
    expect(avatarPath('u1/avatar.webp')).toBe('u1/avatar.webp');
  });
  it('ignores other buckets and foreign URLs', () => {
    expect(avatarPath('https://x.supabase.co/storage/v1/object/public/progress-photos/u1/a.jpg')).toBeNull();
    expect(avatarPath('https://lh3.googleusercontent.com/a/photo')).toBeNull();
    expect(avatarPath(null)).toBeNull();
  });
});

describe('avatarVersion', () => {
  it('keeps the t parameter', () => {
    expect(avatarVersion('https://x/storage/v1/object/public/avatars/u1/a.jpg?t=42')).toBe('42');
    expect(avatarVersion('u1/a.jpg')).toBeNull();
  });
});

describe('isSignatureFresh', () => {
  it('re-signs within 5 minutes of expiry', () => {
    expect(isSignatureFresh(10 * 60_000, 0)).toBe(true);
    expect(isSignatureFresh(4 * 60_000, 0)).toBe(false);
  });
});

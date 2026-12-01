import { describe, it, expect } from 'vitest';
import { progressPhotoPath } from './progressPhotoUrl';

describe('progressPhotoPath', () => {
  it('reads the path from a legacy public URL', () => {
    expect(progressPhotoPath('https://x.supabase.co/storage/v1/object/public/progress-photos/u1/a%20b.jpg')).toBe('u1/a b.jpg');
  });
  it('reads the path from a signed URL', () => {
    expect(progressPhotoPath('https://x.supabase.co/storage/v1/object/sign/progress-photos/u1/a.jpg?token=t')).toBe('u1/a.jpg');
  });
  it('ignores URLs from other buckets', () => {
    expect(progressPhotoPath('https://x.supabase.co/storage/v1/object/public/avatars/u1/a.jpg')).toBeNull();
  });
});

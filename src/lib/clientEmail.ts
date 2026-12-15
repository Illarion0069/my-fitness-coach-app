// Phone-registered legacy accounts carry a technical alias instead of a mailbox.
const PHONE_ALIAS_DOMAIN = '@phone.fitness.local';

/** The client's deliverable email, or '' when notifications cannot reach them. */
export function deliverableClientEmail(email?: string | null): string {
  const value = (email || '').trim();
  if (!/^\S+@\S+\.\S+$/.test(value)) return '';
  if (value.toLowerCase().endsWith(PHONE_ALIAS_DOMAIN)) return '';
  return value;
}

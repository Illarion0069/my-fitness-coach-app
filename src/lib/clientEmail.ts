// Phone-registered legacy accounts carry a technical alias instead of a mailbox.
const PHONE_ALIAS_DOMAIN = '@phone.fitness.local';

/** The client's deliverable email, or '' when notifications cannot reach them. */
export function deliverableClientEmail(email?: string | null): string {
  const value = (email || '').trim();
  if (!/^\S+@\S+\.\S+$/.test(value)) return '';
  if (value.toLowerCase().endsWith(PHONE_ALIAS_DOMAIN)) return '';
  return value;
}

/** Offer email only after a registered client's booking, never to guests or trainer preview. */
export function shouldOfferClientEmailAfterBooking({
  signedIn,
  isTrainer,
  profileLoaded,
  email,
}: {
  signedIn: boolean;
  isTrainer: boolean;
  profileLoaded: boolean;
  email?: string | null;
}): boolean {
  return signedIn && !isTrainer && profileLoaded && !deliverableClientEmail(email);
}

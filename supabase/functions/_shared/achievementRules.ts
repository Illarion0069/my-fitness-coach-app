export const CYPRUS_TIMEZONE = "Asia/Nicosia";

export function cyprusDateFromTimestamp(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-CA", { timeZone: CYPRUS_TIMEZONE });
}

// A score can qualify for rewards only when the server analyzed it on the
// same Cyprus calendar day that it describes. Backfilled scores do not count.
export function isEligibleNutritionScore(logDate: string, analyzedAt: string | null): boolean {
  return !!analyzedAt && cyprusDateFromTimestamp(analyzedAt) === logDate;
}

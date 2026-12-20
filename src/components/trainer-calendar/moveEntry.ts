/** Create the replacement before hiding the original occurrence. */
export async function moveRecurringDay(
  create: () => Promise<string>,
  exclude: () => Promise<void>,
  rollback: (id: string) => Promise<void>,
) {
  const id = await create();
  try {
    await exclude();
  } catch (error) {
    try { await rollback(id); } catch { throw new Error('Move failed; replacement cleanup failed. Refresh the calendar before retrying.'); }
    throw error;
  }
}

export function dragTime(top: number, slotHeight: number, start: number, last: number) {
  const minutes = Math.max(start, Math.min(last, Math.round((start + top / slotHeight * 30) / 30) * 30));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function edgeScroll(y: number, top: number, bottom: number) {
  const edge = Math.min(72, (bottom - top) / 4);
  if (y < top + edge) return -Math.ceil(12 * Math.min(1, Math.max(0, (top + edge - y) / edge)));
  if (y > bottom - edge) return Math.ceil(12 * Math.min(1, Math.max(0, (y - bottom + edge) / edge)));
  return 0;
}

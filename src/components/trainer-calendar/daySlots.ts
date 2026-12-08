// Trainer calendar display range: 06:00 through 23:00 at half-hour steps.
// Kept separate from client booking/working-hour rules so personal entries stay visible.
const START_HOUR = 6;
const END_HOUR = 23;

export const trainerDaySlots = Array.from(
  { length: (END_HOUR - START_HOUR) * 2 + 1 },
  (_, index) => {
    const totalMinutes = START_HOUR * 60 + index * 30;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60 === 0 ? '00' : '30';
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  },
);

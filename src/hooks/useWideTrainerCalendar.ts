import { useEffect, useState } from 'react';

// A rotated phone shares the desktop calendar, without changing other mobile views.
const WIDE_CALENDAR_QUERY = '(min-width: 1024px), (min-width: 640px) and (orientation: landscape)';

export function useWideTrainerCalendar() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_CALENDAR_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(WIDE_CALENDAR_QUERY);
    const update = () => setWide(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return wide;
}
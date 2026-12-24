import { format, isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { positionEntries, type TimelineEntry } from './DayTimeline';

interface CalendarDay {
  date: Date;
  entries: TimelineEntry[];
}

interface Props {
  lang: string;
  days: CalendarDay[];
  slots: string[];
  selectedDate: Date;
  onOpenDay: (date: Date, entryId?: string) => void;
  onSelectTime: (date: Date, time: string) => void;
}

const tones: Record<TimelineEntry['tone'], string> = {
  session: 'border-primary bg-primary/15',
  travel: 'border-[hsl(var(--calendar-travel))] bg-[hsl(var(--calendar-travel)/0.15)]',
  blocked: 'border-destructive bg-destructive/15',
  neutral: 'border-border bg-secondary',
  reload: 'border-[hsl(var(--calendar-reload))] bg-[hsl(var(--calendar-reload)/0.15)]',
  personal: 'border-[hsl(var(--calendar-personal))] bg-[hsl(var(--calendar-personal)/0.15)]',
  guest: 'border-[hsl(var(--calendar-travel))] bg-[hsl(var(--calendar-travel)/0.15)]',
};

const minutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + (minute || 0);
};

export default function WeekCalendar({ lang, days, slots, selectedDate, onOpenDay, onSelectTime }: Props) {
  const rowHeight = 22;
  const start = minutes(slots[0] || '06:00');
  const height = slots.length * rowHeight;
  const names = lang === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  return (
    <div className="border border-border rounded-lg bg-card" aria-label={lang === 'en' ? 'Week calendar' : 'Календарь недели'}>
      <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-border">
        <div className="flex items-end justify-center pb-3 text-[10px] tabular-nums text-muted-foreground">06–23</div>
        {days.map(({ date }) => (
          <Button key={format(date, 'yyyy-MM-dd')} variant="ghost" onClick={() => onOpenDay(date)}
            aria-label={`${lang === 'en' ? 'Open day' : 'Открыть день'} ${format(date, 'yyyy-MM-dd')}`}
            className={`h-16 rounded-none border-l border-border flex-col gap-0.5 ${isSameDay(date, selectedDate) ? 'bg-primary/5' : ''}`}>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{names[date.getDay()]}</span>
            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${isSameDay(date, new Date()) ? 'bg-primary text-primary-foreground' : 'text-foreground'}`}>{format(date, 'd')}</span>
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
        <div>
          {slots.map(slot => <div key={slot} style={{ height: rowHeight }} className="relative text-right pr-2 text-[10px] tabular-nums text-muted-foreground">{slot.endsWith(':00') && <span className="relative -top-1.5 bg-card">{slot}</span>}</div>)}
        </div>
        {days.map(({ date, entries }) => (
          <div key={format(date, 'yyyy-MM-dd')} className={`relative min-w-0 border-l border-border ${isSameDay(date, selectedDate) ? 'bg-primary/5' : ''}`} style={{ height }}>
            {slots.map((slot, index) => <Button key={slot} variant="ghost"
              aria-label={`${lang === 'en' ? 'Add event' : 'Добавить событие'} ${format(date, 'yyyy-MM-dd')} ${slot}`}
              onClick={() => onSelectTime(date, slot)}
              className={`absolute left-0 w-full rounded-none p-0 border-t ${slot.endsWith(':00') ? 'border-border' : 'border-border/40'}`}
              style={{ top: index * rowHeight, height: rowHeight }} />)}
            {positionEntries(entries).map(entry => {
              const from = Math.max(start, minutes(entry.time));
              const to = Math.min(start + slots.length * 30, minutes(entry.time) + Math.max(30, entry.durationMinutes));
              if (to <= from) return null;
              return <Button key={entry.id} variant="ghost" title={`${entry.title} · ${entry.time.slice(0, 5)}`}
                onClick={() => onOpenDay(date, entry.id)}
                className={`absolute z-10 block rounded-md border-l-[3px] border-y border-r border-border/30 px-1.5 py-1 text-left whitespace-normal overflow-hidden text-foreground ${tones[entry.tone]}`}
                style={{ top: (from - start) / 30 * rowHeight + 1, height: Math.max(20, (to - from) / 30 * rowHeight - 2), left: `calc(${entry.lane * 100 / entry.laneCount}% + 3px)`, width: `calc(${100 / entry.laneCount}% - 6px)` }}>
                {to - from > 30 && <span className="block text-[10px] tabular-nums leading-tight">{entry.time.slice(0, 5)}</span>}
                <span className="block truncate text-[11px] font-semibold leading-tight">{entry.title}</span>
              </Button>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
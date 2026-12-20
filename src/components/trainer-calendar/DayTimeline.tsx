import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Clock3, RotateCw, Trash2, X, GripVertical, Check, ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useWideTrainerCalendar } from '@/hooks/useWideTrainerCalendar';
import { Input } from '@/components/ui/input';
import { dragTime, edgeScroll } from './moveEntry';

export interface TimelineEntry {
  id: string;
  kind: 'session' | 'block';
  title: string;
  subtitle?: string;
  /** Guest request still waiting for the trainer's decision. */
  awaitingDecision?: boolean;
  time: string;
  durationMinutes: number;
  isRecurring: boolean;
  tone: 'session' | 'travel' | 'blocked' | 'neutral' | 'reload' | 'personal' | 'guest';
}

interface PositionedEntry extends TimelineEntry {
  startMinutes: number;
  endMinutes: number;
  lane: number;
  laneCount: number;
}

interface Props {
  initialExpandedId?: string | null;
  lang: string;
  slots: string[];
  entries: TimelineEntry[];
  isToday: boolean;
  onDeleteEntry: (entry: TimelineEntry) => void;
  onDeleteEntryDay: (entry: TimelineEntry) => void;
  onDeleteEntrySeries: (entry: TimelineEntry) => void;
  onSelectTime: (time: string) => void;
  onMoveEntry?: (entry: TimelineEntry, newTime: string) => void | Promise<void>;
  onMoveEntryDay?: (entry: TimelineEntry, newTime: string) => void | Promise<void>;
  onDecideEntry?: (entry: TimelineEntry, decision: 'confirm' | 'reject') => void;
}

const SNAP_MINUTES = 30;

const getMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + (minutes || 0);
};

const minutesToTime = (m: number) => {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
};

const snapToSlot = (minutes: number) => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;

const overlap = (a: PositionedEntry, b: PositionedEntry) => a.startMinutes < b.endMinutes && a.endMinutes > b.startMinutes;

export const positionEntries = (entries: TimelineEntry[]) => {
  const laidOut: PositionedEntry[] = [...entries]
    .sort((a, b) => getMinutes(a.time) - getMinutes(b.time) || b.durationMinutes - a.durationMinutes)
    .map((entry) => ({
      ...entry,
      startMinutes: getMinutes(entry.time),
      endMinutes: getMinutes(entry.time) + Math.max(entry.durationMinutes, 30),
      lane: 0,
      laneCount: 1,
    }));

  const active: Array<{ lane: number; endMinutes: number }> = [];

  laidOut.forEach((entry) => {
    for (let index = active.length - 1; index >= 0; index -= 1) {
      if (active[index].endMinutes <= entry.startMinutes) {
        active.splice(index, 1);
      }
    }
    let lane = 0;
    while (active.some((item) => item.lane === lane)) lane += 1;
    entry.lane = lane;
    active.push({ lane, endMinutes: entry.endMinutes });
  });

  laidOut.forEach((entry) => {
    const overlappingEntries = laidOut.filter((candidate) => overlap(entry, candidate));
    entry.laneCount = Math.max(...overlappingEntries.map((candidate) => candidate.lane + 1), 1);
  });

  return laidOut;
};

const toneClasses: Record<TimelineEntry['tone'], string> = {
  session: 'border-destructive/30 bg-destructive/15 text-foreground',
  travel: 'border-caution/30 bg-caution/15 text-foreground',
  blocked: 'border-destructive/20 bg-destructive/10 text-foreground',
  neutral: 'border-border bg-secondary text-foreground',
  reload: 'border-calendar-reload/30 bg-calendar-reload/15 text-foreground',
  personal: 'border-info/30 bg-info/15 text-foreground',
  guest: 'border-warning/40 bg-warning/15 text-foreground',
};

const DayTimeline = ({
  lang, slots, entries, isToday, initialExpandedId,
  onDeleteEntry, onDeleteEntryDay, onDeleteEntrySeries, onSelectTime, onMoveEntry, onMoveEntryDay, onDecideEntry,
}: Props) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingTime, setEditingTime] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{ entry: TimelineEntry; newTime: string } | null>(null);
  useEffect(() => {
    if (!initialExpandedId) return;
    const entry = entries.find(item => item.id === initialExpandedId);
    if (!entry) return;
    setExpandedId(entry.id);
    setEditingTime(entry.time.slice(0, 5));
  }, [initialExpandedId, entries]);

  // Drag state
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStartY = useRef(0);
  const dragPointerY = useRef(0);
  const dragContainerTop = useRef(0);
  const dragDelta = useRef(0);
  const [saving, setSaving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const dragStartTop = useRef(0);
  const dragEntryRef = useRef<TimelineEntry | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const desktop = useWideTrainerCalendar();
  const SLOT_HEIGHT = desktop ? 32 : 44;

  const positionedEntries = positionEntries(entries);
  const startMinutes = slots.length > 0 ? getMinutes(slots[0]) : 0;
  const totalHeight = Math.max(slots.length * SLOT_HEIGHT, SLOT_HEIGHT * 8);
  const endMinutes = startMinutes + slots.length * 30;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = isToday && nowMinutes >= startMinutes && nowMinutes <= startMinutes + slots.length * 30;

  const saveMove = async (entry: TimelineEntry, time: string, dayOnly: boolean) => {
    if (saving) return;
    setSaving(true);
    setMoveError(null);
    try {
      await (dayOnly ? onMoveEntryDay?.(entry, time) : onMoveEntry?.(entry, time));
      setPendingMove(null);
      setEditingTime(null);
      setExpandedId(null);
    } catch {
      setMoveError(lang === 'en' ? 'Could not move the event. Please retry.' : 'Не удалось перенести запись. Попробуйте ещё раз.');
    } finally { setSaving(false); }
  };

  const handlePointerStart = (e: React.PointerEvent, entry: TimelineEntry, currentTop: number) => {
    if (!onMoveEntry || saving || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartY.current = dragPointerY.current = e.clientY;
    dragStartTop.current = currentTop;
    dragContainerTop.current = containerRef.current?.getBoundingClientRect().top ?? 0;
    dragEntryRef.current = entry;
    dragDelta.current = 0;
    setDragId(entry.id);
    setDragOffsetY(0);
    setMoveError(null);
  };

  useEffect(() => {
    if (!dragId) return;
    let scrollParent: HTMLElement | null = containerRef.current?.parentElement ?? null;
    while (scrollParent && !(scrollParent.scrollHeight > scrollParent.clientHeight && /auto|scroll/.test(getComputedStyle(scrollParent).overflowY))) {
      scrollParent = scrollParent.parentElement;
    }
    const scroller = scrollParent ?? document.scrollingElement as HTMLElement;
    let frame = 0;
    let previous = 0;
    const update = () => {
      dragDelta.current = dragPointerY.current - dragStartY.current + dragContainerTop.current - (containerRef.current?.getBoundingClientRect().top ?? dragContainerTop.current);
      setDragOffsetY(dragDelta.current);
    };
    const tick = (stamp: number) => {
      const rect = scroller.getBoundingClientRect();
      const top = scrollParent ? Math.max(0, rect.top) : 0;
      const bottom = scrollParent ? Math.min(window.innerHeight, rect.bottom) : window.innerHeight;
      const speed = edgeScroll(dragPointerY.current, top, bottom);
      if (speed) scroller.scrollTop += speed * (previous ? Math.min(32, stamp - previous) / 16.67 : 1);
      previous = stamp;
      update();
      frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => { e.preventDefault(); dragPointerY.current = e.clientY; update(); };
    const finish = () => {
      update();
      const entry = dragEntryRef.current;
      const time = dragTime(dragStartTop.current + dragDelta.current, SLOT_HEIGHT, startMinutes, endMinutes - 30);
      if (entry && Math.abs(dragDelta.current) > 8 && time !== entry.time.slice(0, 5)) {
        if (entry.isRecurring && onMoveEntryDay) setPendingMove({ entry, newTime: time });
        else void saveMove(entry, time, false);
      }
      setDragId(null); setDragOffsetY(0); dragEntryRef.current = null;
    };
    const cancel = () => { setDragId(null); setDragOffsetY(0); dragEntryRef.current = null; };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', cancel);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [dragId, SLOT_HEIGHT, startMinutes, endMinutes, onMoveEntry, onMoveEntryDay]);

  // Time editor helpers
  const adjustTime = (currentTime: string, delta: number) => {
    const mins = getMinutes(currentTime) + delta;
    return minutesToTime(Math.max(0, Math.min(mins, 23 * 60 + 30)));
  };

  const startEditingTime = (entry: TimelineEntry) => {
    setEditingTime(entry.time.slice(0, 5));
    setExpandedId(entry.id);
  };

  const confirmTimeEdit = (entry: TimelineEntry) => {
    if (editingTime && /^\d{2}:\d{2}$/.test(editingTime) && onMoveEntry && editingTime !== entry.time.slice(0, 5)) {
      setMoveError(null);
      if (entry.isRecurring && onMoveEntryDay) setPendingMove({ entry, newTime: editingTime });
      else void saveMove(entry, editingTime, false);
    }
  };

  return (
    <>
    {moveError && <p role="alert" className="text-sm text-destructive">{moveError}</p>}
    <p className="mb-2 text-xs text-muted-foreground">{lang === 'en' ? 'Tap an event, enter its time and Save. Drag by the grip; hold near the screen edge to scroll.' : 'Нажмите запись, введите время и сохраните. Тяните за ручку; удерживайте у края экрана для прокрутки.'}</p>
    <div data-no-swipe className="rounded-lg border border-border bg-card pt-2 pb-20 lg:pb-2">
      <div className="grid grid-cols-[58px_minmax(0,1fr)]">
        <div className="border-r border-border/60 bg-secondary/20">
          {slots.map((slot) => (
            <div key={slot} style={{ height: SLOT_HEIGHT }} className="border-t border-border/60 pr-2 text-right text-[11px] lg:text-xs text-muted-foreground first:border-t-0">
              <span className="relative -top-2 inline-block rounded bg-card px-1">{slot}</span>
            </div>
          ))}
        </div>

        <div
          ref={containerRef}
          className="relative"
          style={{ height: totalHeight }}
        >
          {slots.map((slot, index) => (
            <Button variant="ghost"
              key={slot}
              type="button"
              onClick={() => onSelectTime(slot)}
              className="absolute left-0 right-0 w-full rounded-none border-t border-border/60 text-left transition-colors hover:bg-secondary/30 first:border-t-0"
              style={{ top: index * SLOT_HEIGHT, height: SLOT_HEIGHT }}
              aria-label={lang === 'en' ? `Add event at ${slot}` : `Добавить событие на ${slot}`}
            />
          ))}

          {showNowLine && (
            <div className="pointer-events-none absolute left-0 right-0 z-10" style={{ top: ((nowMinutes - startMinutes) / 30) * SLOT_HEIGHT }}>
              <div className="h-px bg-primary/70" />
              <div className="absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full bg-primary" />
            </div>
          )}

          {/* Backdrop to close expanded card */}
          {expandedId && (
            <div
              className="absolute inset-0 z-[25]"
              style={{ height: totalHeight }}
              onClick={() => { setExpandedId(null); setEditingTime(null); }}
            />
          )}

          {positionedEntries.map((entry) => {
            const visibleStart = Math.max(entry.startMinutes, startMinutes);
            const visibleEnd = Math.min(entry.endMinutes, endMinutes);
            const baseTop = ((visibleStart - startMinutes) / 30) * SLOT_HEIGHT + 2;
            const baseHeight = Math.max(((visibleEnd - visibleStart) / 30) * SLOT_HEIGHT - 4, 32);
            const isExpanded = expandedId === entry.id;
            const isDragging = dragId === entry.id;
            const top = isDragging ? baseTop + dragOffsetY : baseTop;
            const width = `calc(${100 / entry.laneCount}% - 8px)`;
            const left = `calc(${(100 / entry.laneCount) * entry.lane}% + 4px)`;
            const compact = baseHeight < 70;

            const snapPreviewMinutes = isDragging
              ? snapToSlot(startMinutes + (top / SLOT_HEIGHT) * 30)
              : null;
            const snapPreviewTime = snapPreviewMinutes !== null ? dragTime(top, SLOT_HEIGHT, startMinutes, endMinutes - 30) : null;

            return (
              <div
                key={entry.id}
                className={cn(
                  'absolute rounded-xl border shadow-sm transition-[height,box-shadow]',
                  toneClasses[entry.tone],
                  isExpanded && 'z-30 bg-card ring-2 ring-primary/30 shadow-lg',
                  isDragging && 'z-40 shadow-xl opacity-90 scale-[1.03]',
                  !isDragging && !isExpanded && 'z-20',
                )}
                style={{
                  top,
                  left,
                  width,
                  height: isExpanded ? 'auto' : baseHeight,
                  minHeight: baseHeight,
                  transition: isDragging ? 'box-shadow 0.15s, transform 0.1s' : undefined,
                }}
              >
                <div className="flex items-start">
                  {onMoveEntry && (
                    <button
                      type="button"
                      aria-label={lang === 'en' ? `Drag ${entry.title}` : `Перетащить ${entry.title}`}
                      style={{ touchAction: 'none' }}
                      className="flex items-center justify-center w-8 h-full min-h-[36px] shrink-0 cursor-grab active:cursor-grabbing text-muted-foreground/40"
                      onPointerDown={(e) => handlePointerStart(e, entry, baseTop)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isDragging) return;
                      if (expandedId === entry.id) {
                        setExpandedId(null);
                        setEditingTime(null);
                      } else {
                        startEditingTime(entry);
                      }
                    }}
                    className="flex-1 px-1.5 py-2 lg:py-1 text-left min-w-0"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <p className="min-w-0 truncate text-[11px] lg:text-xs font-semibold leading-tight">{entry.title}</p>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {entry.isRecurring && <RotateCw className="h-3 w-3 opacity-70" />}
                        {isExpanded && <X className="h-3 w-3 opacity-50" />}
                      </div>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] opacity-75">
                      <Clock3 className="h-3 w-3 shrink-0" />
                      {isDragging && snapPreviewTime ? (
                        <span className="font-bold text-primary">{snapPreviewTime}</span>
                      ) : (
                        <span>{entry.time.slice(0, 5)}</span>
                      )}
                      {!compact && <span>· {entry.durationMinutes} {lang === 'en' ? 'min' : 'мин'}</span>}
                    </div>
                    {!compact && !isExpanded && entry.subtitle && (
                      <p className="mt-0.5 overflow-hidden text-[10px] leading-tight opacity-70">{entry.subtitle}</p>
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-2 pb-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                    {onMoveEntry && editingTime && (
                      <div className="flex items-center gap-1.5 bg-secondary/50 rounded-lg px-2 py-1.5">
                        <Clock3 className="h-3 w-3 text-muted-foreground shrink-0" />
                        <button
                          aria-label={lang === 'en' ? 'Earlier by 30 minutes' : 'Раньше на 30 минут'}
                          onClick={() => setEditingTime(adjustTime(editingTime, -30))}
                          className="h-6 w-6 flex items-center justify-center rounded-md bg-card border border-border text-xs"
                        >
                          <ChevronDown className="h-3 w-3" />
                        </button>
                        <Input type="time" step={1800} value={editingTime} disabled={saving}
                          aria-label={lang === 'en' ? 'New event time' : 'Новое время записи'}
                          onChange={(e) => setEditingTime(e.target.value)} className="h-10 min-w-0 flex-1 px-1 text-sm" />
                        <button
                          aria-label={lang === 'en' ? 'Later by 30 minutes' : 'Позже на 30 минут'}
                          onClick={() => setEditingTime(adjustTime(editingTime, 30))}
                          className="h-6 w-6 flex items-center justify-center rounded-md bg-card border border-border text-xs"
                        >
                          <ChevronUp className="h-3 w-3" />
                        </button>
                        {editingTime !== entry.time.slice(0, 5) && (
                          <button
                            disabled={saving || !editingTime}
                            onClick={() => confirmTimeEdit(entry)}
                            className="ml-auto h-10 px-2 flex items-center gap-1 justify-center rounded-md bg-primary text-primary-foreground"
                          >
                            <Check className="h-3 w-3" />{lang === 'en' ? 'Save' : 'Сохранить'}
                          </button>
                        )}
                      </div>
                    )}

                    {entry.awaitingDecision && onDecideEntry && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() => { onDecideEntry(entry, 'confirm'); setExpandedId(null); setEditingTime(null); }}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[10px] font-medium text-primary-foreground"
                        >
                          <Check className="h-3 w-3" />
                          {lang === 'en' ? 'Confirm' : 'Подтвердить'}
                        </button>
                        <button
                          onClick={() => { onDecideEntry(entry, 'reject'); setExpandedId(null); setEditingTime(null); }}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-[10px] font-medium"
                        >
                          <X className="h-3 w-3" />
                          {lang === 'en' ? 'Decline' : 'Отклонить'}
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {!entry.isRecurring ? (
                        <button
                          onClick={() => { onDeleteEntry(entry); setExpandedId(null); setEditingTime(null); }}
                          className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 bg-destructive/10 px-2 py-1 text-[10px] font-medium text-destructive"
                        >
                          <Trash2 className="h-3 w-3" />
                          {lang === 'en' ? 'Delete' : 'Удалить'}
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => { onDeleteEntryDay(entry); setExpandedId(null); setEditingTime(null); }}
                            className="rounded-lg border border-border bg-card px-2 py-1 text-[10px] font-medium"
                          >
                            {lang === 'en' ? 'Delete this day' : 'Удалить этот день'}
                          </button>
                          <button
                            onClick={() => { onDeleteEntrySeries(entry); setExpandedId(null); setEditingTime(null); }}
                            className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 bg-destructive/10 px-2 py-1 text-[10px] font-medium text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                            {lang === 'en' ? 'Delete series' : 'Удалить серию'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {entries.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
              {lang === 'en' ? 'No events yet — tap any slot to add one.' : 'Событий пока нет — нажми на любой слот, чтобы добавить.'}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* iPhone-style move confirmation modal for recurring entries */}
    {pendingMove && createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50" onClick={() => { if (!saving) setPendingMove(null); }}>
        <div
          className="w-full max-w-sm mx-4 space-y-2 animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="rounded-2xl bg-card border border-border overflow-hidden">
            {moveError && <p role="alert" className="p-3 text-sm text-destructive">{moveError}</p>}
            <div className="px-4 py-3 text-center border-b border-border">
              <p className="text-xs text-muted-foreground">
                {lang === 'en'
                  ? `Move "${pendingMove.entry.title}" to ${pendingMove.newTime}?`
                  : `Перенести «${pendingMove.entry.title}» на ${pendingMove.newTime}?`}
              </p>
            </div>
            <button
              className="w-full px-4 py-3 text-sm font-medium text-primary border-b border-border hover:bg-secondary/50 transition-colors"
              disabled={saving}
              onClick={() => void saveMove(pendingMove.entry, pendingMove.newTime, true)}
            >
              {lang === 'en' ? 'Move this day only' : 'Перенести только этот день'}
            </button>
            <button
              className="w-full px-4 py-3 text-sm font-medium text-primary hover:bg-secondary/50 transition-colors"
              disabled={saving}
              onClick={() => void saveMove(pendingMove.entry, pendingMove.newTime, false)}
            >
              {lang === 'en' ? 'Move entire series' : 'Перенести всю серию'}
            </button>
          </div>
          <button
            className="w-full rounded-2xl bg-card border border-border px-4 py-3 text-sm font-semibold text-primary hover:bg-secondary/50 transition-colors"
            onClick={() => { if (!saving) setPendingMove(null); }}
          >
            {lang === 'en' ? 'Cancel' : 'Отмена'}
          </button>
        </div>
      </div>, document.body
    )}
  </>
  );
};

export default DayTimeline;

import { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, TrendingUp, TrendingDown, Minus, Pencil, Trash2, Check } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';



interface Measurement {
  id: string;
  measured_at: string;
  weight_kg: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  left_arm_cm: number | null;
  right_arm_cm: number | null;
  left_leg_cm: number | null;
  right_leg_cm: number | null;
  notes: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  measurements: Measurement[];
  lang: string;
  editable?: boolean;
  initialAdd?: boolean;
  onChanged?: () => void;
  /** Target user whose measurements are recorded — enables the "Add measurement" form */
  userId?: string;
}



const METRICS = [
  { key: 'weight_kg', en: 'Weight', ru: 'Вес', unit: 'kg' },
  { key: 'chest_cm', en: 'Chest', ru: 'Грудь', unit: 'cm' },
  { key: 'waist_cm', en: 'Waist', ru: 'Талия', unit: 'cm' },
  { key: 'hips_cm', en: 'Hips', ru: 'Бёдра', unit: 'cm' },
  { key: 'left_arm_cm', en: 'L.Arm', ru: 'Л.Рука', unit: 'cm' },
  { key: 'right_arm_cm', en: 'R.Arm', ru: 'П.Рука', unit: 'cm' },
  { key: 'left_leg_cm', en: 'L.Leg', ru: 'Л.Нога', unit: 'cm' },
  { key: 'right_leg_cm', en: 'R.Leg', ru: 'П.Нога', unit: 'cm' },
] as const;

type MetricKey = typeof METRICS[number]['key'];

const TIME_RANGES = [
  { key: '3m', en: '3 mon', ru: '3 мес', months: 3 },
  { key: '6m', en: '6 mon', ru: '6 мес', months: 6 },
  { key: '1y', en: '1 year', ru: '1 год', months: 12 },
  { key: 'all', en: 'All', ru: 'Все', months: 999 },
];

const HISTORY_PREVIEW = 4;

const BodyMeasurementsDetail = ({ open, onClose, measurements, lang, editable = false, onChanged, userId, initialAdd: _initialAdd = false }: Props) => {
  const { toast } = useToast();
  const [activeMetric, setActiveMetric] = useState<MetricKey>('weight_kg');
  const [timeRange, setTimeRange] = useState('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Nicosia', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [newDate, setNewDate] = useState(today);
  const [newValues, setNewValues] = useState<Record<string, string>>({});
  const [showAllHistory, setShowAllHistory] = useState(false);

  const latestByMetric = useMemo(() => {
    const sorted = [...measurements].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
    return Object.fromEntries(METRICS.map(m => [m.key, sorted.find(row => row[m.key] != null)])) as Partial<Record<MetricKey, Measurement>>;
  }, [measurements]);

  const addMeasurement = async () => {
    if (!userId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const row: Record<string, any> = { user_id: userId, trainer_user_id: user.id, measured_at: newDate };
    const value = Number((newValues[activeMetric] || '').trim().replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) {
      toast({ title: lang === 'en' ? 'Enter a valid value' : 'Введите корректное значение', variant: 'destructive' });
      return;
    }
    row[activeMetric] = value;
    setSaving(true);
    const { error } = await supabase.from('body_measurements').insert(row as any);
    setSaving(false);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: lang === 'en' ? 'Measurements saved' : 'Замеры сохранены' });
    setNewValues(values => ({ ...values, [activeMetric]: '' }));
    onChanged?.();
  };


  const metric = METRICS.find(m => m.key === activeMetric) ?? METRICS[0];
  const range = TIME_RANGES.find(r => r.key === timeRange) ?? TIME_RANGES[3];

  const startEdit = (m: Measurement) => {
    const val = m[activeMetric as keyof Measurement] as number | null;
    setEditingId(m.id);
    setEditValue(val != null ? String(val) : '');
  };

  const saveEdit = async (id: string) => {
    const parsed = editValue.trim() === '' ? null : parseFloat(editValue.replace(',', '.'));
    if (editValue.trim() !== '' && (parsed == null || isNaN(parsed))) {
      toast({ title: lang === 'en' ? 'Invalid number' : 'Неверное число', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('body_measurements')
      .update({ [activeMetric]: parsed } as any)
      .eq('id', id);
    setSaving(false);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: lang === 'en' ? 'Saved' : 'Сохранено' });
    setEditingId(null);
    onChanged?.();
  };

  const deleteEntry = async (id: string) => {
    if (!confirm(lang === 'en' ? 'Delete this measurement entry?' : 'Удалить эту запись замеров?')) return;
    const { error } = await supabase.from('body_measurements').delete().eq('id', id);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: lang === 'en' ? 'Deleted' : 'Удалено' });
    onChanged?.();
  };


  const filtered = useMemo(() => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - range.months);
    return measurements
      .filter(m => {
        const val = m[activeMetric as keyof Measurement] as number | null;
        if (val == null) return false;
        if (range.months < 999) return new Date(m.measured_at) >= cutoff;
        return true;
      })
      .slice()
      .sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());
  }, [measurements, activeMetric, timeRange, range.months]);

  const chartData = useMemo(() => {
    // Check if there are duplicate dates
    const dateStrings = filtered.map(m => m.measured_at);
    const hasDuplicateDates = new Set(dateStrings).size < dateStrings.length;

    return filtered.map((m, i) => {
      const d = new Date(m.measured_at);
      let label: string;
      if (hasDuplicateDates) {
        // Use "date #index" to differentiate same-day entries
        const sameDay = filtered.filter(f => f.measured_at === m.measured_at);
        if (sameDay.length > 1) {
          const idx = sameDay.indexOf(m) + 1;
          label = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'short' }) + ` #${idx}`;
        } else {
          label = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'short' });
        }
      } else {
        label = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'short' });
      }
      return {
        date: label,
        value: m[activeMetric as keyof Measurement] as number,
      };
    });
  }, [filtered, activeMetric, lang]);

  // History keeps only rows that actually carry a value for the selected metric,
  // so partial saves for other body parts never clutter the list as "no value".
  const historyRows = useMemo(
    () =>
      [...measurements]
        .filter(m => (m[activeMetric as keyof Measurement] as number | null) != null)
        .sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime()),
    [measurements, activeMetric],
  );

  const grouped = useMemo(() => {
    const sorted = showAllHistory ? historyRows : historyRows.slice(0, HISTORY_PREVIEW);

    const groups: { label: string; items: Measurement[] }[] = [];
    sorted.forEach(m => {
      const d = new Date(m.measured_at);
      const label = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { month: 'long', year: 'numeric' });
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(m);
      } else {
        groups.push({ label, items: [m] });
      }
    });
    return groups;
  }, [historyRows, showAllHistory, lang]);


  // Min/max for Y axis
  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 100];
    const vals = chartData.map(d => d.value);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.15, 2);
    return [Math.floor(min - pad), Math.ceil(max + pad)];
  }, [chartData]);

  const trend = useMemo(() => {
    if (chartData.length < 2) return null;
    const first = chartData[0].value;
    const last = chartData[chartData.length - 1].value;
    return last - first;
  }, [chartData]);

  if (!open) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="measurements-detail"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] bg-background flex flex-col"
        >
          {/* Header */}
          <div
            className="flex items-center gap-3 px-4 py-3 border-b border-border/30"
            style={{ paddingTop: 'max(env(safe-area-inset-top, 16px), 16px)' }}
          >
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h2 className="text-base font-bold font-heading flex-1">
              {lang === 'en' ? 'Body Progress' : 'Замеры тела'}
            </h2>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto" onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
            <div className="px-4 pt-3 pb-4 space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {METRICS.map(m => {
                  const previous = latestByMetric[m.key]?.[m.key];
                  return (
                    <Button
                      key={m.key}
                      variant="outline"
                      aria-pressed={activeMetric === m.key}
                      aria-label={lang === 'en' ? m.en : m.ru}
                      disabled={saving}
                      onClick={() => { setActiveMetric(m.key); setEditingId(null); }}
                      className={`h-16 min-w-0 px-1 flex-col gap-0.5 whitespace-normal rounded-2xl font-medium transition-all ${
                        activeMetric === m.key
                          ? 'bg-primary/10 border-primary/50 text-primary hover:bg-primary/15 hover:text-primary'
                          : 'text-muted-foreground hover:text-foreground border-border/60'
                      }`}
                    >
                      <span className="text-[11px] leading-none">{lang === 'en' ? m.en : m.ru}</span>
                      <span className="text-base font-bold leading-none">{previous ?? '—'}</span>
                      <span className="text-[10px] leading-none opacity-70">{m.unit}</span>
                    </Button>
                  );
                })}
              </div>
              {userId && (
                <form onSubmit={e => { e.preventDefault(); if (!saving) void addMeasurement(); }} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="measurement-value" className="text-sm font-semibold">{lang === 'en' ? metric.en : metric.ru} · {metric.unit}</label>
                    <span className="text-xs text-muted-foreground">
                      {lang === 'en' ? 'Previous' : 'Предыдущий'}: {latestByMetric[activeMetric]?.[activeMetric] ?? '—'} {metric.unit}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="measurement-value"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0.0"
                      value={newValues[activeMetric] || ''}
                      disabled={saving}
                      onChange={e => setNewValues(v => ({ ...v, [activeMetric]: e.target.value }))}
                      className="h-12 min-w-0 flex-1 text-xl font-semibold rounded-xl"
                    />
                    <Button type="submit" disabled={saving || !(newValues[activeMetric] || '').trim()} className="h-12 px-5 rounded-xl">
                      <Check />{saving ? (lang === 'en' ? 'Saving…' : 'Сохраняем…') : (lang === 'en' ? 'Save' : 'Сохранить')}
                    </Button>
                  </div>
                  <div className="flex items-center gap-3">
                    <label htmlFor="measurement-date" className="text-sm text-muted-foreground">{lang === 'en' ? 'Date' : 'Дата'}</label>
                    <Input id="measurement-date" type="date" value={newDate} max={today()} disabled={saving} onChange={e => setNewDate(e.target.value)} className="h-10 w-auto min-w-0 text-sm rounded-xl" />
                  </div>
                </form>
              )}
            </div>

            {/* Current value + trend */}
            {chartData.length > 0 && (
              <div className="px-4 pb-2 flex items-end gap-2">
                <span className="text-2xl font-extrabold font-heading">
                  {chartData[chartData.length - 1].value}
                </span>
                <span className="text-sm text-muted-foreground mb-1">{metric.unit}</span>
                {trend != null && (
                  <span className={`flex items-center gap-0.5 text-xs font-bold mb-1 ${
                    trend < 0 ? 'text-success' : trend > 0 ? 'text-destructive' : 'text-muted-foreground'
                  }`}>
                    {trend < 0 ? <TrendingDown className="w-3.5 h-3.5" /> : trend > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                    {trend > 0 ? '+' : ''}{trend.toFixed(1)}
                  </span>
                )}
              </div>
            )}

            {/* Time range pills */}
            <div className="flex gap-1.5 px-4 pb-3">
              {TIME_RANGES.map(r => (
                <button
                  key={r.key}
                  onClick={() => setTimeRange(r.key)}
                  className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold transition-colors ${
                    timeRange === r.key
                      ? 'bg-primary/20 text-primary border border-primary/40'
                      : 'bg-secondary/30 text-muted-foreground'
                  }`}
                >
                  {lang === 'en' ? r.en : r.ru}
                </button>
              ))}
            </div>

            {/* Chart */}
            <div className="px-2 pb-4">
              {chartData.length >= 1 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData} margin={{ top: 5, right: 15, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={yDomain}
                      tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      labelStyle={{ color: 'hsl(var(--muted-foreground))' }}
                      formatter={(value: number) => [`${value} ${metric.unit}`, lang === 'en' ? metric.en : metric.ru]}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: 'hsl(var(--primary))', strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: 'hsl(var(--primary))' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-xs text-muted-foreground">
                  {lang === 'en' ? 'Not enough data for chart' : 'Недостаточно данных для графика'}
                </div>
              )}
            </div>

            {/* History grouped by month */}
            <div className="px-4 pb-8 space-y-4">
              {grouped.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  {lang === 'en' ? 'No measurements yet' : 'Замеров пока нет'}
                </p>
              )}
              {grouped.map(g => (
                <div key={g.label}>
                  <p className="text-xs font-bold text-foreground capitalize mb-1.5">{g.label}</p>
                  <div className="space-y-1">
                    {g.items.map((m, i) => {
                      const rawVal = m[activeMetric as keyof Measurement] as number | null;
                      const val = rawVal;
                      const nextVal = g.items[i + 1]
                        ? (g.items[i + 1][activeMetric as keyof Measurement] as number | null)
                        : null;
                      const isEditing = editingId === m.id;
                      return (
                        <div key={m.id} className="flex items-center justify-between gap-2 py-2 border-b border-border/20">
                          <span className="text-sm text-muted-foreground shrink-0">
                            {new Date(m.measured_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.1"
                                autoFocus
                                value={editValue}
                                onChange={e => setEditValue(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') saveEdit(m.id); if (e.key === 'Escape') setEditingId(null); }}
                                placeholder={metric.unit}
                                className="w-20 bg-background border border-primary/50 rounded-md px-2 py-1 text-sm text-right focus:outline-none"
                              />
                              <span className="text-[10px] text-muted-foreground">{metric.unit}</span>
                              <button
                                onClick={() => saveEdit(m.id)}
                                disabled={saving}
                                className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="w-7 h-7 rounded-md bg-secondary/60 text-muted-foreground flex items-center justify-center"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              {val != null ? (
                                <>
                                  <span className="text-lg font-extrabold">{val}</span>
                                  <span className="text-[10px] text-muted-foreground">{metric.unit}</span>
                                  {nextVal != null && (
                                    <span className={`text-[10px] font-bold ${
                                      val > nextVal ? 'text-destructive' : val < nextVal ? 'text-success' : 'text-muted-foreground'
                                    }`}>
                                      {val > nextVal ? '+' : ''}{(val - nextVal).toFixed(1)}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-sm text-muted-foreground/50 italic">
                                  {lang === 'en' ? 'no value' : 'нет данных'}
                                </span>
                              )}
                              {editable && (
                                <>
                                  <button
                                    onClick={() => startEdit(m)}
                                    className="ml-1 w-7 h-7 rounded-md bg-secondary/60 text-muted-foreground hover:text-primary hover:bg-secondary flex items-center justify-center transition-colors"
                                    aria-label={lang === 'en' ? 'Edit' : 'Изменить'}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => deleteEntry(m.id)}
                                    className="w-7 h-7 rounded-md bg-secondary/60 text-muted-foreground hover:text-destructive hover:bg-secondary flex items-center justify-center transition-colors"
                                    aria-label={lang === 'en' ? 'Delete' : 'Удалить'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                  </div>
                </div>
              ))}
              {historyRows.length > HISTORY_PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAllHistory(v => !v)}
                  className="w-full rounded-xl border border-border/60 bg-secondary/20 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showAllHistory
                    ? (lang === 'en' ? 'Show less' : 'Свернуть')
                    : (lang === 'en'
                        ? `Show all ${historyRows.length} entries`
                        : `Показать все записи (${historyRows.length})`)}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default BodyMeasurementsDetail;

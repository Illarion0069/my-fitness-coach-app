import { isUnlimited, unlimitedDaysLeft, unlimitedPeriod, unlimitedState } from '../../../supabase/functions/_shared/unlimitedMembership';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { motion, Reorder } from 'framer-motion';
import { Users, Send, UserPlus, LogOut, GripVertical, CalendarDays, Search, X, BarChart3, Download, ChevronDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import StoredAvatarImg from '@/components/StoredAvatarImg';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { escapeCsvCell } from '@/lib/csv';
import { isUnlimitedPrice, packageAssignment } from '@/lib/packageAssignment';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import DraggableClientRow from '@/components/DraggableClientRow';
import TrainerCalendar from '@/components/TrainerCalendar';
import ClientDetailAccordion from '@/components/ClientDetailAccordion';
import FinanceStatsView from '@/components/FinanceStatsView';
// import GuestChatRequests from '@/components/GuestChatRequests'; // frozen: chat feature disabled for now

import AvatarTierBadge, { highestTierFromKeys, tierRingClass, type Tier } from '@/components/AvatarTierBadge';

interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  avatar_url: string | null;
  archived_at: string | null;
  archive_reason: string | null;
  reactivation_sent_at: string | null;
  nutrition_goal?: string | null;
}

interface ClientPackage {
  id: string;
  user_id: string;
  package_name: string;
  total_sessions: number;
  used_sessions: number;
  is_active: boolean;
  price_paid: number | null;
  package_type?: string | null;
  activated_at?: string | null;
  created_at?: string | null;
}

const AdminSection = () => {
  const { lang } = useLanguage();
  const { signOut } = useAuth();
  const { toast } = useToast();
  const [clients, setClients] = useState<Profile[]>([]);
  const [clientOrder, setClientOrder] = useState<string[]>([]);
  const [packages, setPackages] = useState<Record<string, ClientPackage[]>>({});
  const [memberships, setMemberships] = useState<Record<string, ClientPackage[]>>({});
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddClient, setShowAddClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [inviting, setInviting] = useState(false);
  const [viewMode, setViewMode] = useState<'clients' | 'calendar' | 'stats'>('clients');
  const [allSessions, setAllSessions] = useState<{ user_id: string; session_date: string; is_recurring: boolean; recurrence_day: number | null }[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [archiveView, setArchiveView] = useState<'active' | 'archived'>('active');
  const [tiersByUser, setTiersByUser] = useState<Record<string, Tier>>({});

  const fetchSupplementalData = useCallback(async () => {
    const [{ data: pkgData }, { data: sessData }, { data: achData }] = await Promise.all([
      supabase.from('client_packages').select('*').order('created_at', { ascending: false }),
      supabase.from('scheduled_sessions').select('user_id, session_date, is_recurring, recurrence_day'),
      supabase.from('client_achievements').select('user_id, achievement_key').like('achievement_key', 'nutrition_quality_week_%'),
    ]);

    // Session packages and Unlimited memberships are kept apart: every balance
    // calculation below sees session packages only.
    const grouped: Record<string, ClientPackage[]> = {};
    const groupedMemberships: Record<string, ClientPackage[]> = {};
    ((pkgData || []) as ClientPackage[]).forEach((p) => {
      const target = isUnlimited(p) ? groupedMemberships : grouped;
      if (!target[p.user_id]) target[p.user_id] = [];
      target[p.user_id].push(p);
    });
    setMemberships(groupedMemberships);

    const keysByUser: Record<string, string[]> = {};
    ((achData || []) as { user_id: string; achievement_key: string }[]).forEach((a) => {
      if (!keysByUser[a.user_id]) keysByUser[a.user_id] = [];
      keysByUser[a.user_id].push(a.achievement_key);
    });
    const tiers: Record<string, Tier> = {};
    for (const uid of Object.keys(keysByUser)) tiers[uid] = highestTierFromKeys(keysByUser[uid]);
    setTiersByUser(tiers);

    setPackages(grouped);
    setAllSessions((sessData || []) as { user_id: string; session_date: string; is_recurring: boolean; recurrence_day: number | null }[]);
  }, []);

  const fetchBaseData = useCallback(async () => {
    const [{ data: profileData }, { data: orderData }] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('trainer_client_order').select('*').limit(1).maybeSingle(),
    ]);

    const fetched = (profileData || []) as Profile[];
    setClients(fetched);

    const savedOrder: string[] = (orderData as any)?.client_order || [];
    const existingIds = new Set(savedOrder);
    const newIds = fetched.map(c => c.user_id).filter(id => !existingIds.has(id));
    const validIds = savedOrder.filter(id => fetched.some(c => c.user_id === id));
    setClientOrder([...validIds, ...newIds]);
  }, []);

  const fetchData = useCallback(async (initial = false) => {
    if (initial) {
      setLoading(true);
      try {
        await fetchBaseData();
      } finally {
        setLoading(false);
      }
      void fetchSupplementalData();
      return;
    }

    await Promise.all([fetchBaseData(), fetchSupplementalData()]);
  }, [fetchBaseData, fetchSupplementalData]);

  const saveClientOrder = useCallback(async (order: string[]) => {
    const { data: existing } = await supabase
      .from('trainer_client_order')
      .select('id')
      .limit(1)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('trainer_client_order')
        .update({ client_order: order, updated_at: new Date().toISOString() })
        .eq('id', (existing as any).id);
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from('trainer_client_order')
          .insert({ trainer_user_id: user.id, client_order: order });
      }
    }
  }, []);

  const handleReorder = (newOrder: string[]) => {
    setClientOrder(newOrder);
    saveClientOrder(newOrder);
  };

  useEffect(() => { void fetchData(true); }, [fetchData]);

  const addSession = async (pkgId: string, delta: number) => {
    const allPkgs = Object.values(packages).flat();
    const pkg = allPkgs.find((p) => p.id === pkgId);
    if (!pkg) return;
    // delta > 0 → grant a session (remaining goes up, used goes down)
    // delta < 0 → deduct a session (remaining goes down, used goes up, debt allowed)
    const usedDelta = -delta;
    const newUsed = Math.max(0, pkg.used_sessions + usedDelta);
    if (newUsed === pkg.used_sessions) return;
    const { error } = await supabase
      .from('client_packages')
      .update({ used_sessions: newUsed })
      .eq('id', pkgId);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    const key = `manual_adjust_${pkgId}_${Date.now()}`;
    await supabase.from('session_ledger').insert({
      user_id: pkg.user_id,
      package_id: pkgId,
      delta: usedDelta,
      reason: 'manual_adjust',
      used_before: pkg.used_sessions,
      used_after: newUsed,
      idempotency_key: key,
    });
    fetchData();
  };

  const deletePackage = async (pkgId: string) => {
    await supabase.from('client_packages').delete().eq('id', pkgId);
    fetchData();
    toast({ title: lang === 'en' ? 'Package deleted' : 'Пакет удалён' });
  };


  const deleteClient = async (client: Profile) => {
    try {
      const { data, error } = await supabase.functions.invoke('delete-client', {
        body: { client_user_id: client.user_id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      fetchData();
      toast({ title: lang === 'en' ? 'Client deleted' : 'Клиент удалён', description: client.full_name });
    } catch (e: any) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: e.message, variant: 'destructive' });
    }
  };

  const archiveClient = async (client: Profile) => {
    const { error } = await supabase
      .from('profiles')
      .update({ archived_at: new Date().toISOString() })
      .eq('user_id', client.user_id);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    setSelectedClient(null);
    fetchData();
    toast({
      title: lang === 'en' ? 'Moved to archive' : 'В архиве',
      description: client.full_name,
    });
  };

  const unarchiveClient = async (client: Profile) => {
    const { error } = await supabase
      .from('profiles')
      .update({ archived_at: null, archive_reason: null })
      .eq('user_id', client.user_id);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    fetchData();
    toast({
      title: lang === 'en' ? 'Restored to active' : 'Возвращён в активные',
      description: client.full_name,
    });
  };

  const weeklySessionCounts = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() + mondayOffset);
    const sunday = new Date(monday);
    sunday.setDate(sunday.getDate() + 6);

    const counts: Record<string, number> = {};
    allSessions.forEach(s => {
      if (!counts[s.user_id]) counts[s.user_id] = 0;
      if (s.is_recurring && s.recurrence_day != null) {
        counts[s.user_id]++;
      } else if (!s.is_recurring) {
        const d = new Date(s.session_date + 'T00:00:00');
        if (d >= monday && d <= sunday) {
          counts[s.user_id]++;
        }
      }
    });
    return counts;
  }, [allSessions]);

  // Filtered + searched client order
  const filteredClientOrder = useMemo(() => {
    return clientOrder.filter(userId => {
      const client = clients.find(c => c.user_id === userId);
      if (!client) return false;

      // Archive view filter (top-level)
      const isArchived = !!client.archived_at;
      if (archiveView === 'active' && isArchived) return false;
      if (archiveView === 'archived' && !isArchived) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match = client.full_name.toLowerCase().includes(q) || client.email.toLowerCase().includes(q) || client.phone?.toLowerCase().includes(q);
        if (!match) return false;
      }

      // Active package filter (only relevant for non-archived view)
      if (archiveView === 'active' && filterActive !== 'all') {
        const clientPkgs = packages[userId] || [];
        const hasActive = clientPkgs.some(p => p.is_active)
          || (memberships[userId] || []).some(m => unlimitedState(m) === 'active');
        if (filterActive === 'active' && !hasActive) return false;
        if (filterActive === 'inactive' && hasActive) return false;
      }

      return true;
    });
  }, [clientOrder, clients, packages, memberships, searchQuery, filterActive, archiveView]);

  const archivedCount = useMemo(
    () => clients.filter(c => !!c.archived_at).length,
    [clients]
  );

  const exportCsv = () => {
    const rows = filteredClientOrder.map(userId => {
      const c = clients.find(cl => cl.user_id === userId)!;
      const pkgs = packages[userId] || [];
      const active = pkgs.find(p => p.is_active);
      const remaining = active ? active.total_sessions - active.used_sessions : 0;
      const unlimited = (memberships[userId] || []).find(m => unlimitedState(m) === 'active');
      return {
        name: c.full_name || '',
        email: c.email || '',
        phone: c.phone || '',
        status: c.archived_at ? 'archived' : 'active',
        package: unlimited ? `Unlimited (until ${unlimitedPeriod(unlimited)?.lastDay})` : active ? active.package_name : '',
        remaining: unlimited ? 'unlimited' : active ? String(remaining) : '',
      };
    });

    const headers = ['Name', 'Email', 'Phone', 'Status', 'Package', 'Remaining'];
    const csv = '\uFEFF' + [
      headers.join(','),
      ...rows.map(r => [r.name, r.email, r.phone, r.status, r.package, r.remaining].map(escapeCsvCell).join(',')),
    ].join('\n');

    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `clients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({
      title: lang === 'en' ? 'Exported' : 'Выгружено',
      description: lang === 'en' ? `${rows.length} clients` : `Клиентов: ${rows.length}`,
    });
  };



  const sendNotification = async (client: Profile, message: string) => {
    const { data } = await supabase.functions.invoke('send-telegram', {
      body: { action: 'sendReminder', client_user_id: client.user_id, message },
    });
    const sentToClient = data?.sent_to === 'client';
    toast({
      title: lang === 'en' ? 'Sent' : 'Отправлено',
      description: sentToClient
        ? (lang === 'en' ? `Sent to ${client.full_name} by email` : `Отправлено ${client.full_name} на почту`)
        : (lang === 'en' ? `${client.full_name} has no confirmed email — not sent` : `У ${client.full_name} нет подтверждённой почты — не отправлено`),
    });
  };

  const sendRemainingNotification = (client: Profile) => {
    const clientPkgs = packages[client.user_id] || [];
    const activePkg = clientPkgs.find((p) => p.is_active);
    const remaining = activePkg ? activePkg.total_sessions - activePkg.used_sessions : 0;
    return sendNotification(client, `📊 <b>Limassol Fitness</b>\n\n${client.full_name}, у вас осталось <b>${remaining}</b> занятий из ${activePkg?.total_sessions || 0}.\nЗаписывайтесь на следующую тренировку! 💪\n\nОплата: <a href="https://revolut.me/illarion">Revolut</a>`);
  };

  const sendRenewalNotification = (client: Profile) => {
    const clientLang = ((client as any).preferred_language === 'en' ? 'en' : 'ru') as 'en' | 'ru';
    const message = clientLang === 'en'
      ? `🔄 <b>Limassol Fitness</b>\n\n${client.full_name}, time to renew:\n\n📦 Training: 8 — 750€ · 12 — 1030€ · 20 — 1599€\n♾ Unlimited Personal Training: 1490€ / 30 days\n🏋️ Gym membership: 150€/month\n\n💳 <a href="https://revolut.me/illarion">Pay via Revolut</a>`
      : `🔄 <b>Limassol Fitness</b>\n\n${client.full_name}, пора продлить:\n\n📦 Тренировки: 8 — 750€ · 12 — 1030€ · 20 — 1599€\n♾ Безлимит персональных тренировок: 1490€ / 30 дней\n🏋️ Абонемент в зал: 150€/мес\n\n💳 <a href="https://revolut.me/illarion">Оплатить в Revolut</a>`;
    return sendNotification(client, message);
  };

  const inviteClient = async () => {
    if (!newClientName.trim() || !newClientEmail.trim()) return;
    setInviting(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-client', {
        body: { full_name: newClientName.trim(), email: newClientEmail.trim(), phone: newClientPhone.trim() },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({
        title: lang === 'en' ? 'Client invited!' : 'Клиент приглашён!',
        description: lang === 'en' ? `Invitation sent to ${newClientEmail}` : `Приглашение отправлено на ${newClientEmail}`,
      });
      setNewClientName('');
      setNewClientEmail('');
      setNewClientPhone('');
      setShowAddClient(false);
      fetchData();
    } catch (e: any) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: e.message, variant: 'destructive' });
    } finally {
      setInviting(false);
    }
  };

  const statusBadge = 'inline-flex h-6 min-w-[2.5rem] shrink-0 items-center justify-center px-2 text-[11px] font-semibold tabular-nums';
  const badgeOk = `${statusBadge} bg-primary/15 text-primary`;
  const badgeAlert = `${statusBadge} bg-destructive/15 text-destructive`;
  const badgeMuted = `${statusBadge} bg-secondary text-muted-foreground`;
  const chipClass = (active: boolean) => `inline-flex h-9 items-center gap-1.5 border px-3 text-xs font-semibold transition-colors ${
    active
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-transparent text-muted-foreground hover:border-foreground/50 hover:text-foreground'
  }`;
  const workspaceTabs = [
    { key: 'clients' as const, icon: Users, label: lang === 'en' ? 'Clients' : 'Клиенты' },
    { key: 'calendar' as const, icon: CalendarDays, label: lang === 'en' ? 'Calendar' : 'Календарь' },
    { key: 'stats' as const, icon: BarChart3, label: lang === 'en' ? 'Finance' : 'Финансы' },
  ];
  const isFiltered = Boolean(searchQuery || filterActive !== 'all' || archiveView === 'archived');

  return (
    <section data-trainer-view={viewMode} className="trainer-workspace min-h-screen bg-background px-4 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:px-8 md:pb-24 xl:px-10" style={{ paddingTop: 'max(env(safe-area-inset-top, 20px), 20px)' }}>
      <div className="trainer-workspace-content max-w-lg mx-auto lg:max-w-none">
        {/* Frozen: chat feature disabled for now */}
        {/* <GuestChatRequests /> */}
        {/* One workspace bar: title, the three equal sections and account actions */}
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 border-b border-border pb-4 lg:mb-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)_minmax(0,1fr)] lg:gap-x-6">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {lang === 'en' ? 'Trainer workspace' : 'Кабинет тренера'}
            </p>
            <h1 className="mt-1 truncate text-2xl font-extrabold font-heading uppercase leading-none tracking-tight">
              {workspaceTabs.find(tab => tab.key === viewMode)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 lg:col-start-3 lg:justify-self-end">
            {viewMode === 'clients' && (
              <Button
                size="icon"
                onClick={() => setShowAddClient(!showAddClient)}
                aria-expanded={showAddClient}
                aria-label={lang === 'en' ? 'Add client' : 'Добавить клиента'}
                title={lang === 'en' ? 'Add client' : 'Добавить клиента'}
              >
                <UserPlus />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={async () => {
                await signOut();
                toast({ title: lang === 'en' ? 'Signed out' : 'Вы вышли', duration: 2000 });
              }}
              aria-label={lang === 'en' ? 'Sign out' : 'Выйти'}
              title={lang === 'en' ? 'Sign out' : 'Выйти'}
              className="border border-border text-muted-foreground hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut />
            </Button>
          </div>

          <div role="tablist" aria-label={lang === 'en' ? 'Trainer workspace' : 'Кабинет тренера'} className="col-span-2 grid grid-cols-3 gap-1 border border-border bg-card p-1 lg:col-span-1 lg:col-start-2 lg:row-start-1">
            {workspaceTabs.map(({ key, icon: Icon, label }) => {
              const active = viewMode === key;
              return (
                <Button key={key} variant="ghost" role="tab" aria-selected={active}
                  onClick={() => setViewMode(key)}
                  className={`h-11 min-w-0 gap-1.5 px-0.5 text-xs font-semibold transition-colors [&_svg]:size-3.5 sm:gap-2 sm:px-2 sm:text-[13px] sm:[&_svg]:size-4 ${
                    active
                      ? 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <Icon />
                  <span className="truncate">{label}</span>
                </Button>
              );
            })}
          </div>
        </div>

        {viewMode === 'stats' ? (
          <FinanceStatsView lang={lang} />
        ) : viewMode === 'calendar' ? (
          <div className="space-y-4">
            <TrainerCalendar lang={lang} clients={clients} onSessionChange={fetchData} />
          </div>
        ) : (
        <div className="space-y-0">
        {/* Add client form */}
        {showAddClient && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="mb-4 space-y-4 border border-border bg-card p-4"
          >
            <p className="flex items-center gap-2 text-sm font-semibold">
              <UserPlus className="h-4 w-4" /> {lang === 'en' ? 'Add client' : 'Добавить клиента'}
            </p>
            <div className="grid gap-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="new-client-name">{lang === 'en' ? 'Full name' : 'Имя и фамилия'}</Label>
                <Input id="new-client-name" type="text" autoComplete="off"
                  value={newClientName} onChange={(e) => setNewClientName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-client-email">Email</Label>
                <Input id="new-client-email" type="email" inputMode="email" autoComplete="off"
                  value={newClientEmail} onChange={(e) => setNewClientEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-client-phone">{lang === 'en' ? 'Phone number' : 'Номер телефона'}</Label>
                <Input id="new-client-phone" type="tel" inputMode="tel" autoComplete="off"
                  value={newClientPhone} onChange={(e) => setNewClientPhone(e.target.value)} />
              </div>
              <Button
                onClick={inviteClient}
                disabled={inviting || !newClientName.trim() || !newClientEmail.trim()}
                className="w-full lg:w-auto"
              >
                <Send />
                {inviting
                  ? (lang === 'en' ? 'Sending...' : 'Отправка...')
                  : (lang === 'en' ? 'Send Invite' : 'Отправить приглашение')}
              </Button>
            </div>
          </motion.div>
        )}

        {loading ? (
          <div className="space-y-1.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="border border-border bg-card px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-secondary/70 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-32 rounded-full bg-secondary/70" />
                  </div>
                  <div className="h-6 w-12 bg-secondary/60 shrink-0" />
                </div>
              </div>
            ))}
          </div>
        ) : clients.length === 0 ? (
          <p className="text-muted-foreground text-sm">{lang === 'en' ? 'No clients yet' : 'Пока нет клиентов'}</p>
        ) : (
          <>
          {/* Search, filters and list summary */}
          <div className="mb-3 space-y-2.5 lg:flex lg:flex-wrap lg:items-center lg:gap-3 lg:space-y-0">
            <div className="relative lg:w-80 lg:shrink-0">
              <Label htmlFor="client-search" className="sr-only">{lang === 'en' ? 'Search clients' : 'Поиск клиентов'}</Label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="client-search"
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={lang === 'en' ? 'Name, email or phone' : 'Имя, email или телефон'}
                className="pl-10 pr-11"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label={lang === 'en' ? 'Clear search' : 'Очистить поиск'}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div role="group" aria-label={lang === 'en' ? 'Client filter' : 'Фильтр клиентов'} className="flex flex-wrap items-center gap-1.5 lg:flex-1">
              {([
                { key: 'all', label: lang === 'en' ? 'All' : 'Все' },
                { key: 'active', label: lang === 'en' ? 'With pkg' : 'С пакетом' },
                { key: 'inactive', label: lang === 'en' ? 'No pkg' : 'Без пакета' },
              ] as const).map(chip => {
                const isActive = archiveView === 'active' && filterActive === chip.key;
                return (
                  <button
                    key={chip.key}
                    aria-pressed={isActive}
                    onClick={() => { setArchiveView('active'); setFilterActive(chip.key); setSelectedClient(null); }}
                    className={chipClass(isActive)}
                  >
                    {chip.label}
                  </button>
                );
              })}
              <button
                aria-pressed={archiveView === 'archived'}
                onClick={() => { setArchiveView('archived'); setSelectedClient(null); }}
                className={`${chipClass(archiveView === 'archived')} ml-auto lg:ml-0`}
              >
                {lang === 'en' ? 'Archive' : 'Архив'}
                {archivedCount > 0 && (
                  <span className="tabular-nums opacity-70">{archivedCount}</span>
                )}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-xs tabular-nums text-muted-foreground" role="status">
                {isFiltered
                  ? (lang === 'en' ? `${filteredClientOrder.length} found` : `Найдено: ${filteredClientOrder.length}`)
                  : (lang === 'en' ? `${filteredClientOrder.length} clients` : `Клиентов: ${filteredClientOrder.length}`)}
              </p>
              <button
                onClick={exportCsv}
                className="ml-auto inline-flex h-9 items-center gap-1.5 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Export CSV' : 'Выгрузить CSV'}
              </button>
            </div>
          </div>

          <Reorder.Group axis="y" values={clientOrder} onReorder={handleReorder} className="space-y-1.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-2 lg:space-y-0 2xl:grid-cols-3">
            {filteredClientOrder.map((userId) => {
              const client = clients.find(c => c.user_id === userId);
              if (!client) return null;
              const isOpen = selectedClient === client.user_id;
              const clientPkgs = packages[client.user_id] || [];

              return (
                <DraggableClientRow key={userId} value={userId} disabled={isOpen} className={isOpen ? 'lg:col-span-2 2xl:col-span-3' : undefined}>
                {(dragHandle) => (
                <div data-open={isOpen} className={`overflow-hidden border bg-card transition-colors ${isOpen ? 'border-foreground' : 'border-border hover:border-foreground/40'}`}>
                  <div className={`flex min-h-[52px] w-full items-center gap-2 py-1.5 pl-1 pr-3 ${isOpen ? 'border-l-[3px] border-foreground bg-secondary/70' : 'border-l-[3px] border-transparent'}`}>
                     <div onPointerDown={dragHandle.onPointerDown} className="flex h-10 w-6 shrink-0 touch-none items-center justify-center">
                       <GripVertical className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0 cursor-grab active:cursor-grabbing" />
                     </div>
                     {(() => {
                       const tier = tiersByUser[client.user_id] || null;
                       return (
                         <div className="relative w-8 h-8 shrink-0">
                           {client.avatar_url ? (
                             <StoredAvatarImg
                               url={client.avatar_url}
                               alt={client.full_name}
                               className="w-8 h-8 rounded-full object-cover"
                             />
                           ) : (
                             <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                               <span className="text-[10px] font-bold text-primary">
                                 {client.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                               </span>
                             </div>
                           )}
                           <AvatarTierBadge tier={tier} size={14} />
                         </div>
                       );
                     })()}
                     <button
                       onClick={() => setSelectedClient(isOpen ? null : client.user_id)}
                       aria-expanded={isOpen}
                       className="flex min-h-10 min-w-0 flex-1 items-center justify-between text-left"
                     >
                         <p className={`min-w-0 truncate text-sm ${isOpen ? 'font-bold' : 'font-semibold'}`}>{client.full_name}</p>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          {client.nutrition_goal === 'muscle_gain' ? (
                            <span title={lang === 'en' ? 'Plan: Muscle gain' : 'План: Набор мышц'}
                              className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary/10 text-[11px]">
                              💪
                            </span>
                          ) : (
                            <span title={lang === 'en' ? 'Plan: Fat loss' : 'План: Снижение веса'}
                              className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-secondary text-[11px]">
                              🔥
                            </span>
                          )}
                          {(() => {
                            const unlimited = (memberships[client.user_id] || []).find(m => unlimitedState(m) === 'active');
                            if (unlimited) {
                              return (
                                <span
                                  className={badgeOk}
                                  title={lang === 'en' ? 'Unlimited membership — days left' : 'Безлимитный абонемент — осталось дней'}
                                >
                                  ∞ {unlimitedDaysLeft(unlimited)}{lang === 'en' ? 'd' : 'д'}
                                </span>
                              );
                            }
                            const activePkg = clientPkgs.find((p) => p.is_active);
                            const latestPkg = clientPkgs[0]; // already sorted by created_at desc
                            const debt = latestPkg
                              ? Math.max(0, latestPkg.used_sessions - latestPkg.total_sessions)
                              : 0;

                            if (debt > 0) {
                              return (
                                <span className={`${badgeAlert} font-bold`} title={lang === 'en' ? 'Will be deducted from next package' : 'Спишется с нового пакета'}>
                                  −{debt}
                                </span>
                              );
                            }
                            if (!activePkg) {
                              const hadPackage = clientPkgs.length > 0;
                              if (hadPackage) {
                                return (
                                  <span className={badgeAlert}>
                                    0
                                  </span>
                                );
                              }
                              return (
                                <span className={badgeMuted}>
                                  {lang === 'en' ? 'per session' : 'разовая'}
                                </span>
                              );
                            }
                            const remaining = activePkg.total_sessions - activePkg.used_sessions;
                            if (activePkg.total_sessions >= 999) {
                              return (
                                <span className={badgeOk}>
                                  ∞
                                </span>
                              );
                            }
                            if (remaining <= 0) {
                              return (
                                <span className={badgeAlert}>
                                  0
                                </span>
                              );
                            }
                            return (
                              <span className={badgeOk}>
                                {remaining} {lang === 'en' ? 'left' : 'ост.'}
                              </span>
                            );
                          })()}
                          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </div>
                    </button>
                  </div>

                  {isOpen && (
                    <ClientDetailAccordion
                      client={client}
                      clientPkgs={clientPkgs}
                      memberships={memberships[client.user_id] || []}
                      lang={lang}
                      onSessionChange={fetchData}
                      onAddSession={addSession}
                      onDeletePackage={deletePackage}
                      onCreatePackage={(userId, sessions, pricePaid) => {
                        supabase.from('client_packages').insert(packageAssignment(userId, sessions, pricePaid, lang)).then(({ error }) => {
                          if (error) {
                            toast({ title: lang === 'en' ? 'Failed to create package' : 'Не удалось создать пакет', variant: 'destructive' });
                            return;
                          }
                          fetchData();
                          toast({ title: isUnlimitedPrice(pricePaid)
                            ? (lang === 'en' ? 'Unlimited activated for 30 days' : 'Безлимит активирован на 30 дней')
                            : (lang === 'en' ? 'Package created' : 'Пакет создан') });
                        });
                      }}
                      onSendRemaining={() => sendRemainingNotification(client)}
                      onSendRenewal={() => sendRenewalNotification(client)}
                      
                      onDeleteClient={() => deleteClient(client)}
                      onArchiveClient={() => archiveClient(client)}
                      onUnarchiveClient={() => unarchiveClient(client)}
                    />
                  )}
                </div>
                )}
                </DraggableClientRow>
              );
            })}
          </Reorder.Group>
          </>
        )}
        </div>
        )}
      </div>
    </section>
  );
};

export default AdminSection;

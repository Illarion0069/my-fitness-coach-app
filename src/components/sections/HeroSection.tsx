import { useState, useEffect } from 'react';
import { ArrowRight, ArrowUpRight, Minus, Plus, UserRound } from 'lucide-react';
import trainerPhotoAsset from '@/assets/Limassol-Fitness-Cover.jpg.asset.json';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/i18n/translations';
import { useAuth } from '@/contexts/AuthContext';
import BookingModal from '@/components/BookingModal';
import ClientDashboard from '@/components/ClientDashboard';
import LanguageSwitch from '@/components/LanguageSwitch';
import ThemeToggle from '@/components/ThemeToggle';
import BrandMark from '@/components/BrandMark';
import { supabase } from '@/integrations/supabase/client';

interface HeroSectionProps {
  onNavigate: (section: string) => void;
  onProfileClick: () => void;
  clientPreview?: boolean;
  integrated?: boolean;
}

const HeroSection = ({ onNavigate, onProfileClick, clientPreview, integrated = false }: HeroSectionProps) => {
  const { t, lang, setLang } = useLanguage();
  const { user, profile, isTrainer } = useAuth();
  const hero = translations.hero;
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingInitialStep, setBookingInitialStep] = useState<'date' | 'my-sessions'>('date');
  const [hasActivePackage, setHasActivePackage] = useState(false);

  const getInitials = () => {
    const name = profile?.full_name || user?.user_metadata?.full_name || '';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase() || '?';
  };
  const workouts = translations.workouts;
  const [expandedCard, setExpandedCard] = useState<number | null>(null);
  const [showContactOptions, setShowContactOptions] = useState(false);

  useEffect(() => {
    if (expandedCard === null) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.workout-card-expanded')) setExpandedCard(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [expandedCard]);

  // Check if client has an active package
  useEffect(() => {
    if (!user || isTrainer) return;
    const checkPackage = async () => {
      const { data } = await supabase
        .from('client_packages')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();
      setHasActivePackage(!!data);
    };
    checkPackage();

    const channel = supabase
      .channel('hero-packages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'client_packages', filter: `user_id=eq.${user.id}` }, checkPackage)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, isTrainer]);

  // Authenticated client (or trainer in preview mode) — show full dashboard
  if (user && (!isTrainer || clientPreview)) {
    return (
      <section className="relative bg-background">
        {/* Top bar */}
        <div className="flex md:hidden items-center justify-between border-b border-foreground px-5 py-3" style={{ paddingTop: 'max(env(safe-area-inset-top, 12px), 12px)' }}>
          <span className="flex min-w-0 items-center gap-2 font-heading uppercase text-base tracking-[0.18em] text-foreground"><BrandMark className="h-6 w-6" /><span className="truncate">Limassol Fitness</span></span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitch />
          </div>
        </div>
        <ClientDashboard forceClientView={!!clientPreview} onNavigate={onNavigate} />
      </section>
    );
  }

  const en = lang === 'en';
  const openBooking = () => { setBookingInitialStep('date'); setBookingOpen(true); };
  const contactLabel = en ? 'Message the trainer' : 'Написать тренеру';
  const visibleWorkouts = integrated ? workouts.items.slice(0, 4) : workouts.items;
  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

  return (
    <>
    <section className={`relative ${integrated ? 'min-h-0' : 'min-h-screen'} md:min-h-0 flex flex-col bg-background text-foreground`}>
      {/* Top bar */}
      <div className={`flex ${integrated ? 'md:hidden' : ''} items-center justify-between gap-2 min-[390px]:gap-3 border-b border-foreground px-5 pb-3`} style={{ paddingTop: 'max(env(safe-area-inset-top, 14px), 14px)' }}>
        <span className="flex min-w-0 items-center gap-1.5 min-[390px]:gap-2 font-heading uppercase text-[13px] min-[390px]:text-[15px] leading-none"><BrandMark className="h-5 w-5 min-[390px]:h-6 min-[390px]:w-6" /><span className="whitespace-nowrap">Limassol Fitness</span></span>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <button
            onClick={() => setLang(lang === 'en' ? 'ru' : 'en')}
            className="h-8 border border-border px-2.5 text-[11px] font-bold text-muted-foreground transition-colors hover:text-foreground"
          >
            {lang === 'en' ? 'RU' : 'EN'}
          </button>
          {user ? (
            /* Logged-in: show initials avatar */
            <button
              onClick={onProfileClick}
              className="flex h-8 w-8 items-center justify-center bg-primary text-xs font-extrabold text-primary-foreground transition-opacity hover:opacity-85"
            >
              {getInitials()}
            </button>
          ) : (
            /* Guest: show Sign In button */
            <button
              onClick={onProfileClick}
              className="flex h-8 items-center gap-1.5 bg-primary px-3 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-85"
            >
              <UserRound className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Sign In' : 'Войти'}
            </button>
          )}
        </div>
      </div>

      <div className="hero-grid px-5 pb-8 pt-5 md:px-8 md:pb-14 md:pt-10 lg:pt-14 xl:px-14">
        <h1 className="hero-grid-title font-heading text-[clamp(2.3rem,11.4vw,3.2rem)] leading-[0.92] md:text-[clamp(3.1rem,6.1vw,6rem)]">
          {hero.headline[lang].map(line => <span key={line} className="block">{line}</span>)}
        </h1>

        {/* Portrait — tapping it offers the trainer's messengers, as before */}
        <figure className="hero-grid-photo">
          <button
            type="button"
            onClick={() => setShowContactOptions(!showContactOptions)}
            aria-expanded={showContactOptions}
            aria-controls="hero-contact-links"
            aria-label={contactLabel}
            className={`block w-full overflow-hidden bg-muted ${focusRing}`}
          >
            <img
              src={trainerPhotoAsset.url}
              alt={t(hero.trainer)}
              width={896}
              height={1200}
              {...{ fetchpriority: 'high' }}
              className="block aspect-[3/4] w-full object-cover object-top"
            />
          </button>
          <figcaption className="mt-2 hidden items-baseline justify-between gap-4 text-[11px] uppercase tracking-[0.12em] text-muted-foreground md:flex">
            <span>{t(hero.trainer)}</span>
            <span>Reload Fitness · Limassol</span>
          </figcaption>
        </figure>

        <div className="hero-grid-intro flex flex-col border-t border-foreground pt-3 md:max-w-md">
          <p className="font-heading text-xl leading-tight md:text-2xl">{t(hero.trainer)}</p>
          <p className="mt-2 text-[13px] leading-snug text-muted-foreground md:text-base">{t(hero.place)}</p>
          <div className="mt-auto pt-3 md:mt-4 md:pt-0">
            <button
              type="button"
              onClick={() => setShowContactOptions(!showContactOptions)}
              aria-expanded={showContactOptions}
              aria-controls="hero-contact-links"
              className={`inline-flex items-center gap-1.5 text-xs font-bold underline decoration-1 underline-offset-4 ${focusRing}`}
            >
              {contactLabel}
              {showContactOptions ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
            </button>
            <div id="hero-contact-links" className={`mt-2 flex-wrap gap-x-4 gap-y-1 text-xs font-bold ${showContactOptions ? 'flex' : 'hidden'}`}>
              <a href="https://wa.me/35795144819" target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 underline decoration-1 underline-offset-4 ${focusRing}`}>
                WhatsApp <ArrowUpRight className="h-3 w-3" />
              </a>
              <a href="https://t.me/fitnesslimassol" target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 underline decoration-1 underline-offset-4 ${focusRing}`}>
                Telegram <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="hero-grid-cta flex flex-col gap-2 sm:flex-row md:max-w-xl">
          <button
            type="button"
            onClick={openBooking}
            data-testid="hero-view-times"
            className={`inline-flex min-h-[3rem] flex-1 items-center justify-between gap-4 bg-primary px-5 text-[15px] font-bold text-primary-foreground transition-opacity hover:opacity-85 md:min-h-[3.5rem] md:px-6 ${focusRing}`}
          >
            {t(hero.ctaTimes)}
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            data-testid="hero-compare-prices"
            className={`inline-flex min-h-[3rem] flex-1 items-center justify-between gap-4 border border-foreground px-5 text-[15px] font-bold transition-colors hover:bg-foreground hover:text-background md:min-h-[3.5rem] md:px-6 ${focusRing}`}
          >
            {t(hero.ctaPrices)}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <dl className="hero-grid-facts grid grid-cols-3 gap-x-4 border-t border-border pt-3 text-[11px] leading-snug text-muted-foreground md:max-w-xl md:text-xs">
          <div>
            <dt className="font-heading text-lg leading-none text-foreground md:text-2xl">8+</dt>
            <dd className="mt-1">{en ? 'years of coaching' : 'лет практики'}</dd>
          </div>
          <div>
            <dt className="font-heading text-lg leading-none text-foreground md:text-2xl">EQF 3 · 4</dt>
            <dd className="mt-1">{en ? 'European accreditation' : 'европейская аккредитация'}</dd>
          </div>
          <div>
            <dt className="font-heading text-lg leading-none text-foreground md:text-2xl">Reload</dt>
            <dd className="mt-1">{t(translations.contact.address)}</dd>
          </div>
        </dl>
      </div>

      {/* Workouts */}
      <div className={`w-full px-5 md:px-8 xl:px-14 ${integrated ? 'pb-10' : 'pb-28'} md:pb-16`}>
        <div className="flex items-baseline justify-between gap-4 border-t border-foreground pt-3">
          <h2 className="font-heading text-2xl uppercase leading-none md:text-4xl">{t(workouts.title)}</h2>
          <span className="text-[11px] tabular-nums tracking-[0.12em] text-muted-foreground">01—{String(visibleWorkouts.length).padStart(2, '0')}</span>
        </div>
        <div className="mt-4 grid md:mt-8 md:grid-cols-4 md:gap-x-8 md:gap-y-8">
          {visibleWorkouts.map((item, i) => {
            const expanded = expandedCard === i;
            return (
              <div key={i} className="workout-card-expanded border-t border-border py-4 md:pt-3">
                <button
                  type="button"
                  onClick={() => setExpandedCard(expanded ? null : i)}
                  aria-expanded={expanded}
                  className={`flex w-full items-baseline gap-3 text-left ${focusRing}`}
                >
                  <span className="w-6 shrink-0 text-[11px] tabular-nums text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="min-w-0 flex-1 font-heading text-xl leading-tight md:text-2xl">{t(item.name)}</h3>
                  {expanded ? <Minus className="h-4 w-4 shrink-0 self-center" /> : <Plus className="h-4 w-4 shrink-0 self-center" />}
                </button>
                <p className={`mt-2 pl-9 text-[13px] leading-relaxed text-muted-foreground md:pl-0 md:text-sm ${expanded ? '' : 'line-clamp-2'}`}>{t(item.desc)}</p>
                {expanded && (
                  <div className="mt-3 flex gap-2 pl-9 md:pl-0">
                    <button
                      type="button"
                      onClick={() => setBookingOpen(true)}
                      className={`h-9 bg-primary px-4 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-85 ${focusRing}`}
                    >
                      {lang === 'en' ? 'Book' : 'Записаться'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('pricing')}
                      className={`h-9 border border-foreground px-4 text-xs font-bold transition-colors hover:bg-foreground hover:text-background ${focusRing}`}
                    >
                      {lang === 'en' ? 'Pricing' : 'Цены'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* Booking Modal */}
    <BookingModal
      open={bookingOpen}
      onClose={() => {
        setBookingOpen(false);
        setBookingInitialStep('date');
      }}
      onLoginRequest={onProfileClick}
      initialStep={bookingInitialStep}
      restorePendingPayment
    />
    </>
  );
};

export default HeroSection;

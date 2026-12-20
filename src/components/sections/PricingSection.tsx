import { useState } from 'react';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/i18n/translations';
import { formatEuro, offerKind, perSessionPrice, type OfferKind } from '@/lib/pricingOffers';

const REVOLUT_URL = 'https://revolut.me/illarion';

interface PricingSectionProps {
  integrated?: boolean;
  /** Opens the site's booking window; choosing an offer here never attaches a package to a booking. */
  onBookClick?: () => void;
}

const PricingSection = ({ integrated = false, onBookClick }: PricingSectionProps) => {
  const { t, lang } = useLanguage();
  const pricing = translations.pricing;
  const en = lang === 'en';
  const [selectedId, setSelectedId] = useState<string>(
    () => (pricing.packages.find(p => p.popular) ?? pricing.packages[0]).id,
  );

  const offers = pricing.packages.map(pkg => {
    const unlimited = 'unlimited' in pkg;
    const kind = offerKind(pkg.sessions, unlimited);
    return {
      id: pkg.id,
      kind,
      popular: pkg.popular,
      headline: 'headline' in pkg ? pkg.headline[lang] : null,
      sessions: unlimited ? (en ? 'Unlimited' : 'Без лимита') : String(pkg.sessions),
      name: 'label' in pkg ? pkg.label[lang] : `${pkg.sessions} ${en ? 'sessions' : 'тренировок'}`,
      total: formatEuro(pkg.price, lang),
      perSession: unlimited ? '—' : formatEuro(perSessionPrice(pkg.price, pkg.sessions), lang),
      validity: t(pkg.period) || (en ? 'One visit' : 'Один визит'),
      features: pkg.features[lang],
    };
  });
  const selected = offers.find(o => o.id === selectedId) ?? offers[0];

  const kindLabel = (kind: OfferKind) =>
    kind === 'trial' ? (en ? 'Trial — one visit' : 'Пробный формат — один визит')
      : kind === 'regular' ? (en ? 'Regular — packages' : 'Регулярно — пакеты')
        : (en ? 'Premium — unlimited membership' : 'Премиум — безлимитный абонемент');
  const perUnit = (kind: OfferKind) =>
    kind === 'trial' ? (en ? 'per visit' : 'за визит') : (en ? 'per session' : 'за тренировку');

  return (
    <section
      className={`bg-background text-foreground ${integrated ? 'px-5 pt-6 pb-10 md:px-8 md:pt-8 md:pb-16 xl:px-14' : 'min-h-screen px-5 pb-28 md:px-8 md:pb-12 md:min-h-0'}`}
      style={integrated ? undefined : { paddingTop: 'max(env(safe-area-inset-top, 32px), 32px)' }}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 border-t border-foreground pt-3">
        <h2 id="pricing-title" className="font-heading text-4xl uppercase leading-none md:text-6xl">{t(pricing.title)}</h2>
        <p className="max-w-xs text-xs leading-snug text-muted-foreground md:text-right">{t(pricing.gymNote)}</p>
      </div>

      <div className="mt-6 grid gap-x-12 gap-y-8 md:mt-10 lg:grid-cols-12">
        <RadioGroup.Root
          value={selected.id}
          onValueChange={setSelectedId}
          aria-labelledby="pricing-title"
          className="lg:col-span-7"
        >
          <div aria-hidden="true" className="hidden grid-cols-[1.25rem_minmax(0,1fr)_8rem_7.5rem_5.5rem] gap-x-4 px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground md:grid">
            <span />
            <span>{en ? 'Offer' : 'Тариф'}</span>
            <span>{en ? 'Valid for' : 'Срок'}</span>
            <span className="text-right">{en ? 'Per session' : 'За тренировку'}</span>
            <span className="text-right">{en ? 'Total' : 'Итого'}</span>
          </div>
          {(['trial', 'regular', 'membership'] as const).map(kind => (
            <div key={kind} role="group" aria-label={kindLabel(kind)}>
              <p className="flex items-center gap-2 border-t border-foreground px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em]">
                <span aria-hidden="true" className={`h-2 w-2 ${kind === 'trial' ? 'border border-foreground' : kind === 'regular' ? 'bg-foreground' : 'rotate-45 bg-foreground'}`} />
                {kindLabel(kind)}
              </p>
              {offers.filter(o => o.kind === kind).map(offer => (
                <RadioGroup.Item
                  key={offer.id}
                  value={offer.id}
                  data-testid={`offer-${offer.id}`}
                  className="group grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-4 border-t border-border px-3 py-4 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[state=checked]:bg-foreground data-[state=checked]:text-background md:grid-cols-[1.25rem_minmax(0,1fr)_8rem_7.5rem_5.5rem]"
                >
                  <span aria-hidden="true" className="flex h-4 w-4 items-center justify-center border border-current">
                    <span className="hidden h-2 w-2 bg-current group-data-[state=checked]:block" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base font-extrabold leading-tight tracking-tight md:text-lg">
                      {offer.name}
                      {offer.popular && (
                        <span className="ml-2 inline-block border border-current px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-[0.12em]">
                          {en ? 'Popular' : 'Популярно'}
                        </span>
                      )}
                    </span>
                    {offer.headline && (
                      <span className="mt-1 block text-xs font-semibold opacity-80">{offer.headline}</span>
                    )}
                    <span className="mt-1 block text-xs opacity-70 md:hidden">
                      {offer.kind === 'membership'
                        ? `${offer.validity} · ${en ? 'unlimited sessions' : 'тренировки без лимита'}`
                        : `${offer.validity} · ${offer.perSession} ${perUnit(offer.kind)}`}
                    </span>
                  </span>
                  <span className="hidden text-sm md:block">{offer.validity}</span>
                  <span className="hidden text-right text-sm tabular-nums md:block">{offer.perSession}</span>
                  <span className="text-right text-lg font-extrabold tabular-nums tracking-tight">{offer.total}</span>
                </RadioGroup.Item>
              ))}
            </div>
          ))}
          <div className="border-t border-foreground" />
        </RadioGroup.Root>

        <div aria-live="polite" data-testid="offer-detail" className="border-t border-foreground pt-4 lg:col-span-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            {en ? 'Selected' : 'Выбрано'} · {kindLabel(selected.kind)}
          </p>
          <h3 className="mt-2 font-heading text-2xl leading-tight md:text-3xl">{selected.name}</h3>
          {selected.headline && (
            <p className="mt-1 text-sm font-semibold" data-testid="offer-headline">{selected.headline}</p>
          )}
          <p className="mt-3 font-heading text-6xl leading-none md:text-7xl">{selected.total}</p>

          <dl className="mt-6 grid grid-cols-3 gap-x-4 border-y border-border py-3 text-sm">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{en ? 'Sessions' : 'Занятий'}</dt>
              <dd className="mt-1 font-bold tabular-nums">{selected.sessions}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{en ? 'Valid for' : 'Срок'}</dt>
              <dd className="mt-1 font-bold">{selected.validity}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                {selected.kind === 'membership' ? (en ? 'Renewal' : 'Продление') : (en ? 'Per session' : 'За занятие')}
              </dt>
              <dd className="mt-1 font-bold tabular-nums">
                {selected.kind === 'membership' ? (en ? 'Manual' : 'Вручную') : selected.perSession}
              </dd>
            </div>
          </dl>

          <ul className="mt-4 space-y-2 text-sm">
            {selected.features.map(feature => (
              <li key={feature} className="flex items-baseline gap-3">
                <span aria-hidden="true" className="h-px w-4 shrink-0 translate-y-[-0.3em] bg-foreground" />
                {feature}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
            {onBookClick && (
              <button
                type="button"
                onClick={onBookClick}
                data-testid="pricing-view-times"
                className="inline-flex min-h-[3rem] flex-1 items-center justify-between gap-4 bg-primary px-5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {en ? 'View available times' : 'Свободное время'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <a
              href={REVOLUT_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="pricing-revolut"
              className="inline-flex min-h-[3rem] flex-1 items-center justify-between gap-4 border border-foreground px-5 text-sm font-bold transition-colors hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {en ? 'Pay with Revolut' : 'Оплатить в Revolut'}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {en
              ? <>The link opens revolut.me/illarion. The amount is not filled in — enter <strong className="text-foreground">{selected.total}</strong> yourself.</>
              : <>Ссылка открывает revolut.me/illarion. Сумма не подставляется — введите <strong className="text-foreground">{selected.total}</strong> вручную.</>}
          </p>
          {onBookClick && (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {en
                ? 'Booking a time and paying are separate steps: the offer selected here is not attached to your booking.'
                : 'Запись на время и оплата — отдельные шаги: выбранный здесь тариф не закрепляется за записью.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

export default PricingSection;

import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Award, Shield, Target, Handshake, Gem, Star, Phone, MapPin, Facebook, Instagram, Send, MessageCircle, ArrowUpRight, Bot, Sparkles, Dumbbell, Activity, HeartPulse, Languages, Clock, ChevronDown, Calendar, Building2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { LEGAL_PAGES_PUBLIC } from '@/pages/legal/legalContent';
import { useAuth } from '@/contexts/AuthContext';
import { translations } from '@/i18n/translations';
import trainerPhoto from '@/assets/trainer-photo.jpg';
import nataliaBefore from '@/assets/transformation-natalia-before.jpeg';
import nataliaAfter from '@/assets/transformation-natalia-after.jpeg';
import veronikaBefore from '@/assets/transformation-veronika-before.jpeg';
import veronikaAfter from '@/assets/transformation-veronika-after.jpeg';
import pavelBefore from '@/assets/transformation-pavel-before.jpeg';
import pavelAfter from '@/assets/transformation-pavel-after.jpeg';
import evgeniyBefore from '@/assets/transformation-evgeniy-before.jpeg';
import evgeniyAfter from '@/assets/transformation-evgeniy-after.jpeg';
import daniilBefore from '@/assets/transformation-daniil-before.jpeg';
import daniilAfter from '@/assets/transformation-daniil-after.jpeg';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';

const transformationPhotos: Record<number, { before: string; after: string }> = {
  0: { before: daniilBefore, after: daniilAfter },
  1: { before: evgeniyBefore, after: evgeniyAfter },
  2: { before: nataliaBefore, after: nataliaAfter },
  3: { before: pavelBefore, after: pavelAfter },
  4: { before: veronikaBefore, after: veronikaAfter },
};

const reasons = [
  {
    icon: Target,
    title: { en: 'High Standards', ru: 'Высокие стандарты' },
    desc: {
      en: 'Programs designed according to latest fitness trends ensuring targeted results.',
      ru: 'Программы разработаны по последним трендам фитнеса для достижения целевых результатов.',
    },
  },
  {
    icon: Handshake,
    title: { en: 'Full Support', ru: 'Полная поддержка' },
    desc: {
      en: 'Mentoring, accompaniment and monitoring throughout your training journey.',
      ru: 'Наставничество, сопровождение и контроль на протяжении всего пути.',
    },
  },
  {
    icon: Gem,
    title: { en: 'Great Value', ru: 'Отличная ценность' },
    desc: {
      en: 'Measurements, progress analysis, professional coaching all included.',
      ru: 'Замеры, анализ прогресса, профессиональный коучинг — всё включено.',
    },
  },
];

const specializations = [
  { icon: Dumbbell, label: { en: 'Strength & Hypertrophy', ru: 'Сила и гипертрофия' } },
  { icon: Activity, label: { en: 'HIIT & Conditioning', ru: 'HIIT и кондиция' } },
  { icon: HeartPulse, label: { en: 'Posture & Rehab (MFR)', ru: 'Осанка и реабилитация (MFR)' } },
  { icon: Sparkles, label: { en: 'Fat Loss & Body Recomp', ru: 'Жиросжигание и рекомпозиция' } },
  { icon: Target, label: { en: 'TRX & Functional', ru: 'TRX и функционал' } },
  { icon: Award, label: { en: 'Procedos & Animal Flow', ru: 'Procedos и Animal Flow' } },
];

const philosophy = {
  title: { en: 'My Philosophy', ru: 'Моя философия' },
  items: [
    {
      n: '01',
      title: { en: 'Technique first', ru: 'Сначала техника' },
      desc: {
        en: 'No heavy weights until movement is clean. Every rep is coached.',
        ru: 'Никакого веса, пока движение не чистое. Каждое повторение под контролем.',
      },
    },
    {
      n: '02',
      title: { en: 'Data-driven progress', ru: 'Прогресс по данным' },
      desc: {
        en: 'Measurements, photos, performance — we track what matters and adjust.',
        ru: 'Замеры, фото, показатели — отслеживаем главное и корректируем план.',
      },
    },
    {
      n: '03',
      title: { en: 'Sustainable lifestyle', ru: 'Устойчивый образ жизни' },
      desc: {
        en: 'Nutrition, sleep, recovery. The plan fits your life, not the other way around.',
        ru: 'Питание, сон, восстановление. План подстраивается под вашу жизнь.',
      },
    },
  ],
};

const faq = [
  {
    q: { en: 'Do I need fitness experience to start?', ru: 'Нужен ли опыт, чтобы начать?' },
    a: {
      en: 'No. Most clients start from zero. The first session is an assessment — we build the program around your level and goals.',
      ru: 'Нет. Большинство клиентов начинают с нуля. Первая сессия — это диагностика, программа строится под ваш уровень и цели.',
    },
  },
  {
    q: { en: 'How long is a session?', ru: 'Сколько длится тренировка?' },
    a: {
      en: '55 minutes of training + warm-up and cooldown. Plan for ~1 hour at the gym.',
      ru: '55 минут тренировки + разминка и заминка. Закладывайте ~1 час в зале.',
    },
  },
  {
    q: { en: 'How many times a week should I train?', ru: 'Сколько раз в неделю тренироваться?' },
    a: {
      en: '2–3 personal sessions per week give the best ratio of results to recovery for most clients.',
      ru: '2–3 персональные тренировки в неделю — лучший баланс результата и восстановления для большинства.',
    },
  },
  {
    q: { en: 'Is gym membership included?', ru: 'Входит ли абонемент в зал в цену?' },
    a: {
      en: 'No. Reload gym access is paid separately (150€/month). Personal training is a separate service.',
      ru: 'Нет. Доступ в Reload оплачивается отдельно (150€/мес). Персональные тренировки — отдельная услуга.',
    },
  },
  {
    q: { en: 'What about cancellation?', ru: 'Что с отменой тренировки?' },
    a: {
      en: 'Cancel or reschedule at least 24h before the session at no cost. Later cancellations count as a used session.',
      ru: 'Отмена или перенос минимум за 24 часа — без потерь. Позже — тренировка списывается.',
    },
  },
  {
    q: { en: 'Do you offer nutrition guidance?', ru: 'Есть ли сопровождение по питанию?' },
    a: {
      en: 'Yes. Built-in nutrition diary, AI photo analysis, calorie targets and weekly check-ins are part of the program.',
      ru: 'Да. Встроенный дневник питания, AI-анализ фото, цели по калориям и еженедельные чек-ины — часть программы.',
    },
  },
];

const languagesList = [
  { code: 'RU', label: { en: 'Russian', ru: 'Русский' } },
  { code: 'EN', label: { en: 'English', ru: 'Английский' } },
  { code: 'UA', label: { en: 'Ukrainian', ru: 'Украинский' } },
];

const hours = [
  { day: { en: 'Mon – Fri', ru: 'Пн – Пт' }, time: '07:00 – 20:00' },
  { day: { en: 'Sat – Sun', ru: 'Сб – Вс' }, time: { en: 'Closed', ru: 'Выходной' } },
];

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.45 },
});

interface AboutSectionProps {
  onNavigate?: (section: string) => void;
  onBookClick?: () => void;
  compact?: boolean;
}

const AboutSection = ({ onNavigate, onBookClick, compact = false }: AboutSectionProps) => {
  const { t, lang } = useLanguage();
  const { profile } = useAuth();
  const about = translations.about;
  const reviews = translations.reviews;
  const contact = translations.contact;
  const transformations = translations.transformations;

  const botLink = profile?.telegram_link_code
    ? `https://t.me/LimassolFitness_bot?start=${profile.telegram_link_code}`
    : 'https://t.me/LimassolFitness_bot';

  const whatsappLink = `https://wa.me/35795144819?text=${encodeURIComponent(
    lang === 'en' ? 'Hi Illarion! I would like to arrange a training session.' : 'Привет, Илларион! Хочу записаться на тренировку.',
  )}`;



  const handleBook = () => {
    if (onBookClick) onBookClick();
    else if (onNavigate) onNavigate('pricing');
  };

  if (compact) {
    return (
      <section className="border-t border-border px-5 py-8 md:px-8 md:py-12 xl:px-14">
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
          <div className="min-w-0 flex flex-col items-center">
            <p className="text-sm text-primary font-bold mb-2">{t(about.title)}</p>
            <h2 className="font-heading text-4xl md:text-5xl mb-4">{lang === 'en' ? 'Illarion Ientin' : 'Илларион Ентин'}</h2>
            <p className="text-base text-muted-foreground leading-relaxed">{t(about.bio)}</p>
            <div className="flex flex-wrap justify-center items-center gap-x-3.5 gap-y-2 border-y border-border py-4 my-5 w-full">
              {about.certs.map(cert => <span key={cert} className="flex items-center gap-1.5 whitespace-nowrap text-[12px] font-bold"><Award className="w-3.5 h-3.5 text-primary shrink-0" />{cert}</span>)}
            </div>
            <div className="flex justify-center">
              <Button onClick={handleBook}><Calendar />{lang === 'en' ? 'Book a session' : 'Записаться'}</Button>
            </div>
          </div>
        </div>

        <div className="mt-12">
          <div className="text-center mb-6">
            <h2 className="font-heading text-3xl">{t(transformations.title)}</h2>
            <p className="text-sm text-muted-foreground mt-1">{t(transformations.subtitle)}</p>
          </div>
          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide -mx-5 px-5 md:-mx-8 md:px-8 xl:-mx-14 xl:px-14 pb-2">
            {transformations.items.map((item, i) => {
              const photos = transformationPhotos[i];
              if (!photos) return null;
              return (
                <article key={i} className="snap-center shrink-0 w-[85%] md:w-[46%] xl:w-[31%] bg-card border border-border rounded-lg p-4">
                  <div className="grid grid-cols-2 gap-2">
                    {[{ src: photos.before, label: lang === 'en' ? 'Before' : 'До' }, { src: photos.after, label: lang === 'en' ? 'After' : 'После' }].map(photo => (
                      <figure key={photo.label} className="relative overflow-hidden rounded-md bg-muted">
                        <img src={photo.src} alt={`${t(item.name)} — ${photo.label}`} loading="lazy" className="w-full h-56 object-contain" />
                        <figcaption className="absolute left-2 bottom-2 bg-background/90 text-foreground rounded px-2 py-0.5 text-[10px] font-bold">{photo.label}</figcaption>
                      </figure>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-3">
                    <h3 className="font-heading text-xl">{t(item.name)}</h3>
                    {item.metric && <span className="bg-primary/15 text-primary text-xs font-extrabold px-2.5 py-1 rounded-lg shrink-0">{item.metric}</span>}
                  </div>
                  <p className="text-primary text-sm font-bold mt-1">{t(item.result)}</p>
                  {t(item.duration) && <p className="text-[11px] text-muted-foreground mt-1">{t(item.duration)}</p>}
                  <details className="mt-2 group">
                    <summary className="cursor-pointer list-none flex items-center gap-1 text-xs font-bold text-primary">
                      {lang === 'en' ? 'Read the story' : 'Читать историю'}
                      <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-2">{t(item.desc)}</p>
                  </details>
                </article>
              );
            })}
          </div>
          <p className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground mt-3 uppercase tracking-wider font-bold">
            <ChevronDown className="w-3.5 h-3.5 rotate-90 text-primary" />
            {lang === 'en' ? 'Swipe to see more' : 'Листайте, чтобы увидеть ещё'}
            <ChevronDown className="w-3.5 h-3.5 -rotate-90 text-primary" />
          </p>
        </div>

        <div className="mt-12 border-t border-border pt-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <h2 className="font-heading text-3xl">{t(reviews.title)}</h2>
            <Button variant="link" asChild><a href="https://maps.app.goo.gl/WYfEfPT6yYauYg3j7" target="_blank" rel="noopener noreferrer"><Star className="fill-primary" />5.0 · Google<ArrowUpRight /></a></Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {reviews.items.slice(0, 3).map((review, i) => (
              <article key={i} className="bg-card border border-border rounded-lg p-5">
                <div className="flex gap-1 mb-3">{Array.from({ length: review.rating }, (_, j) => <Star key={j} className="w-3 h-3 fill-primary text-primary" />)}</div>
                <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4">{t(review.desc)}</p>
                <p className="text-sm font-bold mt-4">{t(review.name)}</p>
              </article>
            ))}
          </div>
        </div>

        <details className="border-y border-border mt-8 py-4">
          <summary className="cursor-pointer font-bold text-base">{lang === 'en' ? 'Frequently asked questions' : 'Частые вопросы'}</summary>
          <Accordion type="single" collapsible className="grid grid-cols-1 md:grid-cols-2 gap-x-8 mt-3">
            {faq.map((item, i) => <AccordionItem key={i} value={`compact-${i}`}><AccordionTrigger className="text-left text-sm">{t(item.q)}</AccordionTrigger><AccordionContent className="text-muted-foreground">{t(item.a)}</AccordionContent></AccordionItem>)}
          </Accordion>
        </details>
        <footer className="flex flex-wrap justify-between items-center gap-4 pt-6">
          <div><p className="font-heading text-xl">Reload Fitness · Limassol</p><p className="text-sm text-muted-foreground mt-1">{t(contact.address)}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" asChild><a href="tel:+35795144819" data-track="Footer: Phone call" title={lang === 'en' ? 'Call' : 'Позвонить'} aria-label={lang === 'en' ? 'Call' : 'Позвонить'}><Phone />{contact.phone}</a></Button>
            <Button variant="ghost" asChild><a href={whatsappLink} target="_blank" rel="noopener noreferrer" title={lang === 'en' ? 'Write or call on WhatsApp' : 'Написать или позвонить в WhatsApp'} aria-label={lang === 'en' ? 'Write or call on WhatsApp' : 'Написать или позвонить в WhatsApp'}><MessageCircle />WhatsApp</a></Button>
            <Button variant="ghost" asChild><a href="https://t.me/Illarion_Ientin" target="_blank" rel="noopener noreferrer" title={lang === 'en' ? 'Write on Telegram' : 'Написать в Telegram'} aria-label={lang === 'en' ? 'Write on Telegram' : 'Написать в Telegram'}><Send /></a></Button>
            <Button asChild><a href="https://maps.app.goo.gl/WYfEfPT6yYauYg3j7" target="_blank" rel="noopener noreferrer"><MapPin />{lang === 'en' ? 'Open in Maps' : 'Открыть карту'}</a></Button>
            {[{ icon: Instagram, href: 'https://www.instagram.com/illarion_ientin/', label: 'Instagram' }, { icon: Facebook, href: 'https://www.facebook.com/illarion.ientin/', label: 'Facebook' }, { icon: Bot, href: botLink, label: 'Telegram Bot' }].map(link => <Button key={link.label} variant="ghost" size="icon" asChild><a href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.label} title={link.label}><link.icon /></a></Button>)}
          </div>
          {LEGAL_PAGES_PUBLIC && (
            <div className="w-full flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <Link to="/privacy" className="font-semibold text-primary underline underline-offset-4">{lang === 'en' ? 'Privacy Policy' : 'Политика конфиденциальности'}</Link>
              <Link to="/terms" className="font-semibold text-primary underline underline-offset-4">{lang === 'en' ? 'Terms & Conditions' : 'Условия использования'}</Link>
            </div>
          )}
        </footer>
      </section>
    );
  }

  return (
    <section className="min-h-screen pb-32" style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 0px)' }}>

      {/* ── Hero: Tall trainer photo with overlay ── */}
      <motion.div {...fade(0)} className="relative">
        <img
          src={trainerPhoto}
          alt="Illarion Ientin"
          className="w-full h-[70vh] max-h-[640px] min-h-[420px] object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 px-5 pb-6">
          <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.25em] text-primary mb-2">
            {lang === 'en' ? 'Personal Trainer · Limassol' : 'Персональный тренер · Лимассол'}
          </span>
          <h1 className="text-5xl font-extrabold uppercase tracking-tight font-heading leading-[0.9] whitespace-pre-line">
            {lang === 'en' ? 'ILLARION\nIENTIN' : 'ИЛЛАРИОН\nЕНТИН'}
          </h1>
          <div className="flex items-center gap-1.5 mt-3">
            <Shield className="w-4 h-4 text-primary" />
            <span className="text-xs text-primary font-bold">{t(about.accreditation)}</span>
          </div>
        </div>
      </motion.div>

      <div className="px-5">

        {/* ── Stats ── */}
        <motion.div {...fade(0.1)} className="grid grid-cols-3 gap-3 mt-6 mb-7">
          {[
            { value: '200+', label: lang === 'en' ? 'Clients' : 'Клиентов' },
            { value: '8+', label: lang === 'en' ? 'Years' : 'Лет опыта' },
            { value: '1000+', label: lang === 'en' ? 'Group classes' : 'Групп. занятий' },
          ].map((stat, i) => (
            <div key={i} className="text-center py-4 rounded-2xl bg-card border border-border/50">
              <div className="text-3xl font-extrabold text-primary font-heading leading-none">{stat.value}</div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mt-1.5">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* ── Primary CTA: Book ── */}
        <motion.button
          {...fade(0.12)}
          onClick={handleBook}
          className="w-full mb-6 rounded-2xl gradient-primary text-primary-foreground py-4 px-5 flex items-center justify-center gap-2 font-extrabold uppercase tracking-wider text-sm shadow-lg shadow-primary/30 active:scale-[0.98] transition-transform"
        >
          <Calendar className="w-5 h-5" />
          {lang === 'en' ? 'Book a session' : 'Записаться на тренировку'}
        </motion.button>

        {/* ── Bio ── */}
        <motion.div {...fade(0.15)} className="mb-10">
          <p className="text-[15px] text-muted-foreground leading-relaxed">
            {t(about.bio)}
          </p>
        </motion.div>

        {/* ── Philosophy ── */}
        <motion.div {...fade(0.18)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Method' : 'Метод'}>
            {t(philosophy.title)}
          </SectionTitle>
          <div className="space-y-3">
            {philosophy.items.map((p, i) => (
              <div key={i} className="bg-card rounded-2xl border border-border/50 p-4 flex gap-4">
                <div className="text-3xl font-heading font-extrabold text-primary/70 leading-none shrink-0 w-10">{p.n}</div>
                <div>
                  <h3 className="text-base font-extrabold mb-1">{t(p.title)}</h3>
                  <p className="text-[13px] text-muted-foreground leading-relaxed">{t(p.desc)}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Specializations ── */}
        <motion.div {...fade(0.2)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Focus' : 'Направления'}>
            {lang === 'en' ? 'Specializations' : 'Специализации'}
          </SectionTitle>
          <div className="grid grid-cols-2 gap-2.5">
            {specializations.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} className="flex items-center gap-3 bg-card border border-border/50 rounded-xl p-3.5">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-primary" />
                  </div>
                  <span className="text-[13px] font-bold leading-tight">{t(s.label)}</span>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* ── Why me ── */}
        <motion.div {...fade(0.22)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Value' : 'Ценность'}>
            {lang === 'en' ? 'Why Train With Me' : 'Почему я'}
          </SectionTitle>
          <div className="space-y-2.5">
            {reasons.map((reason, i) => {
              const Icon = reason.icon;
              const colors = [
                'from-primary/15 to-primary/5 border-primary/20',
                'from-blue-500/15 to-blue-500/5 border-blue-500/20',
                'from-emerald-500/15 to-emerald-500/5 border-emerald-500/20',
              ];
              return (
                <div key={i} className={`rounded-2xl border bg-gradient-to-br ${colors[i]} p-4 flex items-start gap-3.5`}>
                  <div className="w-11 h-11 rounded-xl bg-background/60 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold mb-1 leading-tight">{t(reason.title)}</h3>
                    <p className="text-[13px] text-muted-foreground leading-snug">{t(reason.desc)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* ── Transformations — horizontal snap scroll ── */}
        <motion.div {...fade(0.25)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Proof' : 'Результат'}>
            {t(transformations.title)}
          </SectionTitle>
          <p className="text-[13px] text-muted-foreground -mt-3 mb-5">{t(transformations.subtitle)}</p>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-hide -mx-5 px-5 pb-2">
            {transformations.items.map((item, i) => {
              const photos = transformationPhotos[i];
              return (
                <div key={i} className="snap-center shrink-0 w-[85%]">
                  {photos && (
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="relative rounded-2xl overflow-hidden">
                        <img src={photos.before} alt={`${lang === 'en' ? 'Client transformation before personal training' : 'Клиент до персональных тренировок'} — Limassol Fitness`} className="w-full h-52 object-cover object-top" />
                        <span className="absolute bottom-2 left-2 bg-background/80 backdrop-blur-sm text-foreground text-[10px] font-bold px-2 py-0.5 rounded-lg uppercase">
                          {lang === 'en' ? 'Before' : 'До'}
                        </span>
                      </div>
                      <div className="relative rounded-2xl overflow-hidden">
                        <img src={photos.after} alt={`${lang === 'en' ? 'Client transformation after personal training' : 'Клиент после персональных тренировок'} — Limassol Fitness`} className="w-full h-52 object-cover object-top" />
                        <span className="absolute bottom-2 left-2 bg-primary/90 text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-lg uppercase">
                          {lang === 'en' ? 'After' : 'После'}
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="bg-card rounded-2xl border border-border/50 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
                          {t(item.name).charAt(0)}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold">{t(item.name)}</h4>
                          <p className="text-[11px] text-muted-foreground">{t(item.duration)}</p>
                        </div>
                      </div>
                      <div className="bg-primary/15 text-primary text-xs font-extrabold px-2.5 py-1 rounded-lg">
                        {item.metric}
                      </div>
                    </div>
                    <p className="text-[13px] font-bold text-primary mb-1">{t(item.result)}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{t(item.desc)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-2 uppercase tracking-wider font-bold">
            {lang === 'en' ? '← Swipe →' : '← Свайп →'}
          </p>
        </motion.div>

        {/* ── Reviews from Google ── */}
        <motion.div {...fade(0.3)} className="mb-10">
          <div className="flex items-end justify-between mb-4">
            <SectionTitle eyebrow={lang === 'en' ? 'Voices' : 'Отзывы'} noMargin>
              {t(reviews.title)}
            </SectionTitle>
            <div className="flex items-center gap-1.5 bg-card px-3 py-1.5 rounded-xl border border-border/50 text-xs font-bold text-primary shrink-0">
              <Star className="w-3.5 h-3.5 fill-primary text-primary" />
              5.0
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground mb-4">{t(reviews.subtitle)}</p>
          <div className="space-y-3">
            {reviews.items.map((review, i) => (
              <div key={i} className="bg-card rounded-2xl border border-border/50 p-4 relative">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <div className="w-9 h-9 rounded-full gradient-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
                    {t(review.name).charAt(0)}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-xs font-bold">{t(review.name)}</h4>
                    <div className="flex items-center gap-2 mt-0.5">
                      <div className="flex gap-0.5">
                        {Array.from({ length: review.rating }).map((_, j) => (
                          <Star key={j} className="w-2.5 h-2.5 fill-primary text-primary" />
                        ))}
                      </div>
                      <span className="text-[10px] text-muted-foreground/60">{t(review.timeAgo)}</span>
                    </div>
                  </div>
                </div>
                <p className="text-[12px] text-muted-foreground leading-relaxed">{t(review.desc)}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Certifications — as icon cards ── */}
        <motion.div {...fade(0.32)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Credentials' : 'Документы'}>
            {t(about.certifications)}
          </SectionTitle>
          <div className="grid grid-cols-2 gap-2.5">
            {about.certs.map((cert, i) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-card border border-border/50 rounded-xl p-3"
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4 text-primary" />
                </div>
                <span className="text-[13px] font-extrabold leading-tight">{cert}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Languages ── */}
        <motion.div {...fade(0.34)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Speak' : 'Общение'} icon={Languages}>
            {lang === 'en' ? 'Languages' : 'Языки'}
          </SectionTitle>
          <div className="grid grid-cols-3 gap-2.5">
            {languagesList.map((l, i) => (
              <div key={i} className="bg-card border border-border/50 rounded-xl p-4 text-center">
                <div className="text-2xl font-heading font-extrabold text-primary leading-none">{l.code}</div>
                <div className="text-xs font-bold mt-2">{t(l.label)}</div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Working Hours ── */}
        <motion.div {...fade(0.36)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Availability' : 'График'} icon={Clock}>
            {lang === 'en' ? 'Working Hours' : 'Часы работы'}
          </SectionTitle>
          <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
            {hours.map((h, i) => (
              <div
                key={i}
                className={`flex items-center justify-between px-4 py-3.5 ${
                  i < hours.length - 1 ? 'border-b border-border/40' : ''
                }`}
              >
                <span className="text-[13px] font-bold">{t(h.day)}</span>
                <span className="text-[13px] font-bold text-primary tabular-nums">
                  {typeof h.time === 'string' ? h.time : t(h.time)}
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Gym + Location: combined ── */}
        <motion.div {...fade(0.38)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Location' : 'Место'} icon={Building2}>
            {lang === 'en' ? 'Where We Train' : 'Где тренируемся'}
          </SectionTitle>
          <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-foreground">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.2),transparent_60%)] pointer-events-none" />
            <div className="relative p-5 flex items-center gap-4">
              <div className="shrink-0 flex flex-col items-center justify-center px-3 py-2 border-2 border-background rounded">
                <span className="text-background text-2xl font-heading font-extrabold uppercase tracking-[0.12em] leading-none">
                  Reload
                </span>
                <span className="text-background/70 text-[8px] font-bold uppercase tracking-[0.3em] leading-none mt-1">
                  Fitness Studio
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-background text-sm font-bold leading-snug">
                  {lang === 'en' ? 'Reload Fitness, Limassol' : 'Reload Fitness, Лимассол'}
                </p>
                <p className="text-background/70 text-[12px] mt-1 leading-snug">{t(contact.address)}</p>
              </div>
            </div>
            <div className="relative grid grid-cols-2 border-t border-background/15">
              <a
                href="https://maps.app.goo.gl/Jh2iDYPA7HyZGLbH7"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-background hover:bg-background/5 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Open in Maps' : 'Открыть карту'}
              </a>
              <a
                href="https://reload-fitness.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-primary border-l border-background/15 hover:bg-background/5 transition-colors"
              >
                reload-fitness.com
                <ArrowUpRight className="w-3 h-3" />
              </a>
            </div>
          </div>
        </motion.div>

        {/* ── FAQ ── */}
        <motion.div {...fade(0.4)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Answers' : 'Ответы'}>
            {lang === 'en' ? 'FAQ' : 'Частые вопросы'}
          </SectionTitle>
          <div className="bg-card border border-border/50 rounded-2xl px-4">
            <Accordion type="single" collapsible defaultValue="item-0" className="w-full">
              {faq.map((item, i) => (
                <AccordionItem
                  key={i}
                  value={`item-${i}`}
                  className={`${i === faq.length - 1 ? 'border-b-0' : 'border-border/40'}`}
                >
                  <AccordionTrigger className="text-left text-[13px] font-bold hover:no-underline py-4">
                    {t(item.q)}
                  </AccordionTrigger>
                  <AccordionContent className="text-[12px] text-muted-foreground leading-relaxed pb-4">
                    {t(item.a)}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </motion.div>

        {/* ── Contact ── */}
        <motion.div {...fade(0.42)} className="mb-10">
          <SectionTitle eyebrow={lang === 'en' ? 'Reach out' : 'Связь'}>
            {t(contact.title)}
          </SectionTitle>

          <div className="space-y-3 mb-4">
            <a href="tel:+35795144819" className="flex items-center gap-3 bg-card rounded-2xl p-4 border border-border/50 hover:border-primary/30 transition-colors">
              <div className="w-11 h-11 rounded-xl gradient-primary flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{lang === 'en' ? 'Call' : 'Позвонить'}</p>
                <p className="text-sm font-bold">{contact.phone}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </a>

            <a
              href="https://wa.me/35795144819"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 bg-card rounded-2xl p-4 border border-border/50 hover:border-primary/30 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-[#25D366]/15 flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5 text-[#25D366]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">WhatsApp</p>
                <p className="text-sm font-bold">{lang === 'en' ? 'Quick message' : 'Быстрое сообщение'}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </a>

            <a
              href={botLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 bg-card rounded-2xl p-4 border border-border/50 hover:border-primary/30 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">Telegram Bot</p>
                <p className="text-sm font-bold">{lang === 'en' ? 'Booking & reminders' : 'Бронирование и напоминания'}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </a>
          </div>

          {/* Socials: personal Telegram + Instagram + Facebook */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: Send, label: lang === 'en' ? 'Telegram' : 'Telegram', href: 'https://t.me/Illarion_Ientin' },
              { icon: Instagram, label: 'Instagram', href: 'https://www.instagram.com/illarion_ientin/' },
              { icon: Facebook, label: 'Facebook', href: 'https://www.facebook.com/illarion.ientin/' },
            ].map((s, i) => (
              <a
                key={i}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-card rounded-xl p-3 flex flex-col items-center gap-1.5 border border-border/50 hover:border-primary/30 transition-all active:scale-95"
              >
                <s.icon className="w-5 h-5 text-primary" />
                <span className="text-[10px] font-bold text-muted-foreground">{s.label}</span>
              </a>
            ))}
          </div>
        </motion.div>

        {/* ── Final CTA: Book ── */}
        <motion.button
          {...fade(0.48)}
          onClick={handleBook}
          className="w-full rounded-2xl gradient-primary text-primary-foreground py-4 px-5 flex items-center justify-center gap-2 font-extrabold uppercase tracking-wider text-sm shadow-lg shadow-primary/30 active:scale-[0.98] transition-transform"
        >
          <Calendar className="w-5 h-5" />
          {lang === 'en' ? 'Book a session' : 'Записаться на тренировку'}
        </motion.button>
      </div>
    </section>
  );
};

interface SectionTitleProps {
  eyebrow: string;
  icon?: React.ComponentType<{ className?: string }>;
  noMargin?: boolean;
  children: React.ReactNode;
}

const SectionTitle = ({ eyebrow, icon: Icon, noMargin, children }: SectionTitleProps) => (
  <div className={noMargin ? '' : 'mb-5'}>
    <div className="flex items-center gap-2 mb-1.5">
      <div className="h-px w-6 bg-primary" />
      <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-primary">{eyebrow}</span>
    </div>
    <h2 className="text-2xl font-heading font-extrabold uppercase tracking-tight leading-none flex items-center gap-2">
      {Icon && <Icon className="w-5 h-5 text-primary" />}
      {children}
    </h2>
  </div>
);

export default AboutSection;

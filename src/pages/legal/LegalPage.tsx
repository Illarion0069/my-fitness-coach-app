import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { LanguageProvider, useLanguage } from '@/contexts/LanguageContext';
import { privacy, terms, type LegalDoc } from './legalContent';

type Kind = 'privacy' | 'terms';

const Body = ({ kind }: { kind: Kind }) => {
  const { lang, setLang } = useLanguage();
  // Dismiss the boot splash overlay, as NotFound does.
  useEffect(() => { (window as any).__appReady = true; document.getElementById('splash')?.classList.remove('show'); }, []);
  const l = lang === 'ru' ? 'ru' : 'en';
  const doc: LegalDoc = (kind === 'privacy' ? privacy : terms)[l];
  const other = kind === 'privacy' ? '/terms' : '/privacy';
  const otherLabel = kind === 'privacy' ? terms[l].title : privacy[l].title;

  return (
    <div className="min-h-screen bg-background text-foreground pt-[env(safe-area-inset-top,0px)] pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <Helmet>
        <title>{`${doc.title} — Limassol Fitness`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="max-w-2xl mx-auto px-5 py-6">
        <div className="flex items-center justify-between gap-3 mb-6">
          <Link to="/" className="text-sm font-semibold text-primary underline underline-offset-4">
            {l === 'en' ? '← Back to site' : '← На сайт'}
          </Link>
          <div className="flex gap-1" role="group" aria-label="Language">
            {(['en', 'ru'] as const).map((x) => (
              <button
                key={x}
                onClick={() => setLang(x)}
                aria-pressed={l === x}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${l === x ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground'}`}
              >
                {x.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-primary/40 bg-primary/10 p-4 mb-6 text-sm" data-testid="legal-draft-banner">
          {l === 'en'
            ? 'DRAFT — not yet approved by the owner or legally reviewed. Items marked [NEEDS OWNER APPROVAL] are not final.'
            : 'ЧЕРНОВИК — не утверждён владельцем и не прошёл юридическую проверку. Пункты с пометкой [ТРЕБУЕТ СОГЛАСОВАНИЯ ВЛАДЕЛЬЦА] не окончательные.'}
        </div>

        <h1 className="font-display text-4xl tracking-wide mb-6">{doc.title}</h1>
        <div className="space-y-6">
          {doc.sections.map((s) => (
            <section key={s.title} className="bg-card rounded-2xl border border-border/50 p-4">
              <h2 className="font-bold mb-2">{s.title}</h2>
              <ul className="space-y-2 text-sm text-muted-foreground leading-relaxed">
                {s.body.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </section>
          ))}
        </div>
        <div className="mt-8 text-sm">
          <Link to={other} className="text-primary underline underline-offset-4">{otherLabel}</Link>
        </div>
      </div>
    </div>
  );
};

const LegalPage = ({ kind }: { kind: Kind }) => (
  <LanguageProvider>
    <Body kind={kind} />
  </LanguageProvider>
);

export default LegalPage;

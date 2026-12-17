import { Home, CreditCard, User, Shield, ShoppingBag } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/i18n/translations';

interface BottomNavProps {
  active: string;
  onNavigate: (section: string) => void;
  showAdmin?: boolean;
  showShop?: boolean;
  /** Public marketing pages: use the editorial paper-and-ink palette. */
  marketing?: boolean;
}

const BottomNav = ({ active, onNavigate, showAdmin = false, showShop = false, marketing = false }: BottomNavProps) => {
  const { t, lang } = useLanguage();
  const nav = translations.nav;

  const items = [
    { id: 'home', icon: Home, label: t(nav.home) },
    { id: 'pricing', icon: CreditCard, label: t(nav.pricing) },
    ...(showShop ? [{ id: 'shop', icon: ShoppingBag, label: lang === 'en' ? 'Shop' : 'Магазин' }] : []),
    { id: 'about', icon: User, label: lang === 'en' ? 'About' : 'Обо мне' },
    ...(showAdmin ? [{ id: 'admin', icon: Shield, label: lang === 'en' ? 'Admin' : 'Админ' }] : []),
  ];

  return (
    <nav className={`${marketing ? 'mkt ' : ''}fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-2xl border-t border-border/50 md:bottom-auto md:top-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:border md:rounded-full md:px-2 md:shadow-lg`} style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto md:h-11 md:gap-1">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={`flex flex-col md:flex-row items-center gap-0.5 md:gap-2 px-3 md:px-4 py-1.5 rounded-xl transition-all duration-200 ${
              active === item.id
                ? 'text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <div className="relative">
              <item.icon className="w-5 h-5" />
              {active === item.id && (
                <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
              )}
            </div>
            <span className="text-[10px] md:text-sm font-semibold">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;

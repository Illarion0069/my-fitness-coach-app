import { useState } from 'react';
import { Calendar, MessageCircle, Send, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import ThemeToggle from '@/components/ThemeToggle';
import BrandMark from '@/components/BrandMark';
import LanguageSwitch from '@/components/LanguageSwitch';
import { useLanguage } from '@/contexts/LanguageContext';

interface DesktopHeaderProps {
  active: string;
  onNavigate: (section: string) => void;
  onBook: () => void;
  onSignIn: () => void;
  showShop: boolean;
  showAdmin?: boolean;
}

const DesktopHeader = ({ active, onNavigate, onBook, onSignIn, showShop, showAdmin = false }: DesktopHeaderProps) => {
  const { lang } = useLanguage();
  const [contactsOpen, setContactsOpen] = useState(false);
  const links = [
    { id: 'home', label: lang === 'en' ? 'Training' : 'Тренировки' },
    { id: 'pricing', label: lang === 'en' ? 'Pricing' : 'Цены' },
    { id: 'about', label: lang === 'en' ? 'About me' : 'Обо мне' },
    ...(showShop ? [{ id: 'shop', label: lang === 'en' ? 'Shop' : 'Магазин' }] : []),
    ...(showAdmin ? [{ id: 'admin', label: lang === 'en' ? 'Admin' : 'Кабинет' }] : []),
  ];
  return (
    <header className="sticky top-0 z-50 hidden shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-foreground bg-background/95 text-foreground px-6 py-3 md:flex lg:flex-nowrap lg:px-8 lg:py-4 xl:px-14">
      <Button variant="ghost" onClick={() => onNavigate('home')} className="shrink-0 gap-2.5 px-0 font-heading text-lg uppercase hover:bg-transparent hover:opacity-70 [&_svg]:size-7"><BrandMark />Limassol Fitness</Button>
      <nav aria-label={lang === 'en' ? 'Main navigation' : 'Основное меню'} className="order-3 flex w-full justify-center items-center gap-1 lg:order-none lg:w-auto">
        {links.map(link => (
          <Button key={link.id} variant="ghost" aria-current={active === link.id ? 'location' : undefined} onClick={() => onNavigate(link.id)} className={active === link.id ? 'text-foreground underline decoration-2 underline-offset-8' : 'text-muted-foreground'}>{link.label}</Button>
        ))}
        <Button variant="ghost" onClick={() => setContactsOpen(true)} className="text-muted-foreground">{lang === 'en' ? 'Contacts' : 'Контакты'}</Button>
      </nav>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitch />
        <Button variant="ghost" onClick={onSignIn} aria-label={showAdmin ? (lang === 'en' ? 'My account' : 'Мой кабинет') : (lang === 'en' ? 'Sign In' : 'Войти')} title={showAdmin ? (lang === 'en' ? 'My account' : 'Мой кабинет') : (lang === 'en' ? 'Sign In' : 'Войти')} size="icon"><UserRound /></Button>
        <Button onClick={onBook}><Calendar />{lang === 'en' ? 'Book a session' : 'Записаться'}</Button>
      </div>
      <Dialog open={contactsOpen} onOpenChange={setContactsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">{lang === 'en' ? 'Contact me' : 'Связаться со мной'}</DialogTitle>
            <DialogDescription>{lang === 'en' ? 'Write in any messenger — I reply fast.' : 'Напишите в любой мессенджер — отвечаю быстро.'}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 pt-2">
            <Button asChild size="lg" className="w-full justify-start gap-3">
              <a href={`https://wa.me/35795144819?text=${encodeURIComponent(lang === 'en' ? 'Hi! I have a question about training.' : 'Здравствуйте! У меня вопрос о тренировках.')}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle />WhatsApp
              </a>
            </Button>
            <Button asChild size="lg" variant="secondary" className="w-full justify-start gap-3">
              <a href="https://t.me/fitnesslimassol" target="_blank" rel="noopener noreferrer">
                <Send />Telegram
              </a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
};

export default DesktopHeader;
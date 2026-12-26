import React, { useState } from 'react';
import {
  ArrowRight,
  CarFront,
  CheckCircle2,
  Info,
  Menu,
  MessageSquare,
  ShieldCheck,
  X,
  AlertCircle,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import { isSafeUrl, isValidEmail, makeSafeId } from '../utils/businessRules';
import { TelegramIcon } from './MotionPrimitives';

const NAV_LINKS = [
  { label: 'Inventory', path: '/inventory' },
  { label: 'Test Drive', path: '/order' },
  { label: 'Support Chat', path: '/chat' },
  { label: 'Reviews', path: '/reviews' },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    role,
    route,
    navigate,
    showroomSettings,
    announcementBar,
    toasts,
    dismissToast,
    pushToast,
    signOutUser,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const portalPath = role === 'admin' ? '/admin' : role === 'driver' ? '/driver' : '/dashboard';
  const portalLabel =
    role === 'admin' ? 'Admin Panel' : role === 'driver' ? 'Driver Portal' : 'My Orders';
  const rawTelegram = showroomSettings.telegramUrl?.trim() || 'https://t.me/PrimeDriveMotors';
  const telegramHref = isSafeUrl(rawTelegram) ? rawTelegram : 'https://t.me/PrimeDriveMotors';

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      pushToast('Please enter a valid email address.', 'error');
      return;
    }
    setSubscribing(true);
    try {
      const id = makeSafeId('sub');
      await setDoc(doc(db, 'newsletter', id), {
        id,
        email: newsletterEmail.trim().toLowerCase(),
        createdAt: serverTimestamp(),
      });
      setNewsletterEmail('');
      pushToast('Subscribed to new showroom arrivals.', 'success');
    } catch {
      pushToast('Unable to save subscription right now.', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0A0F1A]">
      {announcementBar ? (
        <div className="bg-[#0A0F1A] text-amber-300 text-xs py-2 px-4 text-center tracking-wide border-b border-white/10">
          {announcementBar}
        </div>
      ) : null}

      <header className="sticky top-0 z-40 bg-[#0A0F1A]/95 backdrop-blur-md border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md"
          >
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-[#0A0F1A] flex items-center justify-center shrink-0">
              <CarFront className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <span className="block font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
                {showroomSettings.brandName}
              </span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-amber-400 whitespace-nowrap">
                Crypto Showroom
              </span>
            </div>
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
            {NAV_LINKS.map((item) => {
              const active =
                item.path === '/' ? route === '/' : route === item.path || route.startsWith(`${item.path}/`);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-amber-400' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Auth/Portal + Primary CTA */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => navigate(portalPath)}
                className="text-sm font-medium text-slate-200 hover:text-amber-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {portalLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-sm font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/order')}
              className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-semibold text-sm px-4 py-2 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Order Test Drive
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div className="md:hidden border-t border-white/10 bg-[#0A0F1A] px-4 py-4 space-y-2 menu-slide-down">
            {NAV_LINKS.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(item.path);
                }}
                className="block w-full text-left py-2.5 px-3 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5 hover:text-amber-400"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(portalPath);
                    }}
                    className="w-full py-2.5 px-3 rounded-lg text-sm font-medium text-left text-amber-300 hover:bg-white/5"
                  >
                    {portalLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="w-full py-2 px-3 rounded-lg text-sm text-left text-slate-400 hover:bg-white/5"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/login');
                  }}
                  className="w-full py-2.5 px-3 rounded-lg text-sm font-medium text-left text-slate-200 hover:bg-white/5"
                >
                  Sign In / Register
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/order');
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 text-[#0A0F1A] font-semibold text-sm text-center"
              >
                Order Doorstep Test Drive
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#0A0F1A] text-slate-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-amber-500 text-[#0A0F1A] flex items-center justify-center">
                <CarFront className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-bold text-white text-base">
                  {showroomSettings.brandName}
                </p>
                <p className="text-[11px] text-amber-400 uppercase tracking-widest">
                  Doorstep Test Drive
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Order any showroom car to your location. Pay only distance-based petrol and driver
              fees in crypto — inspect, drive, then confirm your purchase.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Crypto-Only: USDT, BTC, ETH</span>
            </div>
          </div>

          <div>
            <h3 className="font-display text-white font-semibold text-sm mb-4">Showroom</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button onClick={() => navigate('/inventory')} className="hover:text-amber-400 cursor-pointer">
                  Full Car Inventory
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/order')} className="hover:text-amber-400 cursor-pointer">
                  Order Doorstep Test Drive
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/reviews')} className="hover:text-amber-400 cursor-pointer">
                  Buyer Reviews
                </button>
              </li>
              <li>
                <button onClick={() => navigate(portalPath)} className="hover:text-amber-400 cursor-pointer">
                  {user ? portalLabel : 'Customer & Admin Login'}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-white font-semibold text-sm mb-4">Support &amp; Policies</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  onClick={() => navigate('/chat')}
                  className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  Live Admin Support Chat
                </button>
              </li>
              <li>
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#38BDF8] hover:text-[#7DD3FC] transition-colors cursor-pointer"
                >
                  <TelegramIcon className="w-4 h-4" />
                  Join on Telegram
                </a>
              </li>
              <li>
                <button onClick={() => navigate('/legal/crypto-policy')} className="hover:text-amber-400 cursor-pointer">
                  Crypto-Only Policy
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/legal/test-drive-policy')} className="hover:text-amber-400 cursor-pointer">
                  Test-Drive &amp; Dispatch Policy
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/legal/terms-of-service')} className="hover:text-amber-400 cursor-pointer">
                  Terms of Service
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/legal/privacy-policy')} className="hover:text-amber-400 cursor-pointer">
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-white font-semibold text-sm mb-4">New Arrivals</h3>
            <p className="text-sm text-slate-400 mb-3">
              Get notified when new showroom vehicles arrive.
            </p>
            <form onSubmit={handleNewsletter} className="space-y-2.5">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
              >
                {subscribing ? 'Subscribing...' : 'Join Showroom Alerts'}
              </button>
            </form>
            <p className="mt-4 text-xs text-slate-500">{showroomSettings.cityPlaceholder}</p>
            <p className="text-xs text-slate-500">{showroomSettings.hoursPlaceholder}</p>
          </div>
        </div>

        <div className="border-t border-white/10 py-5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              &copy; {new Date().getFullYear()} {showroomSettings.brandName}. Support handled
              exclusively through Admin Panel Live Chat.
            </span>
            <span className="font-mono-num text-slate-400">
              Crypto-Only Dispatch &bull; No Card Payments
            </span>
          </div>
        </div>
      </footer>

      {/* Floating Animated Telegram CTA Button */}
      <a
        href={telegramHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with PrimeDrive Motors on Telegram"
        className="group fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 h-12 px-3.5 sm:px-4 rounded-full bg-[#229ED9] hover:bg-[#1C8EC6] text-white font-semibold text-sm shadow-xl shadow-[#229ED9]/35 transition-all duration-200 telegram-float-btn focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0F1A]"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#229ED9]/70 pointer-events-none telegram-halo"
        />
        <TelegramIcon className="w-5 h-5 shrink-0 relative z-10 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
        <span className="relative z-10 whitespace-nowrap hidden sm:inline">Telegram</span>
      </a>

      {/* Toast Notifications */}
      <div className="fixed bottom-20 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast-slide-in pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm ${
              toast.tone === 'success'
                ? 'bg-[#0A0F1A] border-emerald-500/40 text-emerald-100'
                : toast.tone === 'error'
                  ? 'bg-[#0A0F1A] border-rose-500/50 text-rose-100'
                  : 'bg-[#0A0F1A] border-white/15 text-slate-100'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

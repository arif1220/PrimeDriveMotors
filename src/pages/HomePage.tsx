import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Fuel,
  Gift,
  KeyRound,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_REVIEWS, SHOWROOM_FAQS } from '../data/catalog';
import {
  calculateDispatchQuote,
  calculateEvDriverOnlyQuote,
  convertUsdToCrypto,
  formatCryptoAmount,
  formatUsd,
  isSafeUrl,
} from '../utils/businessRules';
import type { CarVehicle } from '../types/models';
import { CarCard } from '../components/CarCard';
import { CarDetailModal } from '../components/CarDetailModal';
import {
  HorizontalSlideCarousel,
  ScrollReveal,
  TelegramIcon,
} from '../components/MotionPrimitives';

const HERO_IMAGE = '/src/assets/images/showroom_hero_car_1797749004225.jpg';
const CHRISTMAS_BANNER_IMAGE = '/src/assets/images/christmas_showroom_banner_1797757858241.jpg';
const EV_HERO_IMAGE = '/src/assets/images/car_electric_sedan_1797749004742.jpg';
const SUV_HERO_IMAGE = '/src/assets/images/car_luxury_suv_1797749004817.jpg';

const HERO_SLIDE_MS = 5500;

interface HeroSlide {
  id: string;
  image: string;
  alt: string;
  eyebrow: string;
  eyebrowAccent: string;
  headline: string;
  subtext: string;
  primaryLabel: string;
  primaryAction: 'order' | 'ev' | 'inventory';
  secondaryLabel: string;
  secondaryAction: 'inventory' | 'order' | 'ev';
  accentClass: string;
  stats: Array<{ value: string; label: string; highlight?: boolean }>;
}

const STEPS = [
  {
    num: '01',
    title: 'Choose Any Showroom Car',
    desc: 'Browse sedans, SUVs, sports coupes, EVs, pickups, and luxury MPVs with full specs and km/L economy.',
    icon: CarFront,
  },
  {
    num: '02',
    title: 'Pay Petrol + Driver Fee in Crypto',
    desc: 'Enter your distance in km. Petrol/Hybrid/Diesel pay fuel + driver; Electric EVs pay ONLY the driver per-km rate in USDT, BTC, or ETH.',
    icon: Coins,
  },
  {
    num: '03',
    title: 'Inspect & Test Drive at Your Door',
    desc: 'Once Admin verifies your crypto txHash, our assigned driver brings the car directly to your address for inspection.',
    icon: KeyRound,
  },
  {
    num: '04',
    title: 'Confirm or Decline After Drive',
    desc: 'Zero upfront car payment. Love it? Click Confirm Order. Not right? Click Decline After Drive with no obligation.',
    icon: CheckCircle2,
  },
];

export const HomePage: React.FC = () => {
  const { cars, showroomSettings, navigate, setSelectedCarForOrder } = useApp();
  const [detailCar, setDetailCar] = useState<CarVehicle | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Hero slideshow state
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const heroTouchStartX = useRef<number | null>(null);

  const rawTelegram = showroomSettings.telegramUrl?.trim() || 'https://t.me/PrimeDriveMotors';
  const telegramHref = isSafeUrl(rawTelegram) ? rawTelegram : 'https://t.me/PrimeDriveMotors';

  const heroSlides = useMemo<HeroSlide[]>(
    () => [
      {
        id: 'flagship',
        image: HERO_IMAGE,
        alt: 'Luxury black grand tourer coupe inside PrimeDrive Motors showroom',
        eyebrow: 'Crypto-Only Showroom • Doorstep Test Drive',
        eyebrowAccent: 'text-amber-400',
        headline: 'Test Drive at Your Door. Pay Only Petrol & Driver in Crypto.',
        subtext:
          'Order any vehicle from our full showroom straight to your driveway. Cover only the distance-based fuel and driver dispatch fee in crypto, inspect and drive it first, then confirm your order.',
        primaryLabel: 'Order Doorstep Test Drive',
        primaryAction: 'order',
        secondaryLabel: `Browse All ${cars.length} Cars`,
        secondaryAction: 'inventory',
        accentClass: 'bg-amber-500 hover:bg-amber-400 text-[#0A0F1A]',
        stats: [
          { value: `${cars.length}+`, label: 'Showroom Cars' },
          { value: '3 Coins', label: 'USDT · BTC · ETH', highlight: true },
          { value: '0% Down', label: 'Before Test Drive' },
        ],
      },
      {
        id: 'christmas',
        image: CHRISTMAS_BANNER_IMAGE,
        alt: 'Crimson sports coupe inside a modern showroom decorated for Christmas',
        eyebrow: 'Christmas Offer · Limited Holiday Event',
        eyebrowAccent: 'text-red-400',
        headline: 'Season of Drive. Special Christmas Showroom Event.',
        subtext:
          'Celebrate the holidays from your own driveway. Flexible 12–48 month installment plans at 0% APR and a complimentary doorstep inspection before you confirm.',
        primaryLabel: 'Claim Christmas Offer',
        primaryAction: 'order',
        secondaryLabel: 'View Holiday Fleet',
        secondaryAction: 'inventory',
        accentClass: 'bg-amber-500 hover:bg-amber-400 text-[#0A0F1A]',
        stats: [
          { value: '0% APR', label: '12–48 Mo Plans', highlight: true },
          { value: 'Free', label: 'Doorstep Check' },
          { value: 'Dec 31', label: 'Ends This Season' },
        ],
      },
      {
        id: 'electric',
        image: EV_HERO_IMAGE,
        alt: 'Sleek electric luxury sedan inside dark modern showroom',
        eyebrow: 'Electric EV Policy • Driver Per-KM Only',
        eyebrowAccent: 'text-emerald-400',
        headline: 'Electric Cars: Pay Only Driver Per-KM Rate in Advance.',
        subtext: `Zero petrol or charging fee and zero fixed base fee on every electric vehicle. Enter any unlimited distance and pay strictly $${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km for driver dispatch.`,
        primaryLabel: 'Open EV Calculator',
        primaryAction: 'ev',
        secondaryLabel: 'Browse Electric Fleet',
        secondaryAction: 'inventory',
        accentClass: 'bg-emerald-500 hover:bg-emerald-400 text-[#052118]',
        stats: [
          { value: '$0 Fuel', label: 'Charging Waived', highlight: true },
          { value: '$0 Base', label: 'No Fixed Fee' },
          { value: `$${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km`, label: 'Driver Rate Only' },
        ],
      },
      {
        id: 'global',
        image: SUV_HERO_IMAGE,
        alt: 'Full-size luxury SUV ready for unlimited distance doorstep dispatch',
        eyebrow: 'Unlimited KM Dispatch • 60 Global Brands',
        eyebrowAccent: 'text-amber-300',
        headline: '60 Global Car Brands. Unlimited KM Doorstep Delivery.',
        subtext:
          'From affordable city hatchbacks starting under $12K to flagship luxury SUVs — enter any delivery distance with instant crypto calculation and direct Admin support.',
        primaryLabel: 'Order Unlimited KM Drive',
        primaryAction: 'order',
        secondaryLabel: 'Explore All Brands',
        secondaryAction: 'inventory',
        accentClass: 'bg-amber-500 hover:bg-amber-400 text-[#0A0F1A]',
        stats: [
          { value: 'Unlimited', label: 'KM Distance Range', highlight: true },
          { value: '60 Brands', label: 'Luxury & Budget' },
          { value: '12–48 Mo', label: 'Installment Option' },
        ],
      },
    ],
    [cars.length, showroomSettings.driverRatePerKmUsd],
  );

  useEffect(() => {
    if (heroPaused) return;
    const id = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, HERO_SLIDE_MS);
    return () => window.clearInterval(id);
  }, [heroPaused, heroSlides.length]);

  const handleHeroAction = (action: 'order' | 'ev' | 'inventory') => {
    if (action === 'ev') {
      document.getElementById('ev-calculator')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    navigate(action === 'order' ? '/order' : '/inventory');
  };

  // Fuel / Hybrid / Diesel calculator state
  const fuelCars = useMemo(() => cars.filter((c) => c.fuelType !== 'Electric'), [cars]);
  const electricCars = useMemo(() => cars.filter((c) => c.fuelType === 'Electric'), [cars]);

  const [calcCarId, setCalcCarId] = useState<string>(
    cars.find((c) => c.fuelType !== 'Electric')?.id || cars[0]?.id || '',
  );
  const [calcDistance, setCalcDistance] = useState<number>(15);

  // Separate Electric EV (Driver Per-KM Only) calculator state
  const [evCarId, setEvCarId] = useState<string>(
    cars.find((c) => c.fuelType === 'Electric')?.id || '',
  );
  const [evDistance, setEvDistance] = useState<number>(15);

  const selectedCalcCar = useMemo(
    () => fuelCars.find((c) => c.id === calcCarId) || fuelCars[0] || cars[0],
    [fuelCars, cars, calcCarId],
  );

  const selectedEvCar = useMemo(
    () => electricCars.find((c) => c.id === evCarId) || electricCars[0] || null,
    [electricCars, evCarId],
  );

  const calcQuote = useMemo(() => {
    if (!selectedCalcCar) return null;
    return calculateDispatchQuote(selectedCalcCar, calcDistance, showroomSettings);
  }, [selectedCalcCar, calcDistance, showroomSettings]);

  const evQuote = useMemo(
    () => calculateEvDriverOnlyQuote(evDistance, showroomSettings.driverRatePerKmUsd),
    [evDistance, showroomSettings.driverRatePerKmUsd],
  );

  const usdtWallet =
    showroomSettings.wallets.find((w) => w.code === 'USDT_TRC20') || showroomSettings.wallets[0];

  const featuredCars = useMemo(() => {
    const featured = cars.filter((c) => c.featured);
    return (featured.length >= 6 ? featured : cars).slice(0, 9);
  }, [cars]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cars) {
      map.set(c.category, (map.get(c.category) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [cars]);

  const budgetCars = useMemo(
    () => [...cars].sort((a, b) => a.priceUsd - b.priceUsd).slice(0, 9),
    [cars],
  );

  const brandCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cars) {
      map.set(c.make, (map.get(c.make) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [cars]);

  const brandsRowA = useMemo(() => brandCounts.filter((_, i) => i % 2 === 0), [brandCounts]);
  const brandsRowB = useMemo(() => brandCounts.filter((_, i) => i % 2 === 1), [brandCounts]);

  const handleOrder = (car: CarVehicle) => {
    setSelectedCarForOrder(car);
    navigate('/order');
  };

  const activeSlide = heroSlides[heroIndex] || heroSlides[0];

  return (
    <div className="bg-[#F8FAFC] overflow-x-clip">
      {/* Multi-Slide Animated Hero Showcase */}
      <section
        aria-roledescription="carousel"
        aria-label="PrimeDrive Motors Featured Slides"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onTouchStart={(e) => {
          heroTouchStartX.current = e.touches[0]?.clientX ?? null;
          setHeroPaused(true);
        }}
        onTouchEnd={(e) => {
          const start = heroTouchStartX.current;
          const end = e.changedTouches[0]?.clientX ?? null;
          heroTouchStartX.current = null;
          if (start !== null && end !== null) {
            const delta = end - start;
            if (delta > 50) setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
            else if (delta < -50) setHeroIndex((prev) => (prev + 1) % heroSlides.length);
          }
          setHeroPaused(false);
        }}
        className="relative bg-[#0A0F1A] text-white overflow-hidden min-h-[620px] lg:min-h-[700px] flex items-center"
      >
        {/* Crossfading Ken-Burns Background Slides */}
        {heroSlides.map((slide, idx) => {
          const isActive = idx === heroIndex;
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
                isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <img
                key={isActive ? `${slide.id}-active` : slide.id}
                src={slide.image}
                alt={slide.alt}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover object-center opacity-75 ${
                  isActive ? 'hero-ken-burns' : ''
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0A0F1A] via-[#0A0F1A]/80 to-[#0A0F1A]/25" />
            </div>
          );
        })}

        {/* Active Slide Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-28 w-full">
          <div key={activeSlide.id} className="max-w-2xl space-y-6 hero-content-stagger">
            <p className={`text-xs font-semibold uppercase tracking-[0.22em] ${activeSlide.eyebrowAccent}`}>
              {activeSlide.eyebrow}
            </p>
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.06] text-white text-balance">
              {activeSlide.headline}
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              {activeSlide.subtext}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => handleHeroAction(activeSlide.primaryAction)}
                className={`inline-flex items-center gap-2 font-bold text-sm sm:text-base px-6 py-3.5 rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer ${activeSlide.accentClass}`}
              >
                {activeSlide.primaryLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleHeroAction(activeSlide.secondaryAction)}
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm sm:text-base px-6 py-3.5 rounded-lg backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer"
              >
                {activeSlide.secondaryLabel}
              </button>
            </div>

            <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-3 sm:gap-6 max-w-lg text-sm">
              {activeSlide.stats.map((stat) => (
                <div key={stat.label}>
                  <p
                    className={`font-mono-num font-bold text-lg sm:text-2xl whitespace-nowrap ${
                      stat.highlight ? activeSlide.eyebrowAccent : 'text-white'
                    }`}
                  >
                    {stat.value}
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hero Slide Controls (Progress Indicators + Prev/Next) */}
        <div className="absolute bottom-16 left-0 right-0 z-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5" role="tablist" aria-label="Hero slides">
              {heroSlides.map((slide, idx) => {
                const active = idx === heroIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Slide ${idx + 1}: ${slide.id}`}
                    onClick={() => setHeroIndex(idx)}
                    className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                      active ? 'w-12 bg-white/25' : 'w-5 bg-white/30 hover:bg-white/60'
                    }`}
                  >
                    {active ? (
                      <span
                        key={`${slide.id}-${heroPaused ? 'paused' : 'run'}`}
                        style={{ '--slide-duration': `${HERO_SLIDE_MS}ms` } as React.CSSProperties}
                        className={`absolute inset-0 bg-amber-400 slide-progress-fill ${
                          heroPaused ? 'slide-progress-paused' : ''
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
              <span className="font-mono-num text-[11px] text-slate-300 ml-2 hidden sm:inline">
                0{heroIndex + 1} / 0{heroSlides.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                }
                aria-label="Previous hero slide"
                className="w-10 h-10 rounded-full border border-white/25 bg-[#0A0F1A]/60 backdrop-blur-sm text-white hover:border-amber-400 hover:text-amber-400 flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                aria-label="Next hero slide"
                className="w-10 h-10 rounded-full border border-white/25 bg-[#0A0F1A]/60 backdrop-blur-sm text-white hover:border-amber-400 hover:text-amber-400 flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Distance-Based Petrol + Driver Calculator Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10 space-y-5">
        <ScrollReveal direction="up">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 lg:p-8 transition-shadow duration-300 hover:shadow-2xl">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-4 flex-1">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
                    Petrol, Hybrid &amp; Diesel Estimator
                  </p>
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0A0F1A] mt-0.5">
                    Estimate Petrol &amp; Driver Cost Before Ordering
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="home-calc-car"
                      className="block text-xs font-semibold text-slate-600 mb-1.5"
                    >
                      Select Fuel / Hybrid / Diesel Car
                    </label>
                    <select
                      id="home-calc-car"
                      value={selectedCalcCar?.id || ''}
                      onChange={(e) => setCalcCarId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white text-[#0A0F1A] focus:outline-none focus:border-amber-500"
                    >
                      {fuelCars.map((car) => (
                        <option key={car.id} value={car.id}>
                          {car.title} ({car.kmPerLiter} km/L)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
                      <label htmlFor="home-calc-distance">
                        Your Distance (One-Way &bull; Unlimited km)
                      </label>
                      <span className="font-mono-num text-amber-700 font-bold">
                        {calcDistance.toLocaleString()} km
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        id="home-calc-distance"
                        type="range"
                        min={1}
                        max={Math.max(500, calcDistance)}
                        step={1}
                        value={calcDistance}
                        onChange={(e) => setCalcDistance(Number(e.target.value))}
                        className="flex-1 accent-amber-500 cursor-pointer"
                      />
                      <input
                        id="home-calc-distance-input"
                        type="number"
                        min={1}
                        step="any"
                        value={calcDistance}
                        aria-label="Fuel vehicle distance in kilometers (unlimited)"
                        onChange={(e) => setCalcDistance(Math.max(1, Number(e.target.value) || 1))}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[#0A0F1A] font-mono-num text-sm text-right"
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mt-1">
                      <span>1 km</span>
                      <span>100 km</span>
                      <span>500 km</span>
                      <span>Unlimited</span>
                    </div>
                  </div>
                </div>
              </div>

              {calcQuote ? (
                <div className="lg:w-[390px] rounded-xl bg-[#0A0F1A] text-white p-5 space-y-2.5 shrink-0">
                  <div className="flex justify-between text-sm text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Fuel className="w-4 h-4 text-amber-400" />
                      Fuel ({calcQuote.estimatedFuelUnits} {calcQuote.fuelUnitLabel})
                    </span>
                    <span className="font-mono-num">{formatUsd(calcQuote.fuelCostUsd)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-amber-400" />
                      Driver Fee ({calcQuote.distanceKm.toLocaleString()} km)
                    </span>
                    <span className="font-mono-num">{formatUsd(calcQuote.driverFeeUsd)}</span>
                  </div>
                  <div className="pt-2.5 border-t border-white/15 flex items-baseline justify-between">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-amber-300">
                        Upfront Crypto Total
                      </p>
                      <p className="font-mono-num font-bold text-2xl text-white">
                        {formatUsd(calcQuote.totalDispatchUsd)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-sm text-amber-400">
                        &asymp;{' '}
                        {formatCryptoAmount(
                          convertUsdToCrypto(calcQuote.totalDispatchUsd, usdtWallet),
                          usdtWallet.code,
                        )}{' '}
                        {usdtWallet.symbol}
                      </p>
                      <button
                        type="button"
                        onClick={() => selectedCalcCar && handleOrder(selectedCalcCar)}
                        className="text-xs font-semibold text-white underline underline-offset-4 hover:text-amber-300 mt-1 cursor-pointer"
                      >
                        Book This Drive &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </ScrollReveal>

        {/* Dedicated Separate Electric EV Calculator (Driver Per-KM Rate Only) */}
        <ScrollReveal direction="up" delayMs={100}>
          <div
            id="ev-calculator"
            className="bg-[#071312] text-white rounded-2xl border border-emerald-500/30 shadow-xl p-6 lg:p-8 transition-shadow duration-300 hover:shadow-2xl hover:border-emerald-400/50"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-4 flex-1">
                <div>
                  <p className="inline-flex items-start sm:items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
                    <Zap className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0" />
                    <span>Electric EV Advance Calculator &bull; Driver Per-KM Only</span>
                  </p>
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-white mt-0.5">
                    Electric Cars: Pay Only Driver Per-KM Rate in Advance
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1">
                    Zero petrol or charging fee and zero fixed base fee — advance is strictly your
                    distance &times;{' '}
                    <span className="font-mono-num font-semibold text-emerald-300">
                      ${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km
                    </span>
                    .
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="home-ev-car"
                      className="block text-xs font-semibold text-slate-300 mb-1.5"
                    >
                      Select Electric EV ({electricCars.length} in stock)
                    </label>
                    <select
                      id="home-ev-car"
                      value={selectedEvCar?.id || ''}
                      onChange={(e) => setEvCarId(e.target.value)}
                      className="w-full px-3.5 pr-9 py-2.5 rounded-lg border border-emerald-500/35 text-sm bg-[#0D1F1D] text-white focus:outline-none focus:border-emerald-400 truncate"
                    >
                      {electricCars.map((car) => (
                        <option key={car.id} value={car.id}>
                          {car.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                      <label htmlFor="home-ev-distance">
                        Your Distance (One-Way &bull; Unlimited km)
                      </label>
                      <span className="font-mono-num text-emerald-300 font-bold">
                        {evDistance.toLocaleString()} km
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        id="home-ev-distance"
                        type="range"
                        min={1}
                        max={Math.max(500, evDistance)}
                        step={1}
                        value={evDistance}
                        onChange={(e) => setEvDistance(Number(e.target.value))}
                        className="flex-1 accent-emerald-400 cursor-pointer"
                      />
                      <input
                        id="home-ev-distance-input"
                        type="number"
                        min={1}
                        step="any"
                        value={evDistance}
                        aria-label="EV distance in kilometers (unlimited)"
                        onChange={(e) => setEvDistance(Math.max(1, Number(e.target.value) || 1))}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-emerald-500/35 bg-[#0D1F1D] text-white font-mono-num text-sm text-right"
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mt-1">
                      <span>1 km</span>
                      <span>100 km</span>
                      <span>500 km</span>
                      <span>Unlimited</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:w-[390px] rounded-xl bg-white/[0.06] border border-emerald-400/25 p-5 space-y-2.5 shrink-0">
                <div className="flex justify-between text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-emerald-400" />
                    Fuel / Charging Fee
                  </span>
                  <span className="font-mono-num text-emerald-300 font-semibold">$0 (Waived)</span>
                </div>
                <div className="flex justify-between text-sm text-slate-300">
                  <span>Fixed Base Driver Fee</span>
                  <span className="font-mono-num text-emerald-300 font-semibold">$0 (Waived)</span>
                </div>
                <div className="flex justify-between text-sm text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-400" />
                    Driver ({evQuote.distanceKm.toLocaleString()} km &times; $
                    {showroomSettings.driverRatePerKmUsd.toFixed(2)})
                  </span>
                  <span className="font-mono-num font-semibold">
                    {formatUsd(evQuote.driverFeeUsd)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-white/15 flex items-baseline justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                      EV Advance Total
                    </p>
                    <p className="font-mono-num font-bold text-2xl text-white">
                      {formatUsd(evQuote.totalDispatchUsd)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-num text-sm text-emerald-300">
                      &asymp;{' '}
                      {formatCryptoAmount(
                        convertUsdToCrypto(evQuote.totalDispatchUsd, usdtWallet),
                        usdtWallet.code,
                      )}{' '}
                      {usdtWallet.symbol}
                    </p>
                    <button
                      type="button"
                      onClick={() => selectedEvCar && handleOrder(selectedEvCar)}
                      className="text-xs font-semibold text-white underline underline-offset-4 hover:text-emerald-300 mt-1 cursor-pointer"
                    >
                      Book EV Test Drive &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Christmas Offer Showcase Banner */}
      <section
        aria-label="Christmas Showroom Offer"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16"
      >
        <ScrollReveal direction="zoom">
          <div className="group relative rounded-3xl overflow-hidden bg-[#070B14] border border-amber-400/25 shadow-2xl min-h-[420px] sm:min-h-[480px] lg:min-h-[520px] flex items-center">
            <div
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-700 via-amber-400 to-emerald-600 z-20"
            />
            <img
              src={CHRISTMAS_BANNER_IMAGE}
              alt="Crimson luxury sports coupe inside a modern showroom decorated with warm golden Christmas trees and snowfall outside"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-right transition-transform duration-1000 ease-out group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/95 via-[#070B14]/75 to-[#070B14]/20" />
            <div className="absolute inset-0 bg-[#070B14]/55 sm:hidden" />

            <div className="relative z-10 w-full px-6 py-12 sm:px-12 lg:px-16">
              <div className="max-w-xl space-y-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-amber-400">
                  <Gift className="w-4 h-4 text-red-400 shrink-0" />
                  <span>Christmas Offer · Limited Holiday Event</span>
                </div>

                <h2 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-[54px] text-white tracking-tight leading-[1.05]">
                  Season of Drive.{' '}
                  <span className="text-amber-400">Special Christmas</span>{' '}
                  Showroom Event.
                </h2>

                <p className="text-sm sm:text-base lg:text-lg text-slate-200 leading-relaxed max-w-lg">
                  Celebrate the holidays from your own driveway. Pay only petrol and driver dispatch
                  in crypto, enjoy flexible 12–48 month installment options at 0% APR, and receive
                  a full doorstep inspection before you confirm.
                </p>

                <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-3 pb-3 border-y border-white/15 max-w-lg">
                  <div className="min-w-0">
                    <p className="font-mono-num font-bold text-base sm:text-2xl text-amber-400 whitespace-nowrap">
                      0% APR
                    </p>
                    <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">12–48 Mo Plans</p>
                  </div>
                  <div className="min-w-0 border-l border-white/15 pl-3 sm:pl-6">
                    <p className="font-mono-num font-bold text-base sm:text-2xl text-white whitespace-nowrap">
                      Free
                    </p>
                    <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">Doorstep Check</p>
                  </div>
                  <div className="min-w-0 border-l border-white/15 pl-3 sm:pl-6">
                    <p className="font-mono-num font-bold text-base sm:text-2xl text-red-400 whitespace-nowrap">
                      Dec 31
                    </p>
                    <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">Ends This Season</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/order')}
                    className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm sm:text-base px-6 py-3.5 rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    Claim Christmas Test Drive
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/inventory')}
                    className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm sm:text-base px-6 py-3.5 rounded-lg backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    View Holiday Fleet
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Featured Showroom Inventory Slider */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <ScrollReveal direction="up">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                Featured Lineup
              </p>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-[#0A0F1A] mt-1 tracking-tight">
                Showroom Vehicles Ready for Dispatch
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/inventory')}
              className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#0A0F1A] hover:text-amber-700 cursor-pointer shrink-0 transition-colors"
            >
              View All {cars.length} Cars
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="up" delayMs={80}>
          <HorizontalSlideCarousel
            items={featuredCars}
            keyExtractor={(car) => car.id}
            autoPlayMs={4500}
            ariaLabel="Featured Showroom Vehicles"
            renderItem={(car) => {
              const est = calculateDispatchQuote(car, 15, showroomSettings).totalDispatchUsd;
              return (
                <CarCard
                  car={car}
                  onViewDetails={setDetailCar}
                  onOrderTestDrive={handleOrder}
                  estimatedDispatchUsd={est}
                />
              );
            }}
          />
        </ScrollReveal>

        {/* Affordable Budget Picks Slider */}
        <div className="mt-16 pt-12 border-t border-slate-200">
          <ScrollReveal direction="up">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                  Best Value Entry Lineup
                </p>
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0A0F1A] mt-1 tracking-tight">
                  Affordable Cars From Every Brand
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/inventory?price=under_20k')}
                className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#0A0F1A] hover:text-amber-700 cursor-pointer shrink-0 transition-colors"
              >
                View All Under $20K
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </ScrollReveal>

          <ScrollReveal direction="up" delayMs={80}>
            <HorizontalSlideCarousel
              items={budgetCars}
              keyExtractor={(car) => car.id}
              autoPlayMs={5200}
              ariaLabel="Affordable Cars From Every Brand"
              renderItem={(car) => {
                const est = calculateDispatchQuote(car, 15, showroomSettings).totalDispatchUsd;
                return (
                  <CarCard
                    car={car}
                    onViewDetails={setDetailCar}
                    onOrderTestDrive={handleOrder}
                    estimatedDispatchUsd={est}
                  />
                );
              }}
            />
          </ScrollReveal>
        </div>

        {/* All Categories Quick Filter Bar */}
        <ScrollReveal direction="up" className="mt-14 pt-10 border-t border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
              Explore by Vehicle Category
            </h3>
            <span className="text-xs text-slate-500">{categoryCounts.length} categories stocked</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categoryCounts.slice(0, 12).map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => navigate(`/inventory?category=${encodeURIComponent(cat)}`)}
                className="text-left p-3.5 rounded-xl bg-white border border-slate-200 hover:border-amber-500 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-pointer"
              >
                <p className="font-semibold text-sm text-[#0A0F1A] truncate">{cat}</p>
                <p className="font-mono-num text-xs text-slate-500 mt-0.5">
                  {count} {count === 1 ? 'vehicle' : 'vehicles'}
                </p>
              </button>
            ))}
          </div>
        </ScrollReveal>

        {/* Continuous Sliding Brand Marquee */}
        <ScrollReveal direction="up" className="mt-12 pt-10 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
              Shop by Global Car Brand
            </h3>
            <span className="text-xs text-slate-500">
              {brandCounts.length} brands in stock · Hover to pause
            </span>
          </div>
          <div className="marquee-shell marquee-fade-mask overflow-hidden space-y-3 py-1">
            <div className="marquee-track-left gap-3">
              {[...brandsRowA, ...brandsRowA].map(([make, count], i) => (
                <button
                  key={`a-${make}-${i}`}
                  type="button"
                  onClick={() => navigate(`/inventory?make=${encodeURIComponent(make)}`)}
                  className="shrink-0 mr-3 px-4 py-2 rounded-lg bg-white border border-slate-200 hover:border-amber-500 hover:bg-[#0A0F1A] hover:text-amber-400 text-xs font-semibold text-[#0A0F1A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {make} <span className="font-mono-num opacity-60">({count})</span>
                </button>
              ))}
            </div>
            <div className="marquee-track-right gap-3">
              {[...brandsRowB, ...brandsRowB].map(([make, count], i) => (
                <button
                  key={`b-${make}-${i}`}
                  type="button"
                  onClick={() => navigate(`/inventory?make=${encodeURIComponent(make)}`)}
                  className="shrink-0 mr-3 px-4 py-2 rounded-lg bg-white border border-slate-200 hover:border-amber-500 hover:bg-[#0A0F1A] hover:text-amber-400 text-xs font-semibold text-[#0A0F1A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {make} <span className="font-mono-num opacity-60">({count})</span>
                </button>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* How Doorstep Test Drive + Crypto Payment Works */}
      <section className="bg-[#0A0F1A] text-white py-20 showroom-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal direction="left">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                How It Works
              </p>
              <h2 className="font-display font-bold text-3xl sm:text-4xl mt-1 tracking-tight">
                From Showroom to Your Street in Four Steps
              </h2>
              <p className="text-slate-400 mt-3 text-base">
                Built for transparency: pay strictly for fuel and driver dispatch in crypto while
                you test drive the car yourself.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <ScrollReveal key={step.num} direction="up" delayMs={idx * 90}>
                  <div className="h-full rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] hover:border-amber-400/40 hover:-translate-y-1 transition-all duration-300 p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono-num text-xs font-bold text-slate-500">
                        STEP {step.num}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-white">{step.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{step.desc}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Crypto-Only Accepted Networks Band */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <ScrollReveal direction="up">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 hover:shadow-lg transition-shadow duration-300">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
                <ShieldCheck className="w-4 h-4" />
                100% Crypto-Only Checkout
              </div>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0A0F1A]">
                Fast Crypto Checkout. Verified On-Chain by Admin.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every petrol and driver dispatch payment is settled directly via crypto wallet
                transfer. Submit your transaction hash (txHash) and our Admin verifies it before
                dispatching your car.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
              {showroomSettings.wallets
                .filter((w) => w.enabled)
                .map((wallet) => (
                  <div
                    key={wallet.code}
                    className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-amber-400 hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <p className="font-mono-num font-bold text-sm text-[#0A0F1A]">
                      {wallet.symbol}
                    </p>
                    <p className="text-[11px] text-slate-500">{wallet.network}</p>
                  </div>
                ))}
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Showroom Reviews Auto-Slider */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <ScrollReveal direction="up">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                Driver &amp; Buyer Feedback
              </p>
              <h2 className="font-display font-bold text-3xl text-[#0A0F1A] mt-1 tracking-tight">
                What Buyers Say About Doorstep Test Drives
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reviews')}
              className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#0A0F1A] hover:text-amber-700 cursor-pointer shrink-0 transition-colors"
            >
              Read All &amp; Write Review
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </ScrollReveal>

        <ScrollReveal direction="up" delayMs={80}>
          <HorizontalSlideCarousel
            items={DEFAULT_REVIEWS}
            keyExtractor={(rev) => rev.id}
            autoPlayMs={5000}
            ariaLabel="Buyer Reviews"
            renderItem={(rev) => (
              <article className="h-full bg-white rounded-2xl border border-slate-200 hover:border-amber-400/60 hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md">
                <div className="space-y-3">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100">
                  <p className="font-display font-bold text-sm text-[#0A0F1A]">
                    {rev.customerName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{rev.carTitle}</p>
                </div>
              </article>
            )}
          />
        </ScrollReveal>
      </section>

      {/* Admin-Only Live Support Chat & Telegram Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <ScrollReveal direction="zoom">
          <div className="rounded-2xl bg-[#131B2E] text-white p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border border-white/10">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                Direct Admin Control
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                Need Help? Chat Live with Admin or Message Us on Telegram.
              </h2>
              <p className="text-slate-300 text-sm sm:text-base max-w-2xl">
                Ask about vehicle availability, unlimited delivery distances, crypto txHash
                verification, or 12–48 month installment terms after your test drive.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
              <button
                type="button"
                onClick={() => navigate('/chat')}
                className="inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm px-6 py-3.5 rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Open Live Admin Chat
              </button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#229ED9] hover:bg-[#1C8EC6] text-white font-semibold text-sm px-5 py-3.5 rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <TelegramIcon className="w-4 h-4" />
                  Telegram
                </a>
                <button
                  type="button"
                  onClick={() => navigate('/reviews')}
                  className="inline-flex items-center justify-center gap-2 border border-white/25 hover:bg-white/10 text-white font-semibold text-sm px-5 py-3.5 rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <MapPin className="w-4 h-4" />
                  Reviews
                </button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* FAQs */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <ScrollReveal direction="up">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              Frequently Asked Questions
            </p>
            <h2 className="font-display font-bold text-3xl text-[#0A0F1A] mt-1">
              Doorstep Delivery, Fuel Math &amp; Crypto Answers
            </h2>
          </div>
        </ScrollReveal>

        <div className="space-y-3">
          {SHOWROOM_FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <ScrollReveal key={item.q} direction="up" delayMs={idx * 45}>
                <div className="bg-white rounded-xl border border-slate-200 hover:border-amber-300 overflow-hidden transition-colors">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-display font-semibold text-sm sm:text-base text-[#0A0F1A]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-300 ${
                        open ? 'rotate-180 text-amber-600' : ''
                      }`}
                    />
                  </button>
                  {open ? (
                    <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3 faq-expand">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      <CarDetailModal
        car={detailCar}
        onClose={() => setDetailCar(null)}
        onOrderTestDrive={handleOrder}
      />
    </div>
  );
};

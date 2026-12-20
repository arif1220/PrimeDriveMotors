import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CarFront,
  CheckCircle2,
  ChevronDown,
  Coins,
  Fuel,
  KeyRound,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_REVIEWS, SHOWROOM_FAQS } from '../data/catalog';
import { calculateDispatchQuote, convertUsdToCrypto, formatCryptoAmount, formatUsd } from '../utils/businessRules';
import type { CarVehicle } from '../types/models';
import { CarCard } from '../components/CarCard';
import { CarDetailModal } from '../components/CarDetailModal';

const HERO_IMAGE = '/src/assets/images/showroom_hero_car_1797749004225.jpg';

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
    desc: 'Enter your distance in km. Pay ONLY round-trip petrol (or EV kWh eq.) and driver fee using USDT, BTC, or ETH.',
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

  // Interactive quick distance calculator state
  const [calcCarId, setCalcCarId] = useState<string>(cars[0]?.id || '');
  const [calcDistance, setCalcDistance] = useState<number>(15);

  const selectedCalcCar = useMemo(
    () => cars.find((c) => c.id === calcCarId) || cars[0],
    [cars, calcCarId],
  );

  const calcQuote = useMemo(() => {
    if (!selectedCalcCar) return null;
    return calculateDispatchQuote(selectedCalcCar, calcDistance, showroomSettings);
  }, [selectedCalcCar, calcDistance, showroomSettings]);

  const usdtWallet = showroomSettings.wallets.find((w) => w.code === 'USDT_TRC20') || showroomSettings.wallets[0];

  const featuredCars = useMemo(() => {
    const featured = cars.filter((c) => c.featured);
    return (featured.length >= 6 ? featured : cars).slice(0, 6);
  }, [cars]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cars) {
      map.set(c.category, (map.get(c.category) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [cars]);

  const handleOrder = (car: CarVehicle) => {
    setSelectedCarForOrder(car);
    navigate('/order');
  };

  return (
    <div className="bg-[#F8FAFC]">
      {/* Hero Section */}
      <section className="relative bg-[#0A0F1A] text-white overflow-hidden min-h-[600px] lg:min-h-[680px] flex items-center">
        <img
          src={HERO_IMAGE}
          alt="Luxury black grand tourer coupe inside PrimeDrive Motors showroom"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0F1A] via-[#0A0F1A]/80 to-[#0A0F1A]/25" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-400">
              Crypto-Only Showroom &bull; Doorstep Test Drive
            </p>
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.06] text-white">
              Test Drive at Your Door. Pay Only Petrol &amp; Driver in Crypto.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Order any vehicle from our full showroom straight to your driveway. Cover only the
              distance-based fuel and driver dispatch fee in crypto, inspect and drive it first,
              then confirm your order.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/order')}
                className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm sm:text-base px-6 py-3.5 rounded-lg transition-colors cursor-pointer"
              >
                Order Doorstep Test Drive
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/inventory')}
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm sm:text-base px-6 py-3.5 rounded-lg backdrop-blur-sm transition-colors cursor-pointer"
              >
                Browse All {cars.length} Cars
              </button>
            </div>

            <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-3 sm:gap-6 max-w-lg text-sm">
              <div>
                <p className="font-mono-num font-bold text-lg sm:text-2xl text-white whitespace-nowrap">
                  {cars.length}+
                </p>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">Showroom Cars</p>
              </div>
              <div>
                <p className="font-mono-num font-bold text-lg sm:text-2xl text-amber-400 whitespace-nowrap">
                  6 Coins
                </p>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">Crypto-Only</p>
              </div>
              <div>
                <p className="font-mono-num font-bold text-lg sm:text-2xl text-white whitespace-nowrap">
                  0% Down
                </p>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">Before Test Drive</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Distance-Based Petrol + Driver Calculator Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-4 flex-1">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
                  Live Dispatch Fee Estimator
                </p>
                <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0A0F1A] mt-0.5">
                  Estimate Petrol &amp; Driver Cost Before Ordering
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="home-calc-car" className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Select Vehicle
                  </label>
                  <select
                    id="home-calc-car"
                    value={selectedCalcCar?.id || ''}
                    onChange={(e) => setCalcCarId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white text-[#0A0F1A] focus:outline-none focus:border-amber-500"
                  >
                    {cars.map((car) => (
                      <option key={car.id} value={car.id}>
                        {car.title} ({car.kmPerLiter} {car.fuelType === 'Electric' ? 'km/u' : 'km/L'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
                    <label htmlFor="home-calc-distance">Your Distance (One-Way)</label>
                    <span className="font-mono-num text-amber-700">{calcDistance} km</span>
                  </div>
                  <input
                    id="home-calc-distance"
                    type="range"
                    min={5}
                    max={Math.min(100, showroomSettings.maxDeliveryDistanceKm)}
                    step={5}
                    value={calcDistance}
                    onChange={(e) => setCalcDistance(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mt-1">
                    <span>5 km</span>
                    <span>25 km</span>
                    <span>50 km</span>
                    <span>100 km</span>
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
                    Driver Fee ({calcDistance} km)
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
                      &asymp; {formatCryptoAmount(convertUsdToCrypto(calcQuote.totalDispatchUsd, usdtWallet), usdtWallet.code)} {usdtWallet.symbol}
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
      </section>

      {/* Featured Showroom Inventory */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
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
            className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#0A0F1A] hover:text-amber-700 cursor-pointer shrink-0"
          >
            View All {cars.length} Cars
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredCars.map((car) => {
            const est = calculateDispatchQuote(car, 15, showroomSettings).totalDispatchUsd;
            return (
              <CarCard
                key={car.id}
                car={car}
                onViewDetails={setDetailCar}
                onOrderTestDrive={handleOrder}
                estimatedDispatchUsd={est}
              />
            );
          })}
        </div>

        {/* All Categories Quick Filter Bar */}
        <div className="mt-12 pt-10 border-t border-slate-200">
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
                className="text-left p-3.5 rounded-xl bg-white border border-slate-200 hover:border-amber-500 transition-colors cursor-pointer"
              >
                <p className="font-semibold text-sm text-[#0A0F1A] truncate">{cat}</p>
                <p className="font-mono-num text-xs text-slate-500 mt-0.5">
                  {count} {count === 1 ? 'vehicle' : 'vehicles'}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How Doorstep Test Drive + Crypto Payment Works */}
      <section className="bg-[#0A0F1A] text-white py-20 showroom-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-4"
                >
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
              );
            })}
          </div>
        </div>
      </section>

      {/* Crypto-Only Accepted Networks Band */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
              <ShieldCheck className="w-4 h-4" />
              100% Crypto-Only Checkout
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0A0F1A]">
              Fast Crypto Checkout. Verified On-Chain by Admin.
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every petrol and driver dispatch payment is settled directly via crypto wallet transfer.
              Submit your transaction hash (txHash) and our Admin verifies it before dispatching your car.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
            {showroomSettings.wallets.filter((w) => w.enabled).map((wallet) => (
              <div
                key={wallet.code}
                className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200"
              >
                <p className="font-mono-num font-bold text-sm text-[#0A0F1A]">{wallet.symbol}</p>
                <p className="text-[11px] text-slate-500">{wallet.network}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Showroom Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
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
            className="inline-flex items-center gap-1.5 font-semibold text-sm text-[#0A0F1A] hover:text-amber-700 cursor-pointer shrink-0"
          >
            Read All &amp; Write Review
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {DEFAULT_REVIEWS.map((rev) => (
            <article
              key={rev.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <p className="font-display font-bold text-sm text-[#0A0F1A]">{rev.customerName}</p>
                <p className="text-xs text-slate-500 truncate">{rev.carTitle}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Admin-Only Live Support Chat Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-2xl bg-[#131B2E] text-white p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Direct Admin Control
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Need Help? Chat Directly Inside Our Admin-Controlled Live Support.
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl">
              Customer support runs strictly through our real-time Admin Panel chat — ask about
              vehicle availability, custom delivery distance, crypto txHash confirmation, or
              negotiating final purchase terms after your test drive.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm px-6 py-3.5 rounded-lg transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              Open Live Admin Chat
            </button>
            <button
              type="button"
              onClick={() => navigate('/reviews')}
              className="inline-flex items-center justify-center gap-2 border border-white/25 hover:bg-white/10 text-white font-semibold text-sm px-6 py-3 rounded-lg transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              View Buyer Reviews
            </button>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
            Frequently Asked Questions
          </p>
          <h2 className="font-display font-bold text-3xl text-[#0A0F1A] mt-1">
            Doorstep Delivery, Fuel Math &amp; Crypto Answers
          </h2>
        </div>

        <div className="space-y-3">
          {SHOWROOM_FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div
                key={item.q}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-display font-semibold text-sm sm:text-base text-[#0A0F1A]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${
                      open ? 'rotate-180 text-amber-600' : ''
                    }`}
                  />
                </button>
                {open ? (
                  <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                ) : null}
              </div>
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

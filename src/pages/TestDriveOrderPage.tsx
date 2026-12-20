import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  Copy,
  Fuel,
  ImagePlus,
  MapPin,
  ShieldCheck,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import type { CryptoCurrencyCode, TestDriveOrder } from '../types/models';
import {
  calculateDispatchQuote,
  calculateInstallmentPlan,
  convertUsdToCrypto,
  formatCryptoAmount,
  formatUsd,
  INSTALLMENT_MONTH_PRESETS,
  isValidTxHash,
  makeSafeId,
} from '../utils/businessRules';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';

export const TestDriveOrderPage: React.FC = () => {
  const {
    user,
    profile,
    cars,
    showroomSettings,
    selectedCarForOrder,
    setSelectedCarForOrder,
    navigate,
    pushToast,
  } = useApp();

  const availableCars = useMemo(() => cars.filter((c) => c.stockStatus !== 'sold'), [cars]);
  const [carId, setCarId] = useState<string>(
    selectedCarForOrder?.id || availableCars[0]?.id || cars[0]?.id || '',
  );
  const [distanceKm, setDistanceKm] = useState<number>(15);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [preferredTime, setPreferredTime] = useState('11:00 AM');
  const [customerNotes, setCustomerNotes] = useState('');

  const enabledWallets = useMemo(
    () => showroomSettings.wallets.filter((w) => w.enabled),
    [showroomSettings.wallets],
  );
  const [cryptoCode, setCryptoCode] = useState<CryptoCurrencyCode>(
    enabledWallets[0]?.code || 'USDT_TRC20',
  );
  const [txHash, setTxHash] = useState('');
  const [senderWallet, setSenderWallet] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState<string>('');
  const [paymentProofName, setPaymentProofName] = useState<string>('');
  const [purchasePlan, setPurchasePlan] = useState<'full' | 'installment'>('full');
  const [installmentMonths, setInstallmentMonths] = useState<number>(36);
  const [downPaymentPct, setDownPaymentPct] = useState<number>(
    showroomSettings.minDownPaymentPct ?? 20,
  );
  const [submitting, setSubmitting] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);

  const selectedCar = useMemo(
    () => cars.find((c) => c.id === carId) || availableCars[0] || cars[0],
    [cars, availableCars, carId],
  );

  const quote = useMemo(() => {
    if (!selectedCar) return null;
    return calculateDispatchQuote(selectedCar, distanceKm, showroomSettings);
  }, [selectedCar, distanceKm, showroomSettings]);

  const installmentPlan = useMemo(() => {
    if (!selectedCar) return null;
    return calculateInstallmentPlan(
      selectedCar.priceUsd,
      installmentMonths,
      downPaymentPct,
      showroomSettings.installmentAnnualRatePct ?? 0,
    );
  }, [selectedCar, installmentMonths, downPaymentPct, showroomSettings.installmentAnnualRatePct]);

  const activeWallet = useMemo(
    () => enabledWallets.find((w) => w.code === cryptoCode) || enabledWallets[0],
    [enabledWallets, cryptoCode],
  );

  const cryptoAmount = useMemo(() => {
    if (!quote || !activeWallet) return 0;
    return convertUsdToCrypto(quote.totalDispatchUsd, activeWallet);
  }, [quote, activeWallet]);

  const handleCopyWallet = async () => {
    if (!activeWallet) return;
    try {
      await navigator.clipboard.writeText(activeWallet.walletAddress);
      pushToast('Deposit wallet address copied.', 'success');
    } catch {
      pushToast('Select and copy the wallet address manually.', 'info');
    }
  };

  const handleProofUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 900,
        quality: 0.78,
      });
      setPaymentProofUrl(dataUrl);
      setPaymentProofName(file.name);
      pushToast('Deposit screenshot attached.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not attach image.', 'error');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      pushToast('Please sign in first to submit your doorstep test-drive order.', 'info');
      navigate('/login');
      return;
    }
    if (!selectedCar || !quote || !activeWallet) return;
    if (deliveryAddress.trim().length < 5) {
      pushToast('Enter your full delivery street address.', 'error');
      return;
    }

    const trimmedTx = txHash.trim();
    const submittingTxNow = trimmedTx.length > 0;
    if (submittingTxNow && !isValidTxHash(trimmedTx, activeWallet.code)) {
      pushToast('Invalid transaction hash format. Enter the full on-chain txHash.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = makeSafeId('ord');
      const orderDoc: TestDriveOrder = {
        id: orderId,
        customerId: user.uid,
        customerName: profile?.displayName || user.displayName || user.email || 'Customer',
        customerEmail: user.email || '',
        customerPhone: customerPhone.trim().slice(0, 40),
        carId: selectedCar.id,
        carTitle: selectedCar.title,
        carCategory: selectedCar.category,
        carPriceUsd: selectedCar.priceUsd,
        carKmPerLiter: selectedCar.kmPerLiter,
        carFuelType: selectedCar.fuelType,
        carImageUrl: selectedCar.imageUrl || '',
        deliveryAddress: deliveryAddress.trim(),
        deliveryCity: deliveryCity.trim().slice(0, 120),
        preferredDate,
        preferredTime,
        distanceKm: quote.distanceKm,
        roundTripFuel: quote.roundTripFuel,
        fuelCostUsd: quote.fuelCostUsd,
        driverFeeUsd: quote.driverFeeUsd,
        totalDispatchUsd: quote.totalDispatchUsd,
        purchasePlan,
        ...(purchasePlan === 'installment' && installmentPlan
          ? {
              installmentMonths: installmentPlan.months,
              downPaymentPct: installmentPlan.downPaymentPct,
              downPaymentUsd: installmentPlan.downPaymentUsd,
              monthlyInstallmentUsd: installmentPlan.monthlyInstallmentUsd,
              totalInstallmentPayableUsd: installmentPlan.totalPayableUsd,
            }
          : {}),
        cryptoCurrency: activeWallet.code,
        cryptoNetwork: activeWallet.network,
        cryptoAmount,
        walletAddress: activeWallet.walletAddress,
        ...(submittingTxNow ? { txHash: trimmedTx } : {}),
        ...(senderWallet.trim() ? { senderWallet: senderWallet.trim().slice(0, 200) } : {}),
        ...(paymentProofUrl && isSafeImageSrc(paymentProofUrl) ? { paymentProofUrl } : {}),
        cryptoPaymentStatus: submittingTxNow ? 'submitted' : 'awaiting_payment',
        orderStatus: submittingTxNow ? 'Crypto Payment Submitted' : 'Dispatch Requested',
        customerNotes: customerNotes.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'orders', orderId), orderDoc);

      if (submittingTxNow) {
        const paymentId = makeSafeId('cry');
        await setDoc(doc(db, 'cryptoPayments', paymentId), {
          id: paymentId,
          orderId,
          customerId: user.uid,
          customerName: orderDoc.customerName,
          customerEmail: orderDoc.customerEmail,
          carTitle: orderDoc.carTitle,
          currency: activeWallet.code,
          network: activeWallet.network,
          amountUsd: quote.totalDispatchUsd,
          cryptoAmount,
          walletAddress: activeWallet.walletAddress,
          txHash: trimmedTx,
          ...(senderWallet.trim() ? { senderWallet: senderWallet.trim().slice(0, 200) } : {}),
          ...(paymentProofUrl && isSafeImageSrc(paymentProofUrl) ? { paymentProofUrl } : {}),
          purpose: 'petrol_and_driver_dispatch',
          status: 'submitted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setCreatedOrderId(orderId);
      setSelectedCarForOrder(null);
      pushToast(
        submittingTxNow
          ? 'Order & crypto txHash submitted! Awaiting Admin verification.'
          : 'Test-drive order created. Submit your crypto txHash anytime from My Orders.',
        'success',
      );
    } catch {
      pushToast('Could not submit order. Please ensure you are signed in and try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrderId) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h1 className="font-display font-extrabold text-3xl text-[#0A0F1A]">
          Doorstep Test-Drive Order Received
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          Order ID <span className="font-mono-num font-bold text-[#0A0F1A]">{createdOrderId}</span>.
          Once our Admin verifies your crypto petrol + driver dispatch transfer, your assigned driver
          will bring the vehicle to your address so you can inspect, test drive, and confirm purchase.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 rounded-lg bg-[#0A0F1A] text-white font-semibold text-sm hover:bg-amber-500 hover:text-[#0A0F1A] transition-colors cursor-pointer"
          >
            Track Order &amp; Confirm After Drive
          </button>
          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="px-6 py-3 rounded-lg border border-slate-300 text-sm font-semibold text-[#0A0F1A] hover:bg-white cursor-pointer"
          >
            Message Admin in Live Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] min-h-[85vh]">
      <section className="bg-[#0A0F1A] text-white py-12 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Online Car Order &bull; Crypto-Only Dispatch
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl mt-1 tracking-tight">
            Order Car for Doorstep Test Drive
          </h1>
          <p className="text-slate-300 mt-2 max-w-2xl text-sm sm:text-base">
            Pay only distance-based petrol and driver fee in crypto (or driver per-km rate only for
            Electric EVs). Inspect and drive the car at your location, then confirm or decline your
            purchase.
          </p>
        </div>
      </section>

      <form
        onSubmit={handleSubmitOrder}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left: Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Vehicle & Distance */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-display font-bold text-lg text-[#0A0F1A]">
              1. Select Vehicle &amp; Delivery Distance
            </h2>

            <div>
              <label htmlFor="order-car" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Showroom Vehicle
              </label>
              <select
                id="order-car"
                value={carId}
                onChange={(e) => setCarId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-amber-500"
              >
                {availableCars.map((car) => (
                  <option key={car.id} value={car.id}>
                    {car.title} — {formatUsd(car.priceUsd)} (
                    {car.fuelType === 'Electric'
                      ? `EV • Driver $${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km only`
                      : `${car.kmPerLiter} km/L`}
                    )
                  </option>
                ))}
              </select>
            </div>

            {selectedCar?.fuelType === 'Electric' ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-900">
                <Zap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Electric Vehicle Advance Policy</p>
                  <p className="text-emerald-800 mt-0.5">
                    For Electric cars you pay ONLY the driver&apos;s per-KM rate (
                    <span className="font-mono-num font-semibold">
                      ${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km
                    </span>
                    ) in advance — zero fuel/charging charge and zero fixed base fee.
                  </p>
                </div>
              </div>
            ) : null}

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="order-distance" className="text-xs font-semibold text-slate-600">
                  Distance from Showroom (One-Way &bull; Unlimited km)
                </label>
                <span className="font-mono-num text-sm font-bold text-amber-700">
                  {selectedCar?.fuelType === 'Electric'
                    ? `${distanceKm.toLocaleString()} km × $${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km`
                    : `${distanceKm.toLocaleString()} km (${showroomSettings.roundTripFuel ? `${(distanceKm * 2).toLocaleString()} km fuel round-trip` : 'one-way fuel'})`}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 mb-3">
                {showroomSettings.distancePresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDistanceKm(preset.distanceKm)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      distanceKm === preset.distanceKm
                        ? 'bg-[#0A0F1A] text-amber-400 border-[#0A0F1A]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    {preset.label} ({preset.distanceKm} km)
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={Math.max(500, distanceKm)}
                  step={1}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="flex-1 accent-amber-500"
                />
                <input
                  id="order-distance"
                  type="number"
                  min={1}
                  step="any"
                  value={distanceKm}
                  aria-label="Delivery distance in kilometers (unlimited)"
                  onChange={(e) => setDistanceKm(Math.max(1, Number(e.target.value) || 1))}
                  className="w-28 px-3 py-2 rounded-lg border border-slate-300 font-mono-num text-sm text-right"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Type any distance in the box above (no maximum KM limit) — price calculates automatically.
              </p>
            </div>
          </div>

          {/* Step 2: Location & Schedule */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-[#0A0F1A] flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-600" />
              2. Delivery Location &amp; Time Slot
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Full Street Address *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House / street / apartment / landmark"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">City / Area</label>
                <input
                  type="text"
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Your city or neighborhood"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Phone Number (For Driver Arrival)
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+1 ..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Preferred Date
                </label>
                <input
                  type="date"
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono-num focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Preferred Time
                </label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-amber-500"
                >
                  <option>09:30 AM</option>
                  <option>11:00 AM</option>
                  <option>01:30 PM</option>
                  <option>03:30 PM</option>
                  <option>05:30 PM</option>
                  <option>07:00 PM</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Inspection Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Parking gate details, mechanic inspection preference, etc."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Crypto-Only Payment */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-[#0A0F1A] flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-600" />
                3. Crypto-Only Dispatch Payment
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {enabledWallets.map((w) => {
                const active = w.code === activeWallet?.code;
                return (
                  <button
                    key={w.code}
                    type="button"
                    onClick={() => setCryptoCode(w.code)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0A0F1A] border-[#0A0F1A] text-white'
                        : 'bg-slate-50 border-slate-200 text-[#0A0F1A] hover:border-amber-400'
                    }`}
                  >
                    <p className="font-mono-num font-bold text-sm">{w.symbol}</p>
                    <p className={`text-[11px] ${active ? 'text-amber-300' : 'text-slate-500'}`}>
                      {w.network}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeWallet && quote ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs uppercase tracking-wider font-semibold text-slate-600">
                    Exact Amount to Send
                  </span>
                  <span className="font-mono-num font-bold text-xl text-[#0A0F1A]">
                    {formatCryptoAmount(cryptoAmount, activeWallet.code)} {activeWallet.symbol}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  {activeWallet.qrImageUrl && isSafeImageSrc(activeWallet.qrImageUrl) ? (
                    <div className="shrink-0 p-2 rounded-xl bg-white border border-slate-200">
                      <img
                        src={activeWallet.qrImageUrl}
                        alt={`${activeWallet.symbol} deposit QR code`}
                        className="w-28 h-28 object-contain"
                      />
                      <p className="text-[10px] text-center text-slate-500 mt-1 font-mono-num">
                        Scan {activeWallet.symbol}
                      </p>
                    </div>
                  ) : null}
                  <div className="flex-1 min-w-0 w-full">
                    <p className="text-xs text-slate-500 mb-1">
                      {activeWallet.label} Deposit Address ({activeWallet.network})
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 font-mono-num text-xs break-all text-[#0A0F1A]">
                        {activeWallet.walletAddress}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyWallet}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0F1A] text-white text-xs font-semibold hover:bg-amber-500 hover:text-[#0A0F1A] transition-colors shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">{activeWallet.confirmationsNote}</p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Transaction Hash (txHash) — Submit Now or Later
                </label>
                <input
                  type="text"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder="Paste blockchain txHash after transfer"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono-num text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Your Sender Wallet (Optional)
                </label>
                <input
                  type="text"
                  value={senderWallet}
                  onChange={(e) => setSenderWallet(e.target.value)}
                  placeholder="Helps Admin verify faster"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono-num text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0A0F1A]">
                    Upload Deposit Proof Screenshot (Optional)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    PNG, JPG, or WebP receipt screenshot — helps Admin verify your deposit faster.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:border-amber-500 text-xs font-semibold text-[#0A0F1A] cursor-pointer shrink-0">
                  <ImagePlus className="w-4 h-4 text-amber-600" />
                  <span>{paymentProofUrl ? 'Change Screenshot' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      void handleProofUpload(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {paymentProofUrl && isSafeImageSrc(paymentProofUrl) ? (
                <div className="flex items-center gap-3 pt-1">
                  <img
                    src={paymentProofUrl}
                    alt="Uploaded deposit proof"
                    className="w-16 h-16 rounded-lg object-cover border border-slate-300 bg-white"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-emerald-700 truncate">
                      {paymentProofName || 'Payment screenshot attached'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentProofUrl('');
                        setPaymentProofName('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:underline mt-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Remove image
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Step 4: Preferred Purchase Plan After Test Drive (Full vs 12–48 Month Installment) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg text-[#0A0F1A] flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-amber-600" />
                4. Purchase Plan After Test Drive (Optional)
              </h2>
              <span className="text-xs font-semibold text-slate-500">Not charged today</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPurchasePlan('full')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  purchasePlan === 'full'
                    ? 'bg-[#0A0F1A] border-[#0A0F1A] text-white'
                    : 'bg-slate-50 border-slate-200 text-[#0A0F1A] hover:border-amber-400'
                }`}
              >
                <p className="font-display font-bold text-sm">Full Payment After Drive</p>
                <p className={`text-xs mt-1 ${purchasePlan === 'full' ? 'text-slate-300' : 'text-slate-500'}`}>
                  Settle full price once you approve the vehicle
                </p>
              </button>
              <button
                type="button"
                onClick={() => setPurchasePlan('installment')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  purchasePlan === 'installment'
                    ? 'bg-[#0A0F1A] border-[#0A0F1A] text-white'
                    : 'bg-slate-50 border-slate-200 text-[#0A0F1A] hover:border-amber-400'
                }`}
              >
                <p className="font-display font-bold text-sm">Installment Plan (12–48 Months)</p>
                <p className={`text-xs mt-1 ${purchasePlan === 'installment' ? 'text-amber-300' : 'text-slate-500'}`}>
                  Choose 12 to 48 monthly payments after test drive
                </p>
              </button>
            </div>

            {purchasePlan === 'installment' && installmentPlan ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-4">
                <div className="flex flex-wrap gap-2">
                  {INSTALLMENT_MONTH_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setInstallmentMonths(m)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono-num font-bold border transition-colors cursor-pointer ${
                        installmentMonths === m
                          ? 'bg-[#0A0F1A] text-amber-400 border-[#0A0F1A]'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-amber-500'
                      }`}
                    >
                      {m} Months
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="flex justify-between font-semibold text-slate-700 mb-1">
                      <label htmlFor="order-inst-months">Custom Duration (12–48 mo)</label>
                      <span className="font-mono-num text-amber-700">{installmentMonths} mo</span>
                    </div>
                    <input
                      id="order-inst-months"
                      type="range"
                      min={12}
                      max={48}
                      step={1}
                      value={installmentMonths}
                      onChange={(e) => setInstallmentMonths(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between font-semibold text-slate-700 mb-1">
                      <label htmlFor="order-inst-down">Down Payment (%)</label>
                      <span className="font-mono-num text-amber-700">
                        {downPaymentPct}% ({formatUsd(installmentPlan.downPaymentUsd)})
                      </span>
                    </div>
                    <input
                      id="order-inst-down"
                      type="range"
                      min={Math.min(50, showroomSettings.minDownPaymentPct ?? 20)}
                      max={70}
                      step={5}
                      value={downPaymentPct}
                      onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200 text-sm">
                  <div>
                    <p className="text-[11px] text-slate-500">Down Payment</p>
                    <p className="font-mono-num font-bold text-[#0A0F1A]">
                      {formatUsd(installmentPlan.downPaymentUsd)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-amber-700 font-semibold">
                      Monthly ({installmentPlan.months} mo)
                    </p>
                    <p className="font-mono-num font-extrabold text-base text-[#0A0F1A]">
                      {formatUsd(installmentPlan.monthlyInstallmentUsd)}/mo
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Total ({installmentPlan.annualRatePct}% APR)</p>
                    <p className="font-mono-num font-bold text-[#0A0F1A]">
                      {formatUsd(installmentPlan.totalPayableUsd)}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right: Sticky Breakdown Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="bg-[#0A0F1A] text-white rounded-2xl p-6 space-y-5 shadow-xl">
            <div className="border-b border-white/10 pb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">
                Doorstep Fee Breakdown
              </p>
              <h3 className="font-display font-bold text-xl mt-1">
                {selectedCar?.title || 'Select a car'}
              </h3>
              {selectedCar ? (
                <p className="font-mono-num text-xs text-slate-400 mt-1">
                  Vehicle price {formatUsd(selectedCar.priceUsd)} — NOT charged upfront
                </p>
              ) : null}
            </div>

            {quote ? (
              <div className="space-y-3 text-sm">
                {quote.evDriverOnly ? (
                  <>
                    <div className="flex items-start justify-between gap-2 text-slate-300">
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-medium text-white">
                          <Zap className="w-4 h-4 text-emerald-400" />
                          Fuel / Charging Fee
                        </p>
                        <p className="text-xs text-emerald-300/90 mt-0.5">Waived for Electric EV</p>
                      </div>
                      <span className="font-mono-num font-semibold text-emerald-300">$0</span>
                    </div>
                    <div className="flex items-start justify-between gap-2 text-slate-300">
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-medium text-white">
                          <UserCheck className="w-4 h-4 text-emerald-400" />
                          Driver Per-KM Advance
                        </p>
                        <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                          {quote.distanceKm} km &times; ${showroomSettings.driverRatePerKmUsd.toFixed(2)}/km (no base fee)
                        </p>
                      </div>
                      <span className="font-mono-num font-semibold text-white">
                        {formatUsd(quote.driverFeeUsd)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2 text-slate-300">
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-medium text-white">
                          <Fuel className="w-4 h-4 text-amber-400" />
                          Petrol Cost
                        </p>
                        <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                          {quote.billedFuelDistanceKm} km &divide; {selectedCar?.kmPerLiter} km/L ={' '}
                          {quote.estimatedFuelUnits} {quote.fuelUnitLabel} &times; $
                          {quote.fuelRatePerUnitUsd.toFixed(2)}
                        </p>
                      </div>
                      <span className="font-mono-num font-semibold text-white">
                        {formatUsd(quote.fuelCostUsd)}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2 text-slate-300">
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-medium text-white">
                          <UserCheck className="w-4 h-4 text-amber-400" />
                          Driver Fee
                        </p>
                        <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                          {formatUsd(quote.baseDriverFeeUsd)} base + ({quote.distanceKm} km &times; $
                          {showroomSettings.driverRatePerKmUsd.toFixed(2)})
                        </p>
                      </div>
                      <span className="font-mono-num font-semibold text-white">
                        {formatUsd(quote.driverFeeUsd)}
                      </span>
                    </div>
                  </>
                )}

                <div className="pt-4 border-t border-white/15 flex items-baseline justify-between">
                  <div>
                    <p
                      className={`text-xs uppercase tracking-wider font-semibold ${
                        quote.evDriverOnly ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      Total Due Now (Crypto)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {quote.evDriverOnly ? 'EV driver per-km advance only' : 'Petrol + Driver only'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-num font-extrabold text-3xl text-white">
                      {formatUsd(quote.totalDispatchUsd)}
                    </p>
                    {activeWallet ? (
                      <p
                        className={`font-mono-num text-xs mt-0.5 ${
                          quote.evDriverOnly ? 'text-emerald-300' : 'text-amber-400'
                        }`}
                      >
                        {formatCryptoAmount(cryptoAmount, activeWallet.code)} {activeWallet.symbol} (
                        {activeWallet.network})
                      </p>
                    ) : null}
                  </div>
                </div>

                {purchasePlan === 'installment' && installmentPlan ? (
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 text-xs space-y-1">
                    <p className="uppercase tracking-wider text-amber-300 font-semibold">
                      After Test Drive — {installmentPlan.months}-Month Installment Plan
                    </p>
                    <div className="flex justify-between text-slate-300 font-mono-num">
                      <span>Down Payment ({installmentPlan.downPaymentPct}%)</span>
                      <span>{formatUsd(installmentPlan.downPaymentUsd)}</span>
                    </div>
                    <div className="flex justify-between text-white font-mono-num font-semibold">
                      <span>Monthly Payment</span>
                      <span>{formatUsd(installmentPlan.monthlyInstallmentUsd)}/mo</span>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Submitting Order...'
                : txHash.trim()
                  ? 'Submit Order & Crypto txHash'
                  : 'Create Test-Drive Dispatch Request'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-2 text-xs text-slate-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Admin manually verifies every crypto transaction on-chain before dispatching the
                vehicle. Full purchase is confirmed ONLY after your test drive.
              </span>
            </div>
          </div>

          {!user ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
              You are browsing as a guest. Clicking submit will prompt you to sign in so you can
              track dispatch status, chat with Admin, and confirm your order after the test drive.
            </div>
          ) : null}
        </aside>
      </form>
    </div>
  );
};

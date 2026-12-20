import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CarFront,
  Check,
  Fuel,
  Gauge,
  MessageSquare,
  Palette,
  Settings2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { CarVehicle } from '../types/models';
import { useApp } from '../contexts/AppContext';
import {
  calculateDispatchQuote,
  calculateInstallmentPlan,
  formatUsd,
  INSTALLMENT_MONTH_PRESETS,
  isSafeUrl,
} from '../utils/businessRules';
import { StockStatusText } from './StatusText';

interface CarDetailModalProps {
  car: CarVehicle | null;
  onClose: () => void;
  onOrderTestDrive: (car: CarVehicle) => void;
}

export const CarDetailModal: React.FC<CarDetailModalProps> = ({
  car,
  onClose,
  onOrderTestDrive,
}) => {
  const { showroomSettings, navigate } = useApp();
  const minDown = showroomSettings.minDownPaymentPct ?? 20;
  const [months, setMonths] = useState<number>(36);
  const [downPct, setDownPct] = useState<number>(minDown);

  const sampleQuote = useMemo(() => {
    if (!car) return null;
    return calculateDispatchQuote(car, 15, showroomSettings);
  }, [car, showroomSettings]);

  const installment = useMemo(() => {
    if (!car) return null;
    return calculateInstallmentPlan(
      car.priceUsd,
      months,
      downPct,
      showroomSettings.installmentAnnualRatePct ?? 0,
    );
  }, [car, months, downPct, showroomSettings.installmentAnnualRatePct]);

  if (!car) return null;
  const hasPhoto = isSafeUrl(car.imageUrl);
  const isEv = car.fuelType === 'Electric';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0F1A]/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={car.title}
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl border border-slate-200 my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#0A0F1A] text-white shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-amber-400">
              {car.category} &bull; {car.year}
            </p>
            <h2 className="font-display font-bold text-lg sm:text-xl leading-tight">{car.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close vehicle details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="rounded-xl overflow-hidden bg-[#0A0F1A] aspect-[4/3]">
              {hasPhoto ? (
                <img src={car.imageUrl} alt={car.title} className="w-full h-full object-cover" />
              ) : (
                <div
                  className={`w-full h-full bg-gradient-to-br ${
                    car.accentTone || 'from-[#1E293B] to-[#0A0F1A]'
                  } showroom-grid-bg p-6 flex flex-col items-center justify-center text-center`}
                >
                  <CarFront className="w-20 h-20 text-white/30 mb-3" strokeWidth={1.25} />
                  <p className="font-display font-bold text-white text-2xl">{car.model}</p>
                  <p className="font-mono-num text-xs text-amber-300 mt-1">
                    {car.engine} &bull; {car.horsepower} HP
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <StockStatusText status={car.stockStatus} />
                <span className="font-mono-num text-xs text-slate-500">{car.vinPlaceholder}</span>
              </div>

              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Vehicle Price (Paid After Test Drive)</p>
                <p className="font-mono-num font-bold text-3xl text-[#0A0F1A]">
                  {formatUsd(car.priceUsd)}
                </p>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{car.description}</p>

              {sampleQuote ? (
                <div
                  className={`rounded-xl border p-4 space-y-2 ${
                    sampleQuote.evDriverOnly
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <p
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      sampleQuote.evDriverOnly ? 'text-emerald-900' : 'text-amber-900'
                    }`}
                  >
                    {sampleQuote.evDriverOnly
                      ? 'EV Test Drive Advance (15 km — Driver Per-KM Only)'
                      : 'Doorstep Test Drive Preview (15 km example)'}
                  </p>
                  {sampleQuote.evDriverOnly ? (
                    <>
                      <div className="flex justify-between text-sm text-slate-700">
                        <span>Fuel / Charging &amp; base fee</span>
                        <span className="font-mono-num font-semibold text-emerald-700">$0 (Waived)</span>
                      </div>
                      <div className="flex justify-between text-sm text-slate-700">
                        <span>
                          Driver ({sampleQuote.distanceKm} km &times; $
                          {showroomSettings.driverRatePerKmUsd.toFixed(2)}/km)
                        </span>
                        <span className="font-mono-num font-semibold">
                          {formatUsd(sampleQuote.driverFeeUsd)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-sm text-slate-700">
                        <span>
                          Round-trip petrol ({sampleQuote.estimatedFuelUnits}{' '}
                          {sampleQuote.fuelUnitLabel})
                        </span>
                        <span className="font-mono-num font-semibold">
                          {formatUsd(sampleQuote.fuelCostUsd)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm text-slate-700">
                        <span>Driver supervision fee</span>
                        <span className="font-mono-num font-semibold">
                          {formatUsd(sampleQuote.driverFeeUsd)}
                        </span>
                      </div>
                    </>
                  )}
                  <div
                    className={`pt-2 border-t flex justify-between text-sm font-bold text-[#0A0F1A] ${
                      sampleQuote.evDriverOnly ? 'border-emerald-200/80' : 'border-amber-200/80'
                    }`}
                  >
                    <span>Due Upfront (Crypto Only)</span>
                    <span
                      className={`font-mono-num ${
                        sampleQuote.evDriverOnly ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      {formatUsd(sampleQuote.totalDispatchUsd)}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-b border-slate-200 py-5 text-sm">
            <div className="flex items-start gap-2.5">
              <Gauge className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Powertrain</p>
                <p className="font-semibold text-[#0A0F1A]">{car.horsepower} HP &bull; {car.drivetrain}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              {isEv ? (
                <Zap className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              ) : (
                <Fuel className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              )}
              <div>
                <p className="text-xs text-slate-500">{isEv ? 'Energy Economy' : 'Fuel Economy'}</p>
                <p className="font-mono-num font-semibold text-[#0A0F1A]">
                  {car.kmPerLiter} {isEv ? 'km/kWh eq.' : 'km/L'} ({car.fuelType})
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Settings2 className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Transmission</p>
                <p className="font-semibold text-[#0A0F1A]">{car.transmission}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Palette className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Finish</p>
                <p className="font-semibold text-[#0A0F1A]">{car.exteriorColor}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Seating / Mileage</p>
                <p className="font-mono-num font-semibold text-[#0A0F1A]">
                  {car.seats} seats &bull; {car.mileageKm.toLocaleString('en-US')} km
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Engine</p>
              <p className="font-semibold text-[#0A0F1A]">{car.engine}</p>
            </div>
          </div>

          {installment ? (
            <div className="rounded-xl bg-[#0A0F1A] text-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display font-bold text-sm uppercase tracking-wider text-amber-300">
                    Installment Calculator (12 – 48 Months)
                  </h3>
                </div>
                <span className="font-mono-num text-xs text-slate-400">
                  {installment.annualRatePct}% annual rate &bull; Paid after test drive
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {INSTALLMENT_MONTH_PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonths(m)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono-num font-bold transition-colors cursor-pointer ${
                      months === m
                        ? 'bg-amber-500 text-[#0A0F1A]'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {m} mo
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Duration (12–48 mo)</span>
                    <span className="font-mono-num text-amber-300">{months} months</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={48}
                    step={1}
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Down Payment</span>
                    <span className="font-mono-num text-amber-300">
                      {downPct}% ({formatUsd(installment.downPaymentUsd)})
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.min(50, minDown)}
                    max={70}
                    step={5}
                    value={downPct}
                    onChange={(e) => setDownPct(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/15 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-400">Down Payment</p>
                  <p className="font-mono-num font-bold text-white">
                    {formatUsd(installment.downPaymentUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-amber-300">Monthly ({installment.months} mo)</p>
                  <p className="font-mono-num font-extrabold text-lg text-amber-400">
                    {formatUsd(installment.monthlyInstallmentUsd)}/mo
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400">Total Payable</p>
                  <p className="font-mono-num font-bold text-white">
                    {formatUsd(installment.totalPayableUsd)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-700 mb-3">
              Key Equipment &amp; Highlights
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {car.features.map((feat) => (
                <li key={feat} className="flex items-center gap-2 text-sm text-slate-700">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/chat');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#0A0F1A] cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-amber-600" />
            Ask Admin in Live Chat
          </button>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-white cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOrderTestDrive(car);
              }}
              disabled={car.stockStatus === 'sold'}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              Order for Doorstep Test Drive
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

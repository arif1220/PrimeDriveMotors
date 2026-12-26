import React from 'react';
import { ArrowUpRight, CarFront, Fuel, Gauge, Zap } from 'lucide-react';
import type { CarVehicle } from '../types/models';
import { useApp } from '../contexts/AppContext';
import { calculateInstallmentPlan, formatUsd, isSafeUrl } from '../utils/businessRules';
import { StockStatusText } from './StatusText';

interface CarCardProps {
  car: CarVehicle;
  onViewDetails: (car: CarVehicle) => void;
  onOrderTestDrive: (car: CarVehicle) => void;
  estimatedDispatchUsd?: number;
}

export const CarCard: React.FC<CarCardProps> = ({
  car,
  onViewDetails,
  onOrderTestDrive,
  estimatedDispatchUsd,
}) => {
  const { showroomSettings } = useApp();
  const hasPhoto = isSafeUrl(car.imageUrl);
  const isEv = car.fuelType === 'Electric';
  const est48 = calculateInstallmentPlan(
    car.priceUsd,
    48,
    showroomSettings.minDownPaymentPct ?? 20,
    showroomSettings.installmentAnnualRatePct ?? 0,
  );

  return (
    <article className="group h-full bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl hover:border-amber-400/60 hover:-translate-y-1.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col">
      {/* Visual Media Container */}
      <button
        type="button"
        onClick={() => onViewDetails(car)}
        className="relative w-full aspect-[4/3] overflow-hidden bg-[#0A0F1A] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      >
        {hasPhoto ? (
          <img
            src={car.imageUrl}
            alt={car.title}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${
              car.accentTone || 'from-[#1E293B] to-[#0A0F1A]'
            } showroom-grid-bg p-6 flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-amber-300/90">
              <span>{car.category}</span>
              <span className="font-mono-num">{car.year}</span>
            </div>
            <div className="flex flex-col items-center justify-center my-auto text-center">
              <CarFront className="w-16 h-16 text-white/25 mb-3" strokeWidth={1.25} />
              <p className="font-display font-bold text-white text-xl tracking-tight">
                {car.make} {car.model}
              </p>
              <p className="font-mono-num text-xs text-slate-300 mt-1">
                {car.horsepower} HP &bull; {car.drivetrain} &bull; {car.transmission}
              </p>
            </div>
            <div className="text-[11px] font-mono-num text-slate-400">
              {car.exteriorColor} &bull; {car.kmPerLiter} {isEv ? 'km/kWh eq.' : 'km/L'}
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F1A]/60 via-transparent to-transparent pointer-events-none" />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-xs font-medium">
          <span className="uppercase tracking-[0.14em] text-amber-300">{car.category}</span>
          <span className="font-mono-num">{car.year}</span>
        </div>
      </button>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <StockStatusText status={car.stockStatus} />
          <span className="font-mono-num text-xs text-slate-500">
            {car.mileageKm.toLocaleString('en-US')} km
          </span>
        </div>

        <h3 className="font-display font-bold text-lg text-[#0A0F1A] leading-snug line-clamp-1">
          {car.title}
        </h3>
        <p className="text-sm text-slate-600 mt-1 line-clamp-2 flex-1">{car.tagline}</p>

        {/* Key Specs Row (no floating pills) */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            {isEv ? (
              <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            ) : (
              <Fuel className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            )}
            <span className="font-mono-num truncate">
              {car.kmPerLiter} {isEv ? 'km/u' : 'km/L'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="font-mono-num truncate">{car.horsepower} HP</span>
          </div>
          <div className="text-right font-medium text-slate-700 truncate">{car.drivetrain}</div>
        </div>

        {/* Price + Doorstep Fee */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-end justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Showroom Price</p>
            <p className="font-mono-num font-bold text-xl text-[#0A0F1A]">
              {formatUsd(car.priceUsd)}
            </p>
            <p className="font-mono-num text-[11px] text-slate-500 mt-0.5">
              or {formatUsd(est48.monthlyInstallmentUsd)}/mo &bull; 48 mo
            </p>
          </div>
          {estimatedDispatchUsd !== undefined ? (
            <div className="text-right">
              <p className="text-[11px] text-slate-500">15km Dispatch Est.</p>
              <p className="font-mono-num font-semibold text-sm text-amber-700">
                {formatUsd(estimatedDispatchUsd)} crypto
              </p>
            </div>
          ) : null}
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onViewDetails(car)}
            className="py-2.5 px-3 rounded-lg border border-slate-300 text-sm font-semibold text-[#0A0F1A] hover:border-[#0A0F1A] transition-colors cursor-pointer"
          >
            Specs
          </button>
          <button
            type="button"
            onClick={() => onOrderTestDrive(car)}
            disabled={car.stockStatus === 'sold'}
            className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-lg bg-[#0A0F1A] hover:bg-amber-500 hover:text-[#0A0F1A] text-white text-sm font-semibold transition-colors disabled:opacity-45 cursor-pointer"
          >
            Test Drive
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};

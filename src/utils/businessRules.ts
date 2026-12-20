import type {
  CarVehicle,
  CryptoCurrencyCode,
  CryptoWalletConfig,
  DispatchQuoteBreakdown,
  InstallmentPlanBreakdown,
  OrderStatus,
  ShowroomSettings,
  UserRole,
} from '../types/models.ts';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundCryptoAmount(amount: number, code: CryptoCurrencyCode): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (code === 'USDT_TRC20' || code === 'USDT_ERC20') {
    return Math.round(amount * 100) / 100;
  }
  if (code === 'BTC') return Math.round(amount * 100000000) / 100000000;
  if (code === 'ETH') return Math.round(amount * 1000000) / 1000000;
  return Math.round(amount * 10000) / 10000;
}

export function formatCryptoAmount(amount: number, code: CryptoCurrencyCode): string {
  if (!Number.isFinite(amount) || amount <= 0) return '0';
  if (code === 'USDT_TRC20' || code === 'USDT_ERC20') return amount.toFixed(2);
  if (code === 'BTC') return amount.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  if (code === 'ETH') return amount.toFixed(5).replace(/0+$/, '').replace(/\.$/, '');
  return amount.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
}

/**
 * Computes petrol (or EV charging equivalent) cost for delivering the vehicle
 * from the showroom to the customer's location (round-trip by default so fuel covers return).
 */
export function calculateFuelCostUsd(
  distanceKm: number,
  kmPerLiter: number,
  fuelRatePerUnitUsd: number,
  roundTripFuel: boolean,
): { billedDistanceKm: number; fuelUnits: number; fuelCostUsd: number } {
  const safeDistance = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  const safeEconomy = Math.max(1, Number.isFinite(kmPerLiter) ? kmPerLiter : 10);
  const safeRate = Math.max(0, Number.isFinite(fuelRatePerUnitUsd) ? fuelRatePerUnitUsd : 0);
  const billedDistanceKm = round2(roundTripFuel ? safeDistance * 2 : safeDistance);
  const fuelUnits = round2(billedDistanceKm / safeEconomy);
  const fuelCostUsd = round2(fuelUnits * safeRate);
  return { billedDistanceKm, fuelUnits, fuelCostUsd };
}

/**
 * Computes driver dispatch fee: base supervision fee + per-km variable rate.
 */
export function calculateDriverFeeUsd(
  distanceKm: number,
  baseDriverFeeUsd: number,
  driverRatePerKmUsd: number,
): { baseDriverFeeUsd: number; variableDriverFeeUsd: number; driverFeeUsd: number } {
  const safeDistance = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  const safeBase = Math.max(0, Number.isFinite(baseDriverFeeUsd) ? baseDriverFeeUsd : 0);
  const safeRate = Math.max(0, Number.isFinite(driverRatePerKmUsd) ? driverRatePerKmUsd : 0);
  const variableDriverFeeUsd = round2(safeDistance * safeRate);
  const driverFeeUsd = round2(safeBase + variableDriverFeeUsd);
  return {
    baseDriverFeeUsd: round2(safeBase),
    variableDriverFeeUsd,
    driverFeeUsd,
  };
}

/**
 * Electric EV advance dispatch quote: charges ONLY the driver's per-km rate
 * (no petrol/charging fee and no fixed base driver fee).
 */
export function calculateEvDriverOnlyQuote(
  distanceKm: number,
  driverRatePerKmUsd: number,
  _maxDeliveryDistanceKm?: number,
): DispatchQuoteBreakdown {
  const safeDistance = Math.max(1, Number.isFinite(distanceKm) ? distanceKm : 1);
  const safeRate = Math.max(0, Number.isFinite(driverRatePerKmUsd) ? driverRatePerKmUsd : 0);
  const variableDriverFeeUsd = round2(safeDistance * safeRate);

  return {
    distanceKm: round2(safeDistance),
    billedFuelDistanceKm: 0,
    roundTripFuel: false,
    estimatedFuelUnits: 0,
    fuelUnitLabel: 'kWh eq.',
    fuelRatePerUnitUsd: 0,
    fuelCostUsd: 0,
    baseDriverFeeUsd: 0,
    variableDriverFeeUsd,
    driverFeeUsd: variableDriverFeeUsd,
    totalDispatchUsd: variableDriverFeeUsd,
    evDriverOnly: true,
  };
}

/**
 * Full doorstep test-drive quote breakdown paid upfront in crypto.
 * - Petrol/Hybrid/Diesel: round-trip fuel + base driver fee + per-km driver rate.
 * - Electric EV: ONLY the driver's per-km rate in advance ($0 fuel, $0 base fee).
 * Supports unlimited delivery distances (>= 1 km).
 * Note: Full vehicle price is NOT charged upfront; customer confirms purchase only after test drive.
 */
export function calculateDispatchQuote(
  car: Pick<CarVehicle, 'kmPerLiter' | 'fuelType'>,
  distanceKm: number,
  settings: Pick<
    ShowroomSettings,
    | 'petrolPricePerLiterUsd'
    | 'electricRatePerUnitUsd'
    | 'baseDriverFeeUsd'
    | 'driverRatePerKmUsd'
    | 'roundTripFuel'
    | 'maxDeliveryDistanceKm'
  >,
): DispatchQuoteBreakdown {
  if (car.fuelType === 'Electric') {
    return calculateEvDriverOnlyQuote(distanceKm, settings.driverRatePerKmUsd);
  }

  const clampedDistance = Math.max(1, Number.isFinite(distanceKm) ? distanceKm : 1);
  const fuelRatePerUnitUsd = settings.petrolPricePerLiterUsd;
  const fuelCalc = calculateFuelCostUsd(
    clampedDistance,
    car.kmPerLiter,
    fuelRatePerUnitUsd,
    settings.roundTripFuel,
  );
  const driverCalc = calculateDriverFeeUsd(
    clampedDistance,
    settings.baseDriverFeeUsd,
    settings.driverRatePerKmUsd,
  );
  const totalDispatchUsd = round2(fuelCalc.fuelCostUsd + driverCalc.driverFeeUsd);

  return {
    distanceKm: round2(clampedDistance),
    billedFuelDistanceKm: fuelCalc.billedDistanceKm,
    roundTripFuel: settings.roundTripFuel,
    estimatedFuelUnits: fuelCalc.fuelUnits,
    fuelUnitLabel: 'L petrol',
    fuelRatePerUnitUsd: round2(fuelRatePerUnitUsd),
    fuelCostUsd: fuelCalc.fuelCostUsd,
    baseDriverFeeUsd: driverCalc.baseDriverFeeUsd,
    variableDriverFeeUsd: driverCalc.variableDriverFeeUsd,
    driverFeeUsd: driverCalc.driverFeeUsd,
    totalDispatchUsd,
    evDriverOnly: false,
  };
}

export function convertUsdToCrypto(
  amountUsd: number,
  wallet: Pick<CryptoWalletConfig, 'code' | 'usdPerUnit'>,
): number {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) return 0;
  if (!Number.isFinite(wallet.usdPerUnit) || wallet.usdPerUnit <= 0) return 0;
  return roundCryptoAmount(amountUsd / wallet.usdPerUnit, wallet.code);
}

export const INSTALLMENT_MONTH_PRESETS = [12, 18, 24, 36, 48] as const;

/**
 * Calculates a 12–48 month installment plan after doorstep test-drive confirmation.
 * Clamps months strictly to [12, 48] and down payment to [0, 90]%.
 */
export function calculateInstallmentPlan(
  carPriceUsd: number,
  months: number,
  downPaymentPct: number,
  annualRatePct = 0,
): InstallmentPlanBreakdown {
  const safePrice = Math.max(0, Number.isFinite(carPriceUsd) ? carPriceUsd : 0);
  const clampedMonths = Math.round(
    Math.min(48, Math.max(12, Number.isFinite(months) ? months : 24)),
  );
  const clampedDownPct = Math.min(
    90,
    Math.max(0, Number.isFinite(downPaymentPct) ? downPaymentPct : 20),
  );
  const clampedRate = Math.min(
    60,
    Math.max(0, Number.isFinite(annualRatePct) ? annualRatePct : 0),
  );

  const downPaymentUsd = round2(safePrice * (clampedDownPct / 100));
  const financedPrincipalUsd = round2(Math.max(0, safePrice - downPaymentUsd));
  const years = clampedMonths / 12;
  const totalMarkupUsd = round2(financedPrincipalUsd * (clampedRate / 100) * years);
  const totalFinancedPayableUsd = round2(financedPrincipalUsd + totalMarkupUsd);
  const monthlyInstallmentUsd = round2(totalFinancedPayableUsd / clampedMonths);
  const totalPayableUsd = round2(downPaymentUsd + totalFinancedPayableUsd);

  return {
    months: clampedMonths,
    downPaymentPct: round2(clampedDownPct),
    downPaymentUsd,
    financedPrincipalUsd,
    annualRatePct: round2(clampedRate),
    totalMarkupUsd,
    totalFinancedPayableUsd,
    monthlyInstallmentUsd,
    totalPayableUsd,
  };
}

export function isValidTxHash(txHash: string, code?: CryptoCurrencyCode): boolean {
  const trimmed = txHash.trim();
  if (trimmed.length < 8 || trimmed.length > 200) return false;
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return false;
  if (code === 'USDT_ERC20' || code === 'ETH' || code === 'BNB') {
    // Allow 0x hex hashes (standard EVM) or shorter testnet refs >= 12 chars
    return /^0x[a-fA-F0-9]{10,128}$/.test(trimmed) || trimmed.length >= 16;
  }
  return trimmed.length >= 12;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isSafeUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^[\t\r\n ]+/, '');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function canTransitionOrderStatus(
  role: UserRole,
  current: OrderStatus,
  next: OrderStatus,
): boolean {
  if (current === next) return false;
  if (role === 'admin') {
    return true;
  }
  if (role === 'driver') {
    const allowed: Record<string, OrderStatus[]> = {
      'Driver Dispatched': ['Arrived for Test Drive'],
      'Arrived for Test Drive': ['Inspection / Test Drive'],
      'Inspection / Test Drive': ['Arrived for Test Drive'],
    };
    return (allowed[current] || []).includes(next);
  }
  // Customer transitions
  if (
    (current === 'Dispatch Requested' || current === 'Crypto Payment Submitted') &&
    next === 'Cancelled'
  ) {
    return true;
  }
  if (
    (current === 'Arrived for Test Drive' || current === 'Inspection / Test Drive') &&
    (next === 'Order Confirmed' || next === 'Declined After Drive')
  ) {
    return true;
  }
  if (current === 'Dispatch Requested' && next === 'Crypto Payment Submitted') {
    return true;
  }
  return false;
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatKm(km: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(
    Number.isFinite(km) ? km : 0,
  )} km`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateDispatchQuote,
  calculateDriverFeeUsd,
  calculateEvDriverOnlyQuote,
  calculateFuelCostUsd,
  calculateInstallmentPlan,
  canTransitionOrderStatus,
  convertUsdToCrypto,
  isSafeUrl,
  isValidEmail,
  isValidTxHash,
  sanitizeCsvCell,
} from './businessRules.ts';

test('calculateFuelCostUsd computes round-trip petrol accurately', () => {
  // 20 km one-way => 40 km round-trip / 10 km/L = 4 L * $1.50 = $6.00
  const result = calculateFuelCostUsd(20, 10, 1.5, true);
  assert.equal(result.billedDistanceKm, 40);
  assert.equal(result.fuelUnits, 4);
  assert.equal(result.fuelCostUsd, 6);
});

test('calculateFuelCostUsd computes one-way when roundTripFuel is false', () => {
  const result = calculateFuelCostUsd(25, 12.5, 2, false);
  assert.equal(result.billedDistanceKm, 25);
  assert.equal(result.fuelUnits, 2);
  assert.equal(result.fuelCostUsd, 4);
});

test('calculateDriverFeeUsd combines base fee and per-km rate', () => {
  const result = calculateDriverFeeUsd(30, 18, 0.85);
  assert.equal(result.baseDriverFeeUsd, 18);
  assert.equal(result.variableDriverFeeUsd, 25.5);
  assert.equal(result.driverFeeUsd, 43.5);
});

test('calculateDispatchQuote switches cleanly between petrol and EV', () => {
  const settings = {
    petrolPricePerLiterUsd: 1.5,
    electricRatePerUnitUsd: 0.45,
    baseDriverFeeUsd: 15,
    driverRatePerKmUsd: 0.8,
    roundTripFuel: true,
    maxDeliveryDistanceKm: 120,
  };
  const petrolQuote = calculateDispatchQuote(
    { kmPerLiter: 8, fuelType: 'Petrol' },
    20,
    settings,
  );
  assert.equal(petrolQuote.fuelUnitLabel, 'L petrol');
  assert.equal(petrolQuote.fuelCostUsd, 7.5); // (40 / 8) * 1.5
  assert.equal(petrolQuote.driverFeeUsd, 31); // 15 + 16
  assert.equal(petrolQuote.totalDispatchUsd, 38.5);

  const evQuote = calculateDispatchQuote(
    { kmPerLiter: 5, fuelType: 'Electric' },
    20,
    settings,
  );
  assert.equal(evQuote.evDriverOnly, true);
  assert.equal(evQuote.fuelCostUsd, 0);
  assert.equal(evQuote.baseDriverFeeUsd, 0);
  assert.equal(evQuote.driverFeeUsd, 16); // 20 km * $0.80/km only
  assert.equal(evQuote.totalDispatchUsd, 16);

  const directEv = calculateEvDriverOnlyQuote(25, 0.9);
  assert.equal(directEv.fuelCostUsd, 0);
  assert.equal(directEv.baseDriverFeeUsd, 0);
  assert.equal(directEv.totalDispatchUsd, 22.5);
  const unlimitedEv = calculateEvDriverOnlyQuote(2500, 0.9, 100);
  assert.equal(unlimitedEv.distanceKm, 2500);
  assert.equal(unlimitedEv.totalDispatchUsd, 2250);
});

test('calculateDispatchQuote supports unlimited distance without clamping', () => {
  const quote = calculateDispatchQuote(
    { kmPerLiter: 10, fuelType: 'Petrol' },
    500,
    {
      petrolPricePerLiterUsd: 1.5,
      electricRatePerUnitUsd: 0.4,
      baseDriverFeeUsd: 10,
      driverRatePerKmUsd: 1,
      roundTripFuel: true,
      maxDeliveryDistanceKm: 100,
    },
  );
  assert.equal(quote.distanceKm, 500);
  assert.equal(quote.fuelCostUsd, 150); // (1000 / 10) * 1.5
  assert.equal(quote.driverFeeUsd, 510); // 10 + 500
  assert.equal(quote.totalDispatchUsd, 660);
});

test('convertUsdToCrypto formats stablecoins and major assets safely', () => {
  assert.equal(convertUsdToCrypto(42.5, { code: 'USDT_TRC20', usdPerUnit: 1 }), 42.5);
  assert.equal(convertUsdToCrypto(100, { code: 'BTC', usdPerUnit: 100000 }), 0.001);
  assert.equal(convertUsdToCrypto(25, { code: 'ETH', usdPerUnit: 2500 }), 0.01);
  assert.equal(convertUsdToCrypto(0, { code: 'SOL', usdPerUnit: 180 }), 0);
});

test('isValidTxHash validates network transaction hashes', () => {
  assert.equal(isValidTxHash('0xabcdef1234567890abcdef1234567890', 'ETH'), true);
  assert.equal(isValidTxHash('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'USDT_TRC20'), true);
  assert.equal(isValidTxHash('short', 'USDT_TRC20'), false);
  assert.equal(isValidTxHash('bad hash with spaces!', 'BTC'), false);
});

test('canTransitionOrderStatus enforces customer, driver, and admin guards', () => {
  // Customer cannot self-verify or dispatch
  assert.equal(canTransitionOrderStatus('customer', 'Crypto Payment Submitted', 'Payment Verified'), false);
  assert.equal(canTransitionOrderStatus('customer', 'Payment Verified', 'Driver Dispatched'), false);
  // Customer can cancel before dispatch and confirm/decline after drive
  assert.equal(canTransitionOrderStatus('customer', 'Dispatch Requested', 'Cancelled'), true);
  assert.equal(canTransitionOrderStatus('customer', 'Inspection / Test Drive', 'Order Confirmed'), true);
  assert.equal(canTransitionOrderStatus('customer', 'Arrived for Test Drive', 'Declined After Drive'), true);
  // Driver advances assigned dispatch steps only
  assert.equal(canTransitionOrderStatus('driver', 'Driver Dispatched', 'Arrived for Test Drive'), true);
  assert.equal(canTransitionOrderStatus('driver', 'Arrived for Test Drive', 'Order Confirmed'), false);
  // Admin can manage transitions
  assert.equal(canTransitionOrderStatus('admin', 'Crypto Payment Submitted', 'Payment Verified'), true);
});

test('security validators neutralize CSV formula injection and unsafe URLs', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell('  +cmd'), `"'  +cmd"`);
  assert.equal(sanitizeCsvCell('safe'), '"safe"');
  assert.equal(isSafeUrl('/src/assets/images/car.jpg'), true);
  assert.equal(isSafeUrl('//evil.example/x.jpg'), false);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isValidEmail('buyer@primedrive.example'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});

test('calculateInstallmentPlan computes 12 to 48 month plans and clamps bounds', () => {
  // 0% markup, $100,000 car, 20% down ($20,000), 40 months -> $80,000 / 40 = $2,000/mo
  const zeroMarkup = calculateInstallmentPlan(100000, 40, 20, 0);
  assert.equal(zeroMarkup.downPaymentUsd, 20000);
  assert.equal(zeroMarkup.financedPrincipalUsd, 80000);
  assert.equal(zeroMarkup.totalMarkupUsd, 0);
  assert.equal(zeroMarkup.monthlyInstallmentUsd, 2000);
  assert.equal(zeroMarkup.totalPayableUsd, 100000);

  // 10% annual markup over 24 months (2 years)
  const withMarkup = calculateInstallmentPlan(50000, 24, 20, 10);
  assert.equal(withMarkup.downPaymentUsd, 10000);
  assert.equal(withMarkup.financedPrincipalUsd, 40000);
  assert.equal(withMarkup.totalMarkupUsd, 8000); // 40k * 10% * 2 yrs
  assert.equal(withMarkup.monthlyInstallmentUsd, 2000); // 48k / 24
  assert.equal(withMarkup.totalPayableUsd, 58000);

  // Clamping out-of-range months strictly to [12, 48]
  assert.equal(calculateInstallmentPlan(40000, 6, 20, 0).months, 12);
  assert.equal(calculateInstallmentPlan(40000, 96, 20, 0).months, 48);
});

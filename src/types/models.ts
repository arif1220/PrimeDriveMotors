export type UserRole = 'customer' | 'driver' | 'admin';

export type CarCategory =
  | 'Luxury Sedan'
  | 'Compact Sedan'
  | 'Full-Size Luxury SUV'
  | 'Midsize SUV'
  | 'Sports Coupe'
  | 'Supercar'
  | 'Electric EV'
  | 'Hybrid Crossover'
  | 'Pickup Truck'
  | 'Off-Road 4x4'
  | 'Hatchback'
  | 'Luxury MPV';

export type FuelType = 'Petrol' | 'Hybrid' | 'Electric' | 'Diesel';
export type TransmissionType = 'Automatic' | 'Dual-Clutch' | 'Single-Speed EV' | 'Manual';
export type DrivetrainType = 'AWD' | 'RWD' | 'FWD' | '4WD';
export type StockStatus = 'available' | 'reserved' | 'sold';

export type CryptoCurrencyCode =
  | 'USDT_TRC20'
  | 'USDT_ERC20'
  | 'BTC'
  | 'ETH'
  | 'SOL'
  | 'BNB';

export type CryptoPaymentStatus =
  | 'awaiting_payment'
  | 'submitted'
  | 'verified'
  | 'rejected';

export type OrderStatus =
  | 'Dispatch Requested'
  | 'Crypto Payment Submitted'
  | 'Payment Verified'
  | 'Driver Dispatched'
  | 'Arrived for Test Drive'
  | 'Inspection / Test Drive'
  | 'Order Confirmed'
  | 'Declined After Drive'
  | 'Cancelled';

export interface CarVehicle {
  id: string;
  slug: string;
  make: string;
  model: string;
  year: number;
  title: string;
  category: CarCategory;
  priceUsd: number;
  mileageKm: number;
  fuelType: FuelType;
  transmission: TransmissionType;
  engine: string;
  horsepower: number;
  drivetrain: DrivetrainType;
  exteriorColor: string;
  interiorColor: string;
  seats: number;
  /** Fuel economy in km per liter (for EVs, equivalent km per kWh cost basis). */
  kmPerLiter: number;
  vinPlaceholder: string;
  stockStatus: StockStatus;
  featured: boolean;
  imageUrl?: string;
  tagline: string;
  description: string;
  features: string[];
  accentTone?: string;
  updatedAt?: unknown;
}

export interface CryptoWalletConfig {
  code: CryptoCurrencyCode;
  symbol: string;
  label: string;
  network: string;
  walletAddress: string;
  usdPerUnit: number;
  enabled: boolean;
  confirmationsNote: string;
  qrImageUrl?: string;
}

export interface DistanceZonePreset {
  label: string;
  distanceKm: number;
  areaNote: string;
}

export interface ShowroomSettings {
  id: string;
  brandName: string;
  tagline: string;
  cityPlaceholder: string;
  addressPlaceholder: string;
  hoursPlaceholder: string;
  /** Petrol price per liter in USD for distance-based doorstep test-drive calculation. */
  petrolPricePerLiterUsd: number;
  /** Electric charging rate per kWh equivalent in USD when vehicle fuelType is Electric. */
  electricRatePerUnitUsd: number;
  /** Fixed base fee paid to driver for doorstep delivery & test-drive supervision. */
  baseDriverFeeUsd: number;
  /** Variable per-kilometer driver fee (one-way distance). */
  driverRatePerKmUsd: number;
  /** Usually true (2x distance) so petrol covers bringing the car and return trip. */
  roundTripFuel: boolean;
  /** Maximum doorstep delivery distance supported in km. */
  maxDeliveryDistanceKm: number;
  /** Placeholder flag so Admin knows to replace wallets before taking live funds. */
  walletsConfigured: boolean;
  /** Optional annual markup/APR percentage for 12–48 month installment plans (editable in Admin). */
  installmentAnnualRatePct?: number;
  /** Optional minimum down payment percentage for installment plans (editable in Admin). */
  minDownPaymentPct?: number;
  /** Optional Telegram channel or support link shown in the floating button and footer. */
  telegramUrl?: string;
  wallets: CryptoWalletConfig[];
  distancePresets: DistanceZonePreset[];
  updatedAt?: unknown;
}

export interface InstallmentPlanBreakdown {
  months: number;
  downPaymentPct: number;
  downPaymentUsd: number;
  financedPrincipalUsd: number;
  annualRatePct: number;
  totalMarkupUsd: number;
  totalFinancedPayableUsd: number;
  monthlyInstallmentUsd: number;
  totalPayableUsd: number;
}

export interface DispatchQuoteBreakdown {
  distanceKm: number;
  billedFuelDistanceKm: number;
  roundTripFuel: boolean;
  estimatedFuelUnits: number;
  fuelUnitLabel: 'L petrol' | 'kWh eq.';
  fuelRatePerUnitUsd: number;
  fuelCostUsd: number;
  baseDriverFeeUsd: number;
  variableDriverFeeUsd: number;
  driverFeeUsd: number;
  totalDispatchUsd: number;
  evDriverOnly?: boolean;
}

export interface TestDriveOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  carId: string;
  carTitle: string;
  carCategory: CarCategory;
  carPriceUsd: number;
  carKmPerLiter: number;
  carFuelType: FuelType;
  carImageUrl?: string;
  deliveryAddress: string;
  deliveryCity: string;
  preferredDate: string;
  preferredTime: string;
  distanceKm: number;
  roundTripFuel: boolean;
  fuelCostUsd: number;
  driverFeeUsd: number;
  totalDispatchUsd: number;
  /** Preferred purchase plan chosen after doorstep test drive (full vs 12–48 month installment). */
  purchasePlan?: 'full' | 'installment';
  installmentMonths?: number;
  downPaymentPct?: number;
  downPaymentUsd?: number;
  monthlyInstallmentUsd?: number;
  totalInstallmentPayableUsd?: number;
  cryptoCurrency: CryptoCurrencyCode;
  cryptoNetwork: string;
  cryptoAmount: number;
  walletAddress: string;
  txHash?: string;
  senderWallet?: string;
  paymentProofUrl?: string;
  cryptoPaymentStatus: CryptoPaymentStatus;
  orderStatus: OrderStatus;
  assignedDriverId?: string;
  assignedDriverName?: string;
  customerNotes?: string;
  driverNotes?: string;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CryptoPaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  carTitle: string;
  currency: CryptoCurrencyCode;
  network: string;
  amountUsd: number;
  cryptoAmount: number;
  walletAddress: string;
  txHash: string;
  senderWallet?: string;
  paymentProofUrl?: string;
  purpose: 'petrol_and_driver_dispatch';
  status: 'submitted' | 'verified' | 'rejected';
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportChat {
  id: string; // Equals customerId
  customerId: string;
  customerName: string;
  customerEmail: string;
  status: 'open' | 'closed';
  subject: string;
  lastMessageText: string;
  lastSenderRole: 'customer' | 'admin';
  unreadForAdmin: number;
  unreadForCustomer: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'admin';
  text: string;
  createdAt?: unknown;
}

export interface UserAddress {
  id: string;
  label: string;
  street: string;
  city: string;
  distanceKm: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  savedAddresses?: UserAddress[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: unknown;
}

export interface DriverMember {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  vehiclePlatePlaceholder?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface ReviewItem {
  id: string;
  customerId: string;
  customerName: string;
  carTitle: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt?: unknown;
}

export interface LegalPageContent {
  slug: 'privacy-policy' | 'terms-of-service' | 'crypto-policy' | 'test-drive-policy';
  title: string;
  body: string;
  updatedAt?: unknown;
}

export interface WebsiteContentDoc {
  id: string;
  legalPages: LegalPageContent[];
  announcementBar?: string;
  updatedAt?: unknown;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt?: unknown;
}

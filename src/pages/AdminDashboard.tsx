import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CarFront,
  CheckCircle2,
  Coins,
  Download,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import { CAR_CATEGORIES, DEFAULT_CARS } from '../data/catalog';
import type {
  CarCategory,
  CarVehicle,
  CryptoPaymentRecord,
  DrivetrainType,
  FuelType,
  OrderStatus,
  TestDriveOrder,
  TransmissionType,
} from '../types/models';
import { formatCryptoAmount, formatUsd, makeSafeId, sanitizeCsvCell, slugify } from '../utils/businessRules';
import { isSafeImageSrc } from '../utils/imageUpload';
import { CryptoStatusText, OrderStatusText, StockStatusText } from '../components/StatusText';
import {
  AdminPeopleAndReviewsTab,
  AdminPricingAndWalletsTab,
  AdminSupportChatTab,
} from '../components/admin/AdminExtraTabs';

type AdminTab = 'overview' | 'orders' | 'crypto' | 'inventory' | 'chat' | 'pricing' | 'people';

const ORDER_STATUSES: OrderStatus[] = [
  'Dispatch Requested',
  'Crypto Payment Submitted',
  'Payment Verified',
  'Driver Dispatched',
  'Arrived for Test Drive',
  'Inspection / Test Drive',
  'Order Confirmed',
  'Declined After Drive',
  'Cancelled',
];

export const AdminDashboard: React.FC = () => {
  const { user, isAdmin, cars, refreshCars, signOutUser, pushToast, navigate } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<TestDriveOrder[]>([]);
  const [payments, setPayments] = useState<CryptoPaymentRecord[]>([]);
  const [syncingCars, setSyncingCars] = useState(false);
  const [proofPreview, setProofPreview] = useState<string | null>(null);

  // Add/Edit Car quick form
  const [newCarTitle, setNewCarTitle] = useState('');
  const [newCarMake, setNewCarMake] = useState('');
  const [newCarModel, setNewCarModel] = useState('');
  const [newCarYear, setNewCarYear] = useState(2025);
  const [newCarCategory, setNewCarCategory] = useState<CarCategory>('Luxury Sedan');
  const [newCarPrice, setNewCarPrice] = useState(75000);
  const [newCarFuel, setNewCarFuel] = useState<FuelType>('Petrol');
  const [newCarTrans, setNewCarTrans] = useState<TransmissionType>('Automatic');
  const [newCarDrive, setNewCarDrive] = useState<DrivetrainType>('AWD');
  const [newCarHp, setNewCarHp] = useState(380);
  const [newCarKmpl, setNewCarKmpl] = useState(11);
  const [carSearch, setCarSearch] = useState('');

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const [oSnap, pSnap] = await Promise.all([
        getDocs(query(collection(db, 'orders'), limit(100))),
        getDocs(query(collection(db, 'cryptoPayments'), limit(100))),
      ]);
      setOrders(oSnap.docs.map((d) => d.data() as TestDriveOrder));
      setPayments(pSnap.docs.map((d) => d.data() as CryptoPaymentRecord));
    } catch {
      pushToast('Could not load admin orders/payments.', 'error');
    }
  }, [user, isAdmin, pushToast]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const metrics = useMemo(() => {
    const pendingCrypto = orders.filter((o) => o.cryptoPaymentStatus === 'submitted').length;
    const confirmedOrders = orders.filter((o) => o.orderStatus === 'Order Confirmed').length;
    const verifiedDispatchUsd = orders
      .filter((o) => o.cryptoPaymentStatus === 'verified')
      .reduce((sum, o) => sum + (o.totalDispatchUsd || 0), 0);
    return { pendingCrypto, confirmedOrders, verifiedDispatchUsd };
  }, [orders]);

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of cars) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([category, count]) => ({ category: category.replace('Full-Size Luxury ', ''), count }))
      .slice(0, 8);
  }, [cars]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="font-display font-bold text-2xl text-[#0A0F1A]">Admin Access Only</h1>
        <p className="text-sm text-slate-600">
          Sign in with your verified Administrator account to manage showroom inventory, verify
          crypto payments, and control customer support chat.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-6 py-2.5 rounded-lg bg-[#0A0F1A] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In as Admin
        </button>
      </div>
    );
  }

  const handleVerifyCryptoOrder = async (order: TestDriveOrder, decision: 'verified' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        cryptoPaymentStatus: decision,
        orderStatus: decision === 'verified' ? 'Payment Verified' : 'Dispatch Requested',
        updatedAt: serverTimestamp(),
      });
      // Sync matching cryptoPayments records
      const matched = payments.filter((p) => p.orderId === order.id && p.status === 'submitted');
      await Promise.all(
        matched.map((p) =>
          updateDoc(doc(db, 'cryptoPayments', p.id), {
            status: decision,
            updatedAt: serverTimestamp(),
          }),
        ),
      );
      pushToast(`Crypto payment marked ${decision}.`, 'success');
      await loadAdminData();
    } catch {
      pushToast('Failed to update crypto verification status.', 'error');
    }
  };

  const handleOrderStatusChange = async (orderId: string, orderStatus: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        orderStatus,
        updatedAt: serverTimestamp(),
      });
      pushToast(`Order moved to ${orderStatus}.`, 'success');
      await loadAdminData();
    } catch {
      pushToast('Could not change order status.', 'error');
    }
  };

  const handleSyncDefaultCars = async () => {
    setSyncingCars(true);
    try {
      const batch = writeBatch(db);
      for (const car of DEFAULT_CARS) {
        batch.set(doc(db, 'cars', car.id), {
          ...car,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await refreshCars();
      pushToast(`Synced ${DEFAULT_CARS.length} showroom cars to Firestore.`, 'success');
    } catch {
      pushToast('Failed to sync vehicles.', 'error');
    } finally {
      setSyncingCars(false);
    }
  };

  const handleAddCar = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = makeSafeId('car');
    const car: CarVehicle = {
      id,
      slug: slugify(newCarTitle || `${newCarMake} ${newCarModel}`),
      make: newCarMake.trim(),
      model: newCarModel.trim(),
      year: newCarYear,
      title: newCarTitle.trim() || `${newCarYear} ${newCarMake.trim()} ${newCarModel.trim()}`,
      category: newCarCategory,
      priceUsd: newCarPrice,
      mileageKm: 0,
      fuelType: newCarFuel,
      transmission: newCarTrans,
      engine: `${newCarHp} HP Powertrain`,
      horsepower: newCarHp,
      drivetrain: newCarDrive,
      exteriorColor: 'Showroom Spec',
      interiorColor: 'Leather',
      seats: 5,
      kmPerLiter: newCarKmpl,
      vinPlaceholder: `SHOWROOM-${id.slice(-5).toUpperCase()}`,
      stockStatus: 'available',
      featured: false,
      tagline: 'Added via Admin Panel — ready for doorstep test drive.',
      description: 'Showroom vehicle available for doorstep inspection and crypto dispatch test drive.',
      features: ['Doorstep test drive eligible', 'Crypto-only dispatch'],
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'cars', id), car);
      setNewCarTitle('');
      setNewCarMake('');
      setNewCarModel('');
      await refreshCars();
      pushToast('Vehicle added to showroom.', 'success');
    } catch {
      pushToast('Failed to add vehicle.', 'error');
    }
  };

  const handleDeleteCar = async (carId: string) => {
    try {
      await deleteDoc(doc(db, 'cars', carId));
      await refreshCars();
      pushToast('Vehicle removed from inventory.', 'info');
    } catch {
      pushToast('Could not delete vehicle.', 'error');
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Order ID',
      'Customer',
      'Email',
      'Vehicle',
      'Distance km',
      'Petrol USD',
      'Driver USD',
      'Total Dispatch USD',
      'Crypto',
      'Crypto Amount',
      'Payment Status',
      'Order Status',
      'Purchase Plan',
      'Installment Months',
      'Monthly USD',
      'TxHash',
    ];
    const rows = orders.map((o) =>
      [
        o.id,
        o.customerName,
        o.customerEmail,
        o.carTitle,
        o.distanceKm,
        o.fuelCostUsd,
        o.driverFeeUsd,
        o.totalDispatchUsd,
        o.cryptoCurrency,
        o.cryptoAmount,
        o.cryptoPaymentStatus,
        o.orderStatus,
        o.purchasePlan || 'full',
        o.installmentMonths || '',
        o.monthlyInstallmentUsd || '',
        o.txHash || '',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
    const csv = [header.map(sanitizeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `primedrive-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'chat', label: 'Live Support Chat', icon: MessageSquare },
    { id: 'orders', label: 'Orders & Dispatch', icon: CarFront },
    { id: 'crypto', label: 'Crypto Verification', icon: Coins },
    { id: 'inventory', label: 'All Cars CRUD', icon: Plus },
    { id: 'pricing', label: 'Fuel & Wallets', icon: Settings },
    { id: 'people', label: 'Drivers & Reviews', icon: Users },
  ];

  return (
    <div className="bg-[#F8FAFC] min-h-[85vh] pb-16">
      <section className="bg-[#0A0F1A] text-white py-8 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Admin Control Center
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl mt-0.5">
              PrimeDrive Motors Admin Panel
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadAdminData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/20 text-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0A0F1A] text-amber-400'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-amber-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'overview' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500 uppercase tracking-wider">Showroom Cars</p>
                <p className="font-mono-num font-bold text-3xl text-[#0A0F1A] mt-1">{cars.length}</p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500 uppercase tracking-wider">Pending Crypto Tx</p>
                <p className="font-mono-num font-bold text-3xl text-amber-600 mt-1">
                  {metrics.pendingCrypto}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500 uppercase tracking-wider">Confirmed Purchases</p>
                <p className="font-mono-num font-bold text-3xl text-emerald-700 mt-1">
                  {metrics.confirmedOrders}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500 uppercase tracking-wider">Verified Dispatch</p>
                <p className="font-mono-num font-bold text-3xl text-[#0A0F1A] mt-1">
                  {formatUsd(metrics.verifiedDispatchUsd)}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="font-display font-bold text-base text-[#0A0F1A] mb-4">
                Inventory Distribution by Category
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#D97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'chat' ? <AdminSupportChatTab /> : null}

        {tab === 'orders' ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
                All Test-Drive Orders ({orders.length})
              </h3>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">No doorstep test-drive orders yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <div key={o.id} className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0A0F1A]">{o.carTitle}</p>
                        <p className="text-xs text-slate-500">
                          {o.customerName} ({o.customerEmail}) &bull; {o.deliveryAddress} ({o.distanceKm} km)
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <CryptoStatusText status={o.cryptoPaymentStatus} />
                        <OrderStatusText status={o.orderStatus} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                      <span className="font-mono-num text-slate-700">
                        {o.carFuelType === 'Electric' && o.fuelCostUsd === 0
                          ? `EV Driver-Only ${formatUsd(o.driverFeeUsd)}`
                          : `Petrol ${formatUsd(o.fuelCostUsd)} + Driver ${formatUsd(o.driverFeeUsd)}`}
                        {' = '}
                        <strong>{formatUsd(o.totalDispatchUsd)}</strong> (
                        {formatCryptoAmount(o.cryptoAmount, o.cryptoCurrency)} {o.cryptoCurrency})
                        {o.purchasePlan === 'installment' && o.installmentMonths
                          ? ` • ${o.installmentMonths} mo (${formatUsd(o.monthlyInstallmentUsd || 0)}/mo, Down ${formatUsd(o.downPaymentUsd || 0)})`
                          : ''}
                      </span>
                      <div className="flex items-center gap-3">
                        {o.paymentProofUrl && isSafeImageSrc(o.paymentProofUrl) ? (
                          <button
                            type="button"
                            onClick={() => setProofPreview(o.paymentProofUrl!)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                          >
                            <img
                              src={o.paymentProofUrl}
                              alt="Proof"
                              className="w-5 h-5 rounded object-cover"
                            />
                            View Proof
                          </button>
                        ) : null}
                        <select
                          value={o.orderStatus}
                          onChange={(e) => void handleOrderStatusChange(o.id, e.target.value as OrderStatus)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          aria-label={`Change status for ${o.id}`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {tab === 'crypto' ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
              Crypto Dispatch Payment Verification
            </h3>
            <p className="text-xs text-slate-500">
              Only verify after confirming the exact txHash on the corresponding blockchain explorer.
            </p>
            <div className="space-y-3">
              {orders.filter((o) => o.txHash || o.paymentProofUrl || o.cryptoPaymentStatus === 'submitted').length === 0 ? (
                <p className="text-sm text-slate-500">No submitted crypto transaction hashes or deposit screenshots pending.</p>
              ) : (
                orders
                  .filter((o) => o.txHash || o.paymentProofUrl || o.cryptoPaymentStatus === 'submitted')
                  .map((o) => (
                    <div
                      key={o.id}
                      className="p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-sm"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <p className="font-bold text-[#0A0F1A]">
                          {o.carTitle} — {formatCryptoAmount(o.cryptoAmount, o.cryptoCurrency)}{' '}
                          {o.cryptoCurrency} ({formatUsd(o.totalDispatchUsd)})
                        </p>
                        <p className="text-xs text-slate-500">
                          Buyer: {o.customerName} ({o.customerEmail}) &bull; {o.cryptoNetwork}
                        </p>
                        <p className="font-mono-num text-xs bg-slate-50 border border-slate-200 rounded px-2.5 py-1 break-all">
                          txHash: {o.txHash || '—'}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5">
                          <CryptoStatusText status={o.cryptoPaymentStatus} />
                          {o.paymentProofUrl && isSafeImageSrc(o.paymentProofUrl) ? (
                            <button
                              type="button"
                              onClick={() => setProofPreview(o.paymentProofUrl!)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
                            >
                              <img
                                src={o.paymentProofUrl}
                                alt="Deposit proof"
                                className="w-6 h-6 rounded object-cover border border-amber-200"
                              />
                              View Deposit Screenshot
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleVerifyCryptoOrder(o, 'verified')}
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifyCryptoOrder(o, 'rejected')}
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        ) : null}

        {tab === 'inventory' ? (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
                  Add New Showroom Car
                </h3>
                <button
                  type="button"
                  disabled={syncingCars}
                  onClick={() => void handleSyncDefaultCars()}
                  className="px-4 py-2 rounded-lg bg-[#0A0F1A] text-amber-400 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {syncingCars ? 'Syncing...' : `Sync All ${DEFAULT_CARS.length} Default Cars to Firestore`}
                </button>
              </div>
              <form onSubmit={handleAddCar} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <input
                  type="text"
                  required
                  placeholder="Full Title (e.g. 2025 Apex GT)"
                  value={newCarTitle}
                  onChange={(e) => setNewCarTitle(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  required
                  placeholder="Make"
                  value={newCarMake}
                  onChange={(e) => setNewCarMake(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  required
                  placeholder="Model"
                  value={newCarModel}
                  onChange={(e) => setNewCarModel(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <select
                  value={newCarCategory}
                  onChange={(e) => setNewCarCategory(e.target.value as CarCategory)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  {CAR_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Price USD"
                  value={newCarPrice}
                  onChange={(e) => setNewCarPrice(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="km/L"
                  value={newCarKmpl}
                  onChange={(e) => setNewCarKmpl(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
                />
                <input
                  type="number"
                  placeholder="Year"
                  value={newCarYear}
                  onChange={(e) => setNewCarYear(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
                />
                <select
                  value={newCarFuel}
                  onChange={(e) => setNewCarFuel(e.target.value as FuelType)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Petrol">Petrol</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Electric">Electric</option>
                  <option value="Diesel">Diesel</option>
                </select>
                <select
                  value={newCarTrans}
                  onChange={(e) => setNewCarTrans(e.target.value as TransmissionType)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Automatic">Automatic</option>
                  <option value="Dual-Clutch">Dual-Clutch</option>
                  <option value="Single-Speed EV">Single-Speed EV</option>
                  <option value="Manual">Manual</option>
                </select>
                <select
                  value={newCarDrive}
                  onChange={(e) => setNewCarDrive(e.target.value as DrivetrainType)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="AWD">AWD</option>
                  <option value="RWD">RWD</option>
                  <option value="FWD">FWD</option>
                  <option value="4WD">4WD</option>
                </select>
                <input
                  type="number"
                  placeholder="Horsepower"
                  value={newCarHp}
                  onChange={(e) => setNewCarHp(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
                />
                <button
                  type="submit"
                  className="lg:col-span-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm cursor-pointer"
                >
                  Add Vehicle to Showroom
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
                  Current Inventory ({cars.length})
                </h3>
                <input
                  type="text"
                  value={carSearch}
                  onChange={(e) => setCarSearch(e.target.value)}
                  placeholder="Filter by brand, model, or category..."
                  className="sm:w-72 px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="divide-y divide-slate-100 text-sm max-h-[540px] overflow-y-auto pr-1">
                {cars
                  .filter((car) => {
                    const q = carSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      car.title.toLowerCase().includes(q) ||
                      car.make.toLowerCase().includes(q) ||
                      car.category.toLowerCase().includes(q)
                    );
                  })
                  .map((car) => (
                    <div key={car.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#0A0F1A]">{car.title}</p>
                        <p className="text-xs text-slate-500 font-mono-num">
                          {car.make} &bull; {car.category} &bull; {formatUsd(car.priceUsd)} &bull; {car.kmPerLiter} km/L
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StockStatusText status={car.stockStatus} />
                        <button
                          type="button"
                          onClick={() => void handleDeleteCar(car.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label={`Delete ${car.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'pricing' ? <AdminPricingAndWalletsTab /> : null}
        {tab === 'people' ? <AdminPeopleAndReviewsTab /> : null}
      </div>

      {proofPreview && isSafeImageSrc(proofPreview) ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setProofPreview(null)}
        >
          <div
            className="bg-white rounded-2xl p-4 max-w-2xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-display font-bold text-sm text-[#0A0F1A]">
                Customer Deposit Proof Screenshot
              </p>
              <button
                type="button"
                onClick={() => setProofPreview(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={proofPreview}
              alt="Customer deposit proof"
              className="w-full max-h-[75vh] object-contain rounded-xl bg-slate-50"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};

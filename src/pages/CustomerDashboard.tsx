import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  ImagePlus,
  LogOut,
  MapPin,
  MessageSquare,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import type { TestDriveOrder, UserAddress } from '../types/models';
import { formatCryptoAmount, formatUsd, isValidTxHash, makeSafeId } from '../utils/businessRules';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';
import { CryptoStatusText, OrderStatusText } from '../components/StatusText';

export const CustomerDashboard: React.FC = () => {
  const { user, profile, navigate, signOutUser, pushToast, refreshProfile, showroomSettings } = useApp();
  const [tab, setTab] = useState<'orders' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<TestDriveOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [txDrafts, setTxDrafts] = useState<Record<string, string>>({});
  const [proofDrafts, setProofDrafts] = useState<Record<string, string>>({});
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [newAddrLabel, setNewAddrLabel] = useState('');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('');
  const [newAddrDist, setNewAddrDist] = useState(15);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'orders'), where('customerId', '==', user.uid), limit(60)),
      );
      const list = snap.docs.map((d) => d.data() as TestDriveOrder);
      setOrders(list);
    } catch {
      pushToast('Unable to load orders right now.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, pushToast]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-[#0A0F1A]">Sign In Required</h1>
        <p className="text-sm text-slate-600">Sign in to view your doorstep test-drive orders.</p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-6 py-2.5 rounded-lg bg-[#0A0F1A] text-white text-sm font-semibold cursor-pointer"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleProofDraftUpload = async (orderId: string, file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 900,
        quality: 0.78,
      });
      setProofDrafts((prev) => ({ ...prev, [orderId]: dataUrl }));
      pushToast('Deposit screenshot ready to submit.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not attach image.', 'error');
    }
  };

  const handleSubmitTxHash = async (order: TestDriveOrder) => {
    const hash = (txDrafts[order.id] || '').trim();
    if (!isValidTxHash(hash, order.cryptoCurrency)) {
      pushToast('Enter a valid blockchain transaction hash (min 12 chars).', 'error');
      return;
    }
    const proofUrl = proofDrafts[order.id];
    const hasSafeProof = Boolean(proofUrl && isSafeImageSrc(proofUrl));
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        txHash: hash,
        ...(hasSafeProof ? { paymentProofUrl: proofUrl } : {}),
        cryptoPaymentStatus: 'submitted',
        orderStatus: 'Crypto Payment Submitted',
        updatedAt: serverTimestamp(),
      });
      const paymentId = makeSafeId('cry');
      await setDoc(doc(db, 'cryptoPayments', paymentId), {
        id: paymentId,
        orderId: order.id,
        customerId: user.uid,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        carTitle: order.carTitle,
        currency: order.cryptoCurrency,
        network: order.cryptoNetwork,
        amountUsd: order.totalDispatchUsd,
        cryptoAmount: order.cryptoAmount,
        walletAddress: order.walletAddress,
        txHash: hash,
        ...(hasSafeProof ? { paymentProofUrl: proofUrl } : {}),
        purpose: 'petrol_and_driver_dispatch',
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTxDrafts((prev) => ({ ...prev, [order.id]: '' }));
      setProofDrafts((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      pushToast('txHash submitted for Admin verification.', 'success');
      await loadOrders();
    } catch {
      pushToast('Could not update transaction hash.', 'error');
    }
  };

  const handleOrderDecision = async (
    order: TestDriveOrder,
    nextStatus: 'Order Confirmed' | 'Declined After Drive' | 'Cancelled',
  ) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        orderStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      pushToast(`Order marked as "${nextStatus}".`, 'success');
      await loadOrders();
    } catch {
      pushToast('Action not permitted for current order status.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim().slice(0, 120) || 'Buyer',
        phone: phone.trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      pushToast('Profile saved.', 'success');
    } catch {
      pushToast('Unable to save profile.', 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const list: UserAddress[] = [
      ...(profile?.savedAddresses || []),
      {
        id: makeSafeId('addr'),
        label: newAddrLabel.trim() || 'Home',
        street: newAddrStreet.trim(),
        city: newAddrCity.trim(),
        distanceKm: Math.max(1, Number(newAddrDist) || 1),
      },
    ].slice(0, 20);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        savedAddresses: list,
        updatedAt: serverTimestamp(),
      });
      setNewAddrLabel('');
      setNewAddrStreet('');
      setNewAddrCity('');
      await refreshProfile();
      pushToast('Address saved.', 'success');
    } catch {
      pushToast('Could not save address.', 'error');
    }
  };

  const handleRemoveAddress = async (id: string) => {
    const list = (profile?.savedAddresses || []).filter((a) => a.id !== id);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        savedAddresses: list,
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      pushToast('Address removed.', 'info');
    } catch {
      pushToast('Could not remove address.', 'error');
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[82vh] pb-16">
      <section className="bg-[#0A0F1A] text-white py-10 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Customer Portal
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
              Welcome, {profile?.displayName || user.email}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 text-[#0A0F1A] font-semibold text-sm hover:bg-amber-400 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              Live Admin Chat
            </button>
            <button
              type="button"
              onClick={() => navigate('/order')}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-semibold cursor-pointer"
            >
              + New Test Drive
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/20 text-sm text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex gap-2 border-b border-slate-200">
          {(['orders', 'addresses', 'profile'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                tab === t
                  ? 'border-amber-500 text-[#0A0F1A]'
                  : 'border-transparent text-slate-500 hover:text-[#0A0F1A]'
              }`}
            >
              {t === 'orders' ? `My Test-Drive Orders (${orders.length})` : t === 'addresses' ? 'Saved Addresses' : 'Profile'}
            </button>
          ))}
        </div>

        {tab === 'orders' ? (
          loading ? (
            <p className="text-sm text-slate-500 py-8">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
              <Coins className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-display font-bold text-lg text-[#0A0F1A]">
                No doorstep test-drive orders yet
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Pick any car from our showroom, pay only petrol and driver fees in crypto, and
                confirm the order after your test drive.
              </p>
              <button
                type="button"
                onClick={() => navigate('/order')}
                className="px-5 py-2.5 rounded-lg bg-amber-500 text-[#0A0F1A] font-semibold text-sm cursor-pointer"
              >
                Order Your First Test Drive
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const canConfirmAfterDrive =
                  order.orderStatus === 'Arrived for Test Drive' ||
                  order.orderStatus === 'Inspection / Test Drive';
                const canCancel =
                  order.orderStatus === 'Dispatch Requested' ||
                  order.orderStatus === 'Crypto Payment Submitted';
                const needsTxHash =
                  order.cryptoPaymentStatus === 'awaiting_payment' ||
                  order.cryptoPaymentStatus === 'rejected';

                return (
                  <article
                    key={order.id}
                    className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <p className="font-mono-num text-xs text-slate-500">Order {order.id}</p>
                        <h3 className="font-display font-bold text-xl text-[#0A0F1A]">
                          {order.carTitle}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {order.deliveryAddress}
                          {order.deliveryCity ? `, ${order.deliveryCity}` : ''} ({order.distanceKm} km)
                        </p>
                      </div>
                      <div className="flex flex-col sm:items-end gap-1">
                        <OrderStatusText status={order.orderStatus} />
                        <CryptoStatusText status={order.cryptoPaymentStatus} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-xs text-slate-500">
                          {order.carFuelType === 'Electric' ? 'Fuel / Charging Fee' : 'Petrol Fee'}
                        </p>
                        <p className="font-mono-num font-semibold">
                          {order.carFuelType === 'Electric' && order.fuelCostUsd === 0
                            ? '$0 (Waived)'
                            : formatUsd(order.fuelCostUsd)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">
                          {order.carFuelType === 'Electric' ? 'Driver Per-KM Only' : 'Driver Fee'}
                        </p>
                        <p className="font-mono-num font-semibold">{formatUsd(order.driverFeeUsd)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Total Dispatch (Crypto)</p>
                        <p className="font-mono-num font-bold text-amber-700">
                          {formatCryptoAmount(order.cryptoAmount, order.cryptoCurrency)}{' '}
                          {order.cryptoCurrency.replace('_', ' ')} ({formatUsd(order.totalDispatchUsd)})
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Car Price (After Drive)</p>
                        <p className="font-mono-num font-semibold text-[#0A0F1A]">
                          {formatUsd(order.carPriceUsd)}
                        </p>
                        {order.purchasePlan === 'installment' && order.installmentMonths ? (
                          <p className="font-mono-num text-[11px] text-amber-700 font-semibold mt-0.5">
                            {order.installmentMonths} mo &bull; {formatUsd(order.monthlyInstallmentUsd || 0)}/mo
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {(order.txHash || (order.paymentProofUrl && isSafeImageSrc(order.paymentProofUrl))) ? (
                      <div className="flex flex-wrap items-center gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                        {order.txHash ? (
                          <span className="font-mono-num break-all text-slate-700 flex-1 min-w-0">
                            <span className="font-semibold text-[#0A0F1A]">Submitted txHash: </span>
                            {order.txHash}
                          </span>
                        ) : null}
                        {order.paymentProofUrl && isSafeImageSrc(order.paymentProofUrl) ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(order.paymentProofUrl!)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline cursor-pointer shrink-0"
                          >
                            <img
                              src={order.paymentProofUrl}
                              alt="Deposit proof"
                              className="w-8 h-8 rounded object-cover border border-slate-300"
                            />
                            View Proof
                          </button>
                        ) : null}
                      </div>
                    ) : null}

                    {needsTxHash ? (
                      <div className="space-y-2 pt-2">
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <input
                            type="text"
                            value={txDrafts[order.id] || ''}
                            onChange={(e) =>
                              setTxDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder={`Paste ${order.cryptoNetwork} txHash sent to ${order.walletAddress.slice(0, 14)}...`}
                            className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 font-mono-num text-xs"
                          />
                          <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:border-amber-500 text-xs font-semibold text-[#0A0F1A] cursor-pointer shrink-0">
                            <ImagePlus className="w-4 h-4 text-amber-600" />
                            <span>{proofDrafts[order.id] ? 'Screenshot Added' : 'Upload Image'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                void handleProofDraftUpload(order.id, e.target.files?.[0] || null);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => void handleSubmitTxHash(order)}
                            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-xs cursor-pointer"
                          >
                            Submit Crypto txHash
                          </button>
                        </div>
                        {proofDrafts[order.id] && isSafeImageSrc(proofDrafts[order.id]) ? (
                          <div className="flex items-center gap-2 text-xs text-emerald-700">
                            <img
                              src={proofDrafts[order.id]}
                              alt="Pending proof"
                              className="w-10 h-10 rounded object-cover border border-slate-300"
                            />
                            <span>Payment screenshot ready to send.</span>
                            <button
                              type="button"
                              onClick={() =>
                                setProofDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[order.id];
                                  return next;
                                })
                              }
                              className="text-rose-700 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-500">
                        Slot: <strong className="text-slate-700">{order.preferredDate}</strong> at{' '}
                        <strong className="text-slate-700">{order.preferredTime}</strong>
                        {order.assignedDriverName ? ` • Driver: ${order.assignedDriverName}` : ''}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {canConfirmAfterDrive ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleOrderDecision(order, 'Order Confirmed')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Confirm Purchase Order
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleOrderDecision(order, 'Declined After Drive')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs cursor-pointer"
                            >
                              <XCircle className="w-4 h-4" />
                              Decline After Drive
                            </button>
                          </>
                        ) : null}
                        {canCancel ? (
                          <button
                            type="button"
                            onClick={() => void handleOrderDecision(order, 'Cancelled')}
                            className="px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold text-xs cursor-pointer"
                          >
                            Cancel Request
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : null}

        {tab === 'addresses' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              {(profile?.savedAddresses || []).length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-sm text-slate-500 text-center">
                  No saved delivery addresses yet.
                </div>
              ) : (
                (profile?.savedAddresses || []).map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#0A0F1A]">{addr.label}</p>
                      <p className="text-xs text-slate-600">
                        {addr.street}, {addr.city} ({addr.distanceKm} km)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveAddress(addr.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Delete address"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-3.5"
            >
              <h3 className="font-display font-bold text-base text-[#0A0F1A] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-amber-600" />
                Save Delivery Address
              </h3>
              <input
                type="text"
                required
                placeholder="Label (Home, Office)"
                value={newAddrLabel}
                onChange={(e) => setNewAddrLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Street address"
                value={newAddrStreet}
                onChange={(e) => setNewAddrStreet(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={newAddrCity}
                  onChange={(e) => setNewAddrCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={newAddrDist}
                  onChange={(e) => setNewAddrDist(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono-num"
                  placeholder="Distance km"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#0A0F1A] text-white font-semibold text-sm cursor-pointer"
              >
                Save Address
              </button>
            </form>
          </div>
        ) : null}

        {tab === 'profile' ? (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-lg bg-white rounded-xl border border-slate-200 p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-[#0A0F1A]">Buyer Profile</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user.email || ''}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm cursor-pointer"
            >
              Update Profile
            </button>
          </form>
        ) : null}
      </div>

      {previewImage && isSafeImageSrc(previewImage) ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white rounded-2xl p-4 max-w-2xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-display font-bold text-sm text-[#0A0F1A]">
                Deposit Proof Screenshot
              </p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewImage}
              alt="Deposit proof full preview"
              className="w-full max-h-[75vh] object-contain rounded-xl bg-slate-50"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};

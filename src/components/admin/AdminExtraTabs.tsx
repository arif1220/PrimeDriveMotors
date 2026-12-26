import React, { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, MessageSquare, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../firebase/config';
import type {
  AdminRecord,
  ChatMessage,
  DriverMember,
  ReviewItem,
  ShowroomSettings,
  SupportChat,
  UserProfile,
} from '../../types/models';
import { useApp } from '../../contexts/AppContext';
import { ALLOWED_CRYPTO_CODES, DEFAULT_CRYPTO_WALLETS, DEFAULT_REVIEWS } from '../../data/catalog';
import { makeSafeId } from '../../utils/businessRules';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../../utils/imageUpload';

/** Real-time Admin-Panel-Only Customer Support Chat Inbox */
export const AdminSupportChatTab: React.FC = () => {
  const { user, profile, pushToast } = useApp();
  const [threads, setThreads] = useState<SupportChat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'supportChats'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as SupportChat)
          .sort((a, b) => (b.unreadForAdmin || 0) - (a.unreadForAdmin || 0));
        setThreads(list);
        if (!activeChatId && list.length > 0) {
          setActiveChatId(list[0].id);
        }
      },
      () => {
        // Admin auth required
      },
    );
    return () => unsub();
  }, [activeChatId]);

  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'supportChats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      () => {
        setMessages([]);
      },
    );
    return () => unsub();
  }, [activeChatId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeThread = threads.find((t) => t.id === activeChatId) || null;

  const handleSelectThread = async (chatId: string) => {
    setActiveChatId(chatId);
    try {
      await updateDoc(doc(db, 'supportChats', chatId), {
        unreadForAdmin: 0,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Quietly ignore
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeChatId || !reply.trim()) return;
    setSending(true);
    try {
      const text = reply.trim().slice(0, 2000);
      const msgId = makeSafeId('adm_msg');
      await setDoc(doc(db, 'supportChats', activeChatId, 'messages', msgId), {
        id: msgId,
        chatId: activeChatId,
        senderUid: user.uid,
        senderName: profile?.displayName || user.email || 'Admin',
        senderRole: 'admin',
        text,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'supportChats', activeChatId), {
        lastMessageText: text.slice(0, 500),
        lastSenderRole: 'admin',
        unreadForAdmin: 0,
        unreadForCustomer: increment(1),
        updatedAt: serverTimestamp(),
      });
      setReply('');
    } catch {
      pushToast('Failed to send Admin reply.', 'error');
    } finally {
      setSending(false);
    }
  };

  const toggleThreadStatus = async (thread: SupportChat) => {
    try {
      await updateDoc(doc(db, 'supportChats', thread.id), {
        status: thread.status === 'open' ? 'closed' : 'open',
        updatedAt: serverTimestamp(),
      });
      pushToast(`Chat marked ${thread.status === 'open' ? 'closed' : 'open'}.`, 'success');
    } catch {
      pushToast('Could not update chat status.', 'error');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
      <div className="lg:col-span-4 border-r border-slate-200 bg-slate-50 flex flex-col">
        <div className="p-4 border-b border-slate-200">
          <h3 className="font-display font-bold text-sm text-[#0A0F1A]">
            Live Customer Threads ({threads.length})
          </h3>
          <p className="text-[11px] text-slate-500">All customer support is controlled here.</p>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {threads.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">No customer chat threads yet.</p>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => void handleSelectThread(t.id)}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  t.id === activeChatId ? 'bg-amber-50' : 'hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm text-[#0A0F1A] truncate">{t.customerName}</p>
                  {t.unreadForAdmin > 0 ? (
                    <span className="font-mono-num text-[11px] font-bold bg-amber-500 text-[#0A0F1A] px-1.5 py-0.5 rounded">
                      {t.unreadForAdmin}
                    </span>
                  ) : (
                    <span className="text-[10px] uppercase font-semibold text-slate-400">
                      {t.status}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">{t.subject}</p>
                <p className="text-xs text-slate-600 truncate mt-1">{t.lastMessageText}</p>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="lg:col-span-8 flex flex-col">
        {!activeThread ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
            <MessageSquare className="w-10 h-10 mb-2 text-slate-300" />
            <p className="text-sm">Select a customer thread to reply live.</p>
          </div>
        ) : (
          <>
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
              <div>
                <p className="font-display font-bold text-sm text-[#0A0F1A]">
                  {activeThread.customerName} ({activeThread.customerEmail})
                </p>
                <p className="text-xs text-slate-500">{activeThread.subject}</p>
              </div>
              <button
                type="button"
                onClick={() => void toggleThreadStatus(activeThread)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                {activeThread.status === 'open' ? 'Close Thread' : 'Reopen Thread'}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F8FAFC] max-h-[420px]">
              {messages.map((m) => {
                const isAdm = m.senderRole === 'admin';
                return (
                  <div key={m.id} className={`flex ${isAdm ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                        isAdm
                          ? 'bg-[#0A0F1A] text-white'
                          : 'bg-white border border-slate-200 text-[#0A0F1A]'
                      }`}
                    >
                      <p className={`text-[10px] font-semibold uppercase mb-0.5 ${isAdm ? 'text-amber-300' : 'text-slate-500'}`}>
                        {isAdm ? 'Admin (You)' : m.senderName}
                      </p>
                      <p className="whitespace-pre-wrap break-words">{m.text}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <form onSubmit={handleSendReply} className="p-4 border-t border-slate-200 flex gap-2">
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write Admin reply..."
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Reply
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

/** Admin Crypto Wallets + Petrol/Driver Formula Settings */
export const AdminPricingAndWalletsTab: React.FC = () => {
  const { showroomSettings, refreshSettings, pushToast } = useApp();
  const [draft, setDraft] = useState<ShowroomSettings>(showroomSettings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(showroomSettings);
  }, [showroomSettings]);

  const handleWalletChange = (idx: number, field: string, value: string | number | boolean | undefined) => {
    setDraft((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w, i) => (i === idx ? { ...w, [field]: value } : w)),
    }));
  };

  const handleWalletQrUpload = async (idx: number, file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 480,
        quality: 0.85,
      });
      handleWalletChange(idx, 'qrImageUrl', dataUrl);
      pushToast('Deposit image ready. Click Save to publish.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not process image.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanWallets = ALLOWED_CRYPTO_CODES.map((code) => {
        const fallback = DEFAULT_CRYPTO_WALLETS.find((w) => w.code === code)!;
        const found = draft.wallets.find((w) => w.code === code) || fallback;
        const base = {
          code: found.code,
          symbol: found.symbol,
          label: found.label,
          network: found.network,
          walletAddress: found.walletAddress.trim(),
          usdPerUnit: found.usdPerUnit > 0 ? found.usdPerUnit : fallback.usdPerUnit,
          enabled: found.enabled,
          confirmationsNote: found.confirmationsNote,
        };
        return found.qrImageUrl && isSafeImageSrc(found.qrImageUrl)
          ? { ...base, qrImageUrl: found.qrImageUrl }
          : base;
      });
      await setDoc(doc(db, 'showroomSettings', 'default'), {
        ...draft,
        id: 'default',
        wallets: cleanWallets,
        updatedAt: serverTimestamp(),
      });
      await refreshSettings();
      pushToast('Showroom fuel pricing & crypto wallets saved.', 'success');
    } catch {
      pushToast('Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
          Distance-Based Petrol &amp; Driver Pricing Formula
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Petrol Price ($ / Liter)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.1"
              value={draft.petrolPricePerLiterUsd}
              onChange={(e) => setDraft({ ...draft, petrolPricePerLiterUsd: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              EV Energy Rate ($ / kWh eq.)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.05"
              value={draft.electricRatePerUnitUsd}
              onChange={(e) => setDraft({ ...draft, electricRatePerUnitUsd: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Base Driver Fee ($)
            </label>
            <input
              type="number"
              step="1"
              min="0"
              value={draft.baseDriverFeeUsd}
              onChange={(e) => setDraft({ ...draft, baseDriverFeeUsd: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Driver Rate ($ / km — used for EVs)
            </label>
            <input
              type="number"
              step="0.05"
              min="0"
              value={draft.driverRatePerKmUsd}
              onChange={(e) => setDraft({ ...draft, driverRatePerKmUsd: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Distance Ref (km) — Unlimited Allowed
            </label>
            <input
              type="number"
              min={1}
              value={draft.maxDeliveryDistanceKm}
              onChange={(e) => setDraft({ ...draft, maxDeliveryDistanceKm: Math.max(1, Number(e.target.value) || 1) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
          <label className="flex items-center gap-2 pt-6 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.roundTripFuel}
              onChange={(e) => setDraft({ ...draft, roundTripFuel: e.target.checked })}
              className="accent-amber-500"
            />
            Bill round-trip fuel (2x distance)
          </label>
          <label className="flex items-center gap-2 pt-6 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.walletsConfigured}
              onChange={(e) => setDraft({ ...draft, walletsConfigured: e.target.checked })}
              className="accent-amber-500"
            />
            Mark live crypto wallets configured
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Installment Annual Rate (% APR / Markup for 12–48 mo)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={60}
              value={draft.installmentAnnualRatePct ?? 0}
              onChange={(e) => setDraft({ ...draft, installmentAnnualRatePct: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Minimum Down Payment (%)
            </label>
            <input
              type="number"
              step="5"
              min={0}
              max={90}
              value={draft.minDownPaymentPct ?? 20}
              onChange={(e) => setDraft({ ...draft, minDownPaymentPct: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Telegram Channel / Support Link (shown on floating Telegram button &amp; footer)
            </label>
            <input
              type="url"
              placeholder="https://t.me/YourChannelOrUsername"
              value={draft.telegramUrl ?? ''}
              onChange={(e) => setDraft({ ...draft, telegramUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
              Crypto Deposit Wallets — USDT, BTC &amp; ETH (Public Addresses Only)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a QR code or deposit image for each wallet so buyers can scan and pay directly.
            </p>
          </div>
          <span className="text-xs text-rose-700 font-semibold">Never enter private keys</span>
        </div>

        <div className="space-y-3">
          {draft.wallets.map((w, idx) => (
            <div
              key={w.code}
              className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 items-center text-sm"
            >
              <div className="lg:col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={w.enabled}
                  onChange={(e) => handleWalletChange(idx, 'enabled', e.target.checked)}
                  className="accent-amber-500"
                />
                <div>
                  <p className="font-mono-num font-bold text-[#0A0F1A]">{w.symbol}</p>
                  <p className="text-[11px] text-slate-500">{w.network}</p>
                </div>
              </div>
              <div className="lg:col-span-6">
                <input
                  type="text"
                  value={w.walletAddress}
                  onChange={(e) => handleWalletChange(idx, 'walletAddress', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono-num text-xs"
                  aria-label={`${w.label} address`}
                  placeholder={`Enter ${w.label} public deposit address`}
                />
              </div>
              <div className="lg:col-span-4 flex items-center justify-start lg:justify-end gap-2.5">
                {w.qrImageUrl && isSafeImageSrc(w.qrImageUrl) ? (
                  <div className="flex items-center gap-2">
                    <img
                      src={w.qrImageUrl}
                      alt={`${w.symbol} deposit QR`}
                      className="w-11 h-11 rounded-lg border border-slate-300 bg-white object-contain p-0.5"
                    />
                    <button
                      type="button"
                      onClick={() => handleWalletChange(idx, 'qrImageUrl', undefined)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                ) : null}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:border-amber-500 text-xs font-semibold text-[#0A0F1A] cursor-pointer shrink-0">
                  <ImagePlus className="w-4 h-4 text-amber-600" />
                  <span>{w.qrImageUrl ? 'Change Image' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      void handleWalletQrUpload(idx, e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A0F1A] font-bold text-sm cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Pricing & Crypto Wallets'}
        </button>
      </div>
    </form>
  );
};

/** Admin Users, Drivers, Admins & Review Moderation */
export const AdminPeopleAndReviewsTab: React.FC = () => {
  const { pushToast } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [drivers, setDrivers] = useState<DriverMember[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [driverEmail, setDriverEmail] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverUid, setDriverUid] = useState('');

  const loadAll = async () => {
    try {
      const [uSnap, dSnap, aSnap, rSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'drivers'), limit(50))),
        getDocs(query(collection(db, 'admins'), limit(50))),
        getDocs(query(collection(db, 'reviews'), limit(100))),
      ]);
      setUsers(uSnap.docs.map((d) => d.data() as UserProfile));
      setDrivers(dSnap.docs.map((d) => d.data() as DriverMember));
      setAdmins(aSnap.docs.map((d) => d.data() as AdminRecord));
      setReviews(rSnap.docs.map((d) => d.data() as ReviewItem));
    } catch {
      // Quietly ignore
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = driverUid.trim() || makeSafeId('drv');
    try {
      await setDoc(doc(db, 'drivers', uid), {
        uid,
        email: driverEmail.trim(),
        displayName: driverName.trim(),
        active: true,
        createdAt: serverTimestamp(),
      });
      setDriverUid('');
      setDriverEmail('');
      setDriverName('');
      pushToast('Driver added.', 'success');
      await loadAll();
    } catch {
      pushToast('Could not add driver.', 'error');
    }
  };

  const handleApproveReview = async (rev: ReviewItem, approved: boolean) => {
    try {
      await updateDoc(doc(db, 'reviews', rev.id), { approved });
      pushToast(approved ? 'Review approved.' : 'Review hidden.', 'success');
      await loadAll();
    } catch {
      pushToast('Could not update review.', 'error');
    }
  };

  const handleDeleteReview = async (rev: ReviewItem) => {
    try {
      await deleteDoc(doc(db, 'reviews', rev.id));
      pushToast('Review removed.', 'info');
      await loadAll();
    } catch {
      pushToast('Could not delete review.', 'error');
    }
  };

  const handleSyncSampleReviews = async () => {
    try {
      await Promise.all(
        DEFAULT_REVIEWS.map((rev) =>
          setDoc(doc(db, 'reviews', rev.id), {
            ...rev,
            createdAt: serverTimestamp(),
          }),
        ),
      );
      pushToast(`Synced ${DEFAULT_REVIEWS.length} default reviews to Firestore.`, 'success');
      await loadAll();
    } catch {
      pushToast('Could not sync default reviews.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
            Test-Drive Drivers ({drivers.length})
          </h3>
          <form onSubmit={handleAddDriver} className="space-y-2.5 text-sm">
            <input
              type="text"
              placeholder="Firebase UID (required for driver login)"
              required
              value={driverUid}
              onChange={(e) => setDriverUid(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Driver Name"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="email"
                placeholder="Driver Email"
                required
                value={driverEmail}
                onChange={(e) => setDriverEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0A0F1A] text-white text-xs font-semibold cursor-pointer"
            >
              Add Active Driver
            </button>
          </form>
          <div className="divide-y divide-slate-100 text-sm">
            {drivers.map((d) => (
              <div key={d.uid} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-[#0A0F1A]">{d.displayName}</p>
                  <p className="text-xs text-slate-500">{d.email}</p>
                </div>
                <span className="text-xs font-semibold text-emerald-700">Active</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display font-bold text-lg text-[#0A0F1A] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-600" />
            Admins ({admins.length + 1} incl. bootstrapped) &amp; Buyers ({users.length})
          </h3>
          <div className="text-xs text-slate-600 space-y-2 max-h-56 overflow-y-auto divide-y divide-slate-100">
            {users.map((u) => (
              <div key={u.uid} className="py-2 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-[#0A0F1A]">{u.displayName}</p>
                  <p className="text-slate-500">{u.email}</p>
                </div>
                <span className="font-mono-num uppercase text-[10px] text-slate-500">{u.role}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-lg text-[#0A0F1A]">
            Review Moderation ({reviews.length})
          </h3>
          <button
            type="button"
            onClick={() => void handleSyncSampleReviews()}
            className="px-3.5 py-2 rounded-lg bg-[#0A0F1A] text-amber-400 text-xs font-semibold hover:bg-amber-500 hover:text-[#0A0F1A] transition-colors cursor-pointer"
          >
            Sync {DEFAULT_REVIEWS.length} Default Reviews
          </button>
        </div>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">No buyer reviews synced yet. Click &ldquo;Sync Default Reviews&rdquo; above or wait for buyer submissions.</p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-[#0A0F1A]">
                    {r.customerName} — {r.rating}/5 ({r.carTitle})
                  </p>
                  <p className="text-xs text-slate-600 mt-1">{r.comment}</p>
                  <span className={`text-[11px] font-semibold uppercase ${r.approved ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {r.approved ? 'Approved (Public)' : 'Pending Approval'}
                  </span>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleApproveReview(r, !r.approved)}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                    aria-label="Toggle review approval"
                  >
                    {r.approved ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteReview(r)}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-700 cursor-pointer"
                    aria-label="Delete review"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { CarFront, LogOut, MapPin, Navigation } from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { useApp } from '../contexts/AppContext';
import { db } from '../firebase/config';
import type { OrderStatus, TestDriveOrder } from '../types/models';
import { formatUsd } from '../utils/businessRules';
import { OrderStatusText } from '../components/StatusText';

export const StaffDashboard: React.FC = () => {
  const { user, isDriver, isAdmin, signOutUser, pushToast, navigate } = useApp();
  const [orders, setOrders] = useState<TestDriveOrder[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const loadAssigned = useCallback(async () => {
    if (!user) return;
    try {
      const q = isAdmin
        ? query(collection(db, 'orders'), limit(60))
        : query(collection(db, 'orders'), where('assignedDriverId', '==', user.uid), limit(50));
      const snap = await getDocs(q);
      setOrders(snap.docs.map((d) => d.data() as TestDriveOrder));
    } catch {
      setOrders([]);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    void loadAssigned();
  }, [loadAssigned]);

  if (!user || (!isDriver && !isAdmin)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-[#0A0F1A]">Driver Access Required</h1>
        <p className="text-sm text-slate-600">
          Only verified test-drive delivery drivers assigned by Admin can open this portal.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-lg bg-[#0A0F1A] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Showroom
        </button>
      </div>
    );
  }

  const updateDispatchStatus = async (order: TestDriveOrder, status: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        orderStatus: status,
        driverNotes: (noteDrafts[order.id] ?? order.driverNotes ?? '').slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
      pushToast(`Updated to "${status}".`, 'success');
      await loadAssigned();
    } catch {
      pushToast('Unable to update status.', 'error');
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[82vh] pb-16">
      <section className="bg-[#0A0F1A] text-white py-10 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Test-Drive Driver Portal
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
              Assigned Doorstep Dispatches
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/20 text-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        {orders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <CarFront className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-display font-bold text-lg text-[#0A0F1A]">No deliveries assigned</p>
            <p className="text-sm text-slate-500">
              When Admin assigns a verified crypto test-drive order to you, it will appear here.
            </p>
          </div>
        ) : (
          orders.map((order) => (
            <article key={order.id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-mono-num text-xs text-slate-500">{order.id}</p>
                  <h2 className="font-display font-bold text-lg text-[#0A0F1A]">{order.carTitle}</h2>
                  <p className="text-xs text-slate-600 inline-flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-600" />
                    {order.deliveryAddress} {order.deliveryCity} &bull; {order.distanceKm} km &bull;{' '}
                    Driver Fee {formatUsd(order.driverFeeUsd)}
                  </p>
                </div>
                <OrderStatusText status={order.orderStatus} />
              </div>

              <div className="text-xs text-slate-600">
                Customer: <strong>{order.customerName}</strong> ({order.customerPhone || order.customerEmail})
                &bull; Slot: {order.preferredDate} at {order.preferredTime}
              </div>

              <input
                type="text"
                value={noteDrafts[order.id] ?? order.driverNotes ?? ''}
                onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))}
                placeholder="Driver dispatch notes (arrival condition, fuel gauge, test-drive mileage)"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />

              <div className="flex flex-wrap gap-2">
                {order.orderStatus === 'Driver Dispatched' ? (
                  <button
                    type="button"
                    onClick={() => void updateDispatchStatus(order, 'Arrived for Test Drive')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A0F1A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Mark Arrived for Test Drive
                  </button>
                ) : null}
                {order.orderStatus === 'Arrived for Test Drive' ? (
                  <button
                    type="button"
                    onClick={() => void updateDispatchStatus(order, 'Inspection / Test Drive')}
                    className="px-4 py-2 rounded-lg bg-amber-500 text-[#0A0F1A] text-xs font-bold cursor-pointer"
                  >
                    Start Inspection / Test Drive
                  </button>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};

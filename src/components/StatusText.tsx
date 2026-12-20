import React from 'react';
import type { CryptoPaymentStatus, OrderStatus, StockStatus } from '../types/models';

const ORDER_STATUS_TONES: Record<OrderStatus, string> = {
  'Dispatch Requested': 'text-slate-700',
  'Crypto Payment Submitted': 'text-amber-700',
  'Payment Verified': 'text-emerald-700',
  'Driver Dispatched': 'text-sky-700',
  'Arrived for Test Drive': 'text-indigo-700',
  'Inspection / Test Drive': 'text-amber-700',
  'Order Confirmed': 'text-emerald-800',
  'Declined After Drive': 'text-slate-600',
  Cancelled: 'text-rose-700',
};

const CRYPTO_STATUS_LABELS: Record<CryptoPaymentStatus, { label: string; tone: string }> = {
  awaiting_payment: { label: 'Awaiting Crypto', tone: 'text-slate-600' },
  submitted: { label: 'TxHash Submitted', tone: 'text-amber-700' },
  verified: { label: 'Verified by Admin', tone: 'text-emerald-700' },
  rejected: { label: 'Rejected — Resubmit', tone: 'text-rose-700' },
};

const STOCK_STATUS_LABELS: Record<StockStatus, { label: string; tone: string }> = {
  available: { label: 'Available', tone: 'text-emerald-700' },
  reserved: { label: 'Reserved', tone: 'text-amber-700' },
  sold: { label: 'Sold', tone: 'text-slate-500' },
};

export const OrderStatusText: React.FC<{ status: OrderStatus; className?: string }> = ({
  status,
  className = '',
}) => (
  <span className={`font-semibold text-xs tracking-wide uppercase ${ORDER_STATUS_TONES[status] || 'text-slate-700'} ${className}`}>
    {status}
  </span>
);

export const CryptoStatusText: React.FC<{ status: CryptoPaymentStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const info = CRYPTO_STATUS_LABELS[status] || { label: status, tone: 'text-slate-700' };
  return (
    <span className={`font-semibold text-xs tracking-wide uppercase ${info.tone} ${className}`}>
      {info.label}
    </span>
  );
};

export const StockStatusText: React.FC<{ status: StockStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const info = STOCK_STATUS_LABELS[status] || { label: status, tone: 'text-slate-600' };
  return (
    <span className={`font-semibold text-xs tracking-wide uppercase ${info.tone} ${className}`}>
      {info.label}
    </span>
  );
};

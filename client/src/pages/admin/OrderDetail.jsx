import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import StatusBadge from '../../components/orders/StatusBadge.jsx';
import InvoiceButton from '../../components/orders/InvoiceButton.jsx';

// Admin-only page to view an order and change its status, the actions available depend on the current status
const ACTIONS = {
  placed: [['packed', 'Mark as packed']],
  packed: [['shipped', 'Mark as shipped']],
  shipped: [['delivered', 'Mark as delivered']],
  return_requested: [['returned', 'Approve return & refund'], ['delivered', 'Reject return']],
};

export default function AdminOrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/admin/orders/${id}`).then((r) => setOrder(r.data.order)).catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (status, label) => {
    if (!window.confirm(`${label}?`)) return;
    setBusy(true); setError('');
    try { await api.patch(`/admin/orders/${id}/status`, { status }); await load(); }
    catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  if (!order) return error ? <p role="alert" className="text-red-600">{error}</p> : <div className="h-64 animate-pulse rounded-xl bg-gray-200" />;
  const actions = ACTIONS[order.status] || [];

  return (
    <div className="max-w-3xl">
      <Link to="/admin/orders" className="text-sm text-gray-500 hover:text-brand-600">← Orders</Link>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">Order #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="text-sm text-gray-500">{formatDate(order.created_at)} · Invoice {order.invoice_number || '—'} · Payment: {order.payment_status}</p>
      <div className="mt-3"><InvoiceButton order={order} admin /></div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {actions.map(([status, label], i) => (
            <button key={status + label} disabled={busy} onClick={() => change(status, label)} className={i === 0 ? 'btn-primary' : 'btn-outline'}>{label}</button>
          ))}
        </div>
      )}

      {(order.cancel_reason || order.return_reason) && (
        <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
          {order.cancel_reason && <><b>Cancel reason:</b> {order.cancel_reason}</>}
          {order.return_reason && <><b>Return reason:</b> {order.return_reason}</>}
        </p>
      )}

      <section className="mt-4 rounded-xl border border-gray-200 bg-white text-sm">
        <ul className="divide-y divide-gray-100">
          {order.items.map((i) => (
            <li key={i.sku} className="flex justify-between gap-3 p-4">
              <span><b>{i.product_name}</b><br /><span className="text-gray-500">{i.sku} · {formatPrice(i.price)} × {i.quantity}</span></span>
              <b>{formatPrice(i.price * i.quantity)}</b>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-gray-200 p-4">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between text-brand-700"><dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt><dd>-{formatPrice(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping_fee === 0 ? 'Free' : formatPrice(order.shipping_fee)}</dd></div>
          <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
      </section>

      <section className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-4"><p className="font-bold">Customer</p><p>{order.customer}</p><p className="text-gray-500">{order.email}</p></div>
        <div className="rounded-xl border border-gray-200 bg-white p-4"><p className="font-bold">Ship to</p><p>{order.ship_name} · {order.ship_phone}</p><p className="text-gray-600">{order.ship_address}</p></div>
      </section>
    </div>
  );
}
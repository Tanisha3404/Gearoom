import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import StatusBadge from '../../components/orders/StatusBadge.jsx';
import InvoiceButton from '../../components/orders/InvoiceButton.jsx';

const STEPS = [
  ['placed', 'Order placed'],
  ['packed', 'Packed'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
];

function Timeline({ status }) {
  const current = STEPS.findIndex(([s]) => s === status);
  return (
    <ol className="flex items-start justify-between gap-2" aria-label="Order progress">
      {STEPS.map(([key, text], i) => {
        const done = i <= current;
        return (
          <li key={key} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={`h-1 flex-1 ${i === 0 ? 'invisible' : done ? 'bg-brand-600' : 'bg-gray-200'}`} />
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-500'}`}>{done ? '✓' : i + 1}</span>
              <span className={`h-1 flex-1 ${i === STEPS.length - 1 ? 'invisible' : i < current ? 'bg-brand-600' : 'bg-gray-200'}`} />
            </div>
            <span className={`mt-1 text-xs font-semibold ${done ? 'text-gray-900' : 'text-gray-400'}`}>{text}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [panel, setPanel] = useState(null); // 'cancel' | 'return'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setOrder(null); setError(''); setNotFound(false);
    api.get(`/orders/${id}`)
      .then((r) => setOrder(r.data.order))
      .catch((err) => { setError(getErrorMessage(err)); setNotFound(err.response?.status === 404); });
  }, [id]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setActionError('');
    try {
      const r = await api.post(`/orders/${id}/${panel}`, { reason });
      setOrder(r.data.order);
      setPanel(null); setReason('');
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally { setBusy(false); }
  };

  if (notFound || error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold">{notFound ? 'Order not found' : 'Something went wrong'}</h1>
        <p className="mt-2 text-gray-600">{notFound ? "We couldn't find this order in your account." : error}</p>
        <Link to="/orders" className="btn-primary mt-6">Back to my orders</Link>
      </div>
    );
  }
  if (!order) {
    return <div className="mx-auto max-w-3xl animate-pulse space-y-4 px-4 py-10"><div className="h-8 w-1/2 rounded bg-gray-200" /><div className="h-20 rounded-xl bg-gray-200" /><div className="h-48 rounded-xl bg-gray-200" /></div>;
  }

  const cancelled = order.status === 'cancelled';
  const inReturn = ['return_requested', 'returned'].includes(order.status);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link to="/orders" className="text-sm text-gray-500 hover:text-brand-600">← My orders</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">Order #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="text-sm text-gray-500">Placed on {formatDate(order.created_at)}{order.invoice_number && <> · Invoice {order.invoice_number}</>}</p>
      <div className="mt-3"><InvoiceButton order={order} /></div>

      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        {cancelled ? (
          <div>
            <p className="font-bold text-red-700">This order was cancelled</p>
            {order.cancel_reason && <p className="text-sm text-gray-600">Reason: {order.cancel_reason}</p>}
            <p className="mt-1 text-sm text-gray-600">A refund of {formatPrice(order.total)} has been started. It usually reaches you in 5-7 working days.</p>
          </div>
        ) : inReturn ? (
          <div>
            <p className="font-bold text-purple-800">{order.status === 'returned' ? 'This order was returned' : 'Return requested'}</p>
            {order.return_reason && <p className="text-sm text-gray-600">Reason: {order.return_reason}</p>}
            {order.status === 'return_requested' && <p className="mt-1 text-sm text-gray-600">Our team will review your request and contact you.</p>}
          </div>
        ) : (
          <Timeline status={order.status} />
        )}
      </section>

      <section className="mt-4 rounded-xl border border-gray-200 bg-white">
        <ul className="divide-y divide-gray-200">
          {order.items.map((i) => (
            <li key={`${i.product_id}-${i.sku}`} className="flex items-center gap-3 p-4 text-sm">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded bg-white">{i.image && <img src={i.image} alt="" className="h-full w-full object-contain" />}</div>
              <div className="flex-1">
                {i.slug ? <Link to={`/products/${i.slug}`} className="font-bold hover:text-brand-600">{i.product_name}</Link> : <p className="font-bold">{i.product_name}</p>}
                <p className="text-gray-500">{formatPrice(i.price)} × {i.quantity}</p>
                {order.status === 'delivered' && i.slug && <Link to={`/products/${i.slug}#reviews`} className="text-xs font-semibold text-brand-700 underline">Write a review</Link>}
              </div>
              <span className="font-semibold">{formatPrice(i.price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-gray-200 p-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between"><dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt><dd>-{formatPrice(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping_fee === 0 ? 'Free' : formatPrice(order.shipping_fee)}</dd></div>
          <div className="flex justify-between text-base font-extrabold"><dt>{cancelled ? 'Refunded' : 'Total paid'}</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
      </section>

      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-sm">
        <p className="font-bold">Delivering to</p>
        <p className="mt-1">{order.ship_name} · {order.ship_phone}</p>
        <p className="text-gray-600">{order.ship_address}</p>
      </section>

      {(order.can_cancel || order.can_return) && (
        <section className="mt-6">
          {!panel && (
            <div>
              {order.can_cancel && <button className="btn-outline" onClick={() => setPanel('cancel')}>Cancel order</button>}
              {order.can_return && (
                <>
                  <button className="btn-outline" onClick={() => setPanel('return')}>Request a return</button>
                  <p className="mt-1 text-xs text-gray-500">Returns are accepted until {formatDate(order.return_deadline)}.</p>
                </>
              )}
            </div>
          )}
          {panel && (
            <form onSubmit={submit} className="rounded-xl border border-gray-200 bg-white p-4">
              <h2 className="font-bold">{panel === 'cancel' ? 'Cancel this order?' : 'Request a return'}</h2>
              {panel === 'cancel' && <p className="text-sm text-gray-600">Your full payment of {formatPrice(order.total)} will be refunded.</p>}
              <label className="mt-3 block text-sm font-semibold" htmlFor="reason">{panel === 'cancel' ? 'Reason (optional)' : 'Why are you returning it?'}</label>
              <textarea id="reason" className="input mt-1 min-h-20" maxLength={500} required={panel === 'return'} value={reason} onChange={(e) => setReason(e.target.value)} />
              {actionError && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{actionError}</p>}
              <div className="mt-3 flex gap-3">
                <button className="btn-primary" disabled={busy}>{busy ? 'Please wait…' : panel === 'cancel' ? 'Yes, cancel order' : 'Submit return request'}</button>
                <button type="button" className="btn-outline" onClick={() => { setPanel(null); setActionError(''); }}>Go back</button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
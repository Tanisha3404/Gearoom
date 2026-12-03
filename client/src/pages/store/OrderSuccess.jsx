import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import api from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function OrderSuccess() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const payment = useLocation().state?.payment; 
  const demo = params.get('demo') === '1';
  const { refresh } = useCart();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError('');
    setNotFound(false);
    const request = payment
      ? api.post(`/orders/${id}/confirm`, {
          razorpay_order_id: payment.razorpay_order_id,
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_signature: payment.razorpay_signature,
        })
      : demo
        ? api.post(`/orders/${id}/confirm`, { demo: true })
        : api.get(`/orders/${id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, payment?.razorpay_payment_id, demo, attempt]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold">Order not found</h1>
        <p className="mt-2 text-gray-600">We couldn't find this order in your account.</p>
        <Link to="/products" className="btn-primary mt-6">Continue shopping</Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold">We couldn't confirm your payment</h1>
        <p className="mt-2 text-gray-600">{error}</p>
        <p className="mt-1 text-sm text-gray-500">If money was taken, don't worry: it will show up here shortly.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button className="btn-primary" onClick={() => setAttempt((n) => n + 1)}>Check again</button>
          <Link to="/cart" className="btn-outline">Back to cart</Link>
        </div>
      </div>
    );
  }

  if (!order) {
    return <div className="mx-auto max-w-2xl animate-pulse space-y-4 px-4 py-16"><div className="mx-auto h-16 w-16 rounded-full bg-gray-200" /><div className="h-6 rounded bg-gray-200" /><div className="h-40 rounded-xl bg-gray-200" /></div>;
  }

  const paid = order.payment_status === 'paid';

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl text-white ${paid ? 'bg-brand-600' : 'bg-accent'}`}>{paid ? '✓' : '…'}</div>
        <h1 className="mt-4 text-3xl font-extrabold">{paid ? 'Thank you! Your order is confirmed' : 'Payment pending'}</h1>
        <p className="mt-1 text-gray-600">
          Order #{order.id}{order.invoice_number && <> · Invoice {order.invoice_number}</>} · {formatDate(order.created_at)}
        </p>
      </div>

      <div className="mt-8 rounded-xl border border-gray-200 bg-white">
        <ul className="divide-y divide-gray-200">
          {order.items.map((i) => (
            <li key={`${i.product_id}-${i.sku}`} className="flex items-center gap-3 p-4 text-sm">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded bg-white">{i.image && <img src={i.image} alt="" className="h-full w-full object-contain" />}</div>
              <div className="flex-1">
                <p className="font-bold">{i.product_name}</p>
                <p className="text-gray-500">{formatPrice(i.price)} × {i.quantity}</p>
              </div>
              <span className="font-semibold">{formatPrice(i.price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-gray-200 p-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between text-brand-700"><dt>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt><dd>-{formatPrice(order.discount)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping_fee === 0 ? 'Free' : formatPrice(order.shipping_fee)}</dd></div>
          <div className="flex justify-between text-base font-extrabold"><dt>Total paid</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
      </div>

      <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-sm">
        <p className="font-bold">Delivering to</p>
        <p className="mt-1">{order.ship_name} · {order.ship_phone}</p>
        <p className="text-gray-600">{order.ship_address}</p>
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/products" className="btn-primary">Continue shopping</Link>
        <Link to={`/orders/${order.id}`} className="btn-outline">View order details</Link>
        <Link to="/orders" className="btn-outline">My orders</Link>
      </div>
    </div>
  );
}
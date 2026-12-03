import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function Cart() {
  const { user } = useAuth();
  const { cart, loading, updateItem, removeItem } = useCart();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const run = async (productId, action) => {
    setError('');
    setBusyId(productId);
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold">Your cart</h1>
        <p className="mt-2 text-gray-600">Please log in to see the parts in your cart.</p>
        <Link to="/login" state={{ from: { pathname: '/cart' } }} className="btn-primary mt-6">Log in</Link>
      </div>
    );
  }

  if (loading && cart.items.length === 0) {
    return <div className="mx-auto max-w-5xl animate-pulse space-y-4 px-4 py-10"><div className="h-28 rounded-xl bg-gray-200" /><div className="h-28 rounded-xl bg-gray-200" /></div>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold">Your cart is empty</h1>
        <p className="mt-2 text-gray-600">Find the right parts for your ride and add them here.</p>
        <Link to="/products" className="btn-primary mt-6">Browse parts</Link>
      </div>
    );
  }

  const blocked = cart.items.some((i) => !i.available);
  const toFree = Math.max(cart.freeShippingAbove - cart.subtotal, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Your cart <span className="text-lg font-semibold text-gray-500">({cart.count} {cart.count === 1 ? 'item' : 'items'})</span></h1>

      {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <ul className="space-y-4">
          {cart.items.map((i) => (
            <li key={i.productId} className="flex gap-4 rounded-xl border border-gray-200 bg-white p-4">
              <Link to={`/products/${i.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-white">
                {i.image && <img src={i.image} alt={i.name} className="h-full w-full object-contain" />}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <Link to={`/products/${i.slug}`} className="font-bold leading-snug hover:text-brand-600">{i.name}</Link>
                <p className="text-sm text-gray-500">{formatPrice(i.price)} each</p>
                {!i.available && (
                  <p className="mt-1 text-sm font-semibold text-red-600">
                    {i.stock > 0 ? `Only ${i.stock} left - please lower the quantity` : 'Out of stock - please remove it'}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="inline-flex items-center rounded-lg border border-gray-300">
                    <button className="px-3 py-1 text-lg disabled:opacity-40" aria-label="Decrease quantity"
                            disabled={busyId === i.productId || i.quantity <= 1}
                            onClick={() => run(i.productId, () => updateItem(i.productId, i.quantity - 1))}>−</button>
                    <span className="min-w-8 text-center font-semibold" aria-live="polite">{i.quantity}</span>
                    <button className="px-3 py-1 text-lg disabled:opacity-40" aria-label="Increase quantity"
                            disabled={busyId === i.productId || i.quantity >= Math.min(10, i.stock)}
                            onClick={() => run(i.productId, () => updateItem(i.productId, i.quantity + 1))}>+</button>
                  </div>
                  <span className="font-extrabold">{formatPrice(i.lineTotal)}</span>
                  <button className="text-sm font-semibold text-red-600 hover:underline" disabled={busyId === i.productId}
                          onClick={() => run(i.productId, () => removeItem(i.productId))}>Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-xl border border-gray-200 bg-white p-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(cart.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Shipping</dt><dd>{cart.shipping === 0 ? <span className="font-semibold text-brand-700">Free</span> : formatPrice(cart.shipping)}</dd></div>
            <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-extrabold"><dt>Total</dt><dd>{formatPrice(cart.total)}</dd></div>
          </dl>
          {toFree > 0 && <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">Add {formatPrice(toFree)} more for free shipping.</p>}

          <button className="btn-primary mt-5 w-full" disabled={blocked} onClick={() => navigate('/checkout')}>Proceed to checkout</button>
          {blocked && <p className="mt-2 text-xs text-red-600">Fix the items marked above to continue.</p>}
          <Link to="/products" className="mt-3 block text-center text-sm font-semibold text-brand-700 hover:underline">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
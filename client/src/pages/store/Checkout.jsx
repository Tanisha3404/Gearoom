import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import { formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import { loadScript } from '../../utils/loadScript.js';

const EMPTY_FORM = { full_name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };

export default function Checkout() {
  const { cart, loading: cartLoading } = useCart();
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState(null);
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null); // { code, discount, total } once applied
  const [couponMsg, setCouponMsg] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  useEffect(() => {
    api
      .get('/addresses')
      .then((r) => {
        setAddresses(r.data.addresses);
        setSelected(r.data.addresses.find((a) => a.is_default)?.id ?? r.data.addresses[0]?.id ?? null);
        if (r.data.addresses.length === 0) setAdding(true);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const saveAddress = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const { data } = await api.post('/addresses', form);
      setAddresses((list) => [data.address, ...(list || [])]);
      setSelected(data.address.id);
      setForm(EMPTY_FORM);
      setAdding(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const removeAddress = async (id) => {
    setError('');
    try {
      await api.delete(`/addresses/${id}`);
      const { data } = await api.get('/addresses');
      setAddresses(data.addresses);
      if (selected === id) setSelected(data.addresses[0]?.id ?? null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const applyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponBusy(true); setCouponMsg('');
    try {
      const { data } = await api.post('/coupons/validate', { code: couponInput });
      setCoupon(data);
      setCouponInput('');
    } catch (err) {
      setCoupon(null);
      setCouponMsg(getErrorMessage(err));
    } finally { setCouponBusy(false); }
  };

  const removeCoupon = () => { setCoupon(null); setCouponMsg(''); };

  const pay = async () => {
    setError('');
    setPaying(true);
    try {
      const { data } = await api.post('/orders/checkout', { addressId: selected, couponCode: coupon?.code });

      // development without Razorpay keys: the server returns the demo success page
      if (data.mode === 'demo') {
        window.location.href = data.url;
        return;
      }

      // open Razorpay's payment popup
      await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      const popup = new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        order_id: data.razorpay.orderId,
        name: 'Gearoom',
        description: `Order #${data.orderId}`,
        prefill: data.prefill,
        theme: { color: '#168a47' },
        // payment done: the success page sends the proof to our server, which verifies it
        handler: (response) => navigate(`/order-success/${data.orderId}`, { state: { payment: response }, replace: true }),
        modal: { ondismiss: () => setPaying(false) }, // user closed the popup
      });
      popup.on('payment.failed', (r) => {
        setError(r.error?.description || 'The payment failed. Please try again.');
        setPaying(false);
      });
      popup.open();
    } catch (err) {
      setError(getErrorMessage(err));
      setPaying(false);
    }
  };


  if (cartLoading || addresses === null) {
    return <div className="mx-auto max-w-5xl animate-pulse space-y-4 px-4 py-10"><div className="h-40 rounded-xl bg-gray-200" /><div className="h-40 rounded-xl bg-gray-200" /></div>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-3xl font-extrabold">Nothing to check out</h1>
        <p className="mt-2 text-gray-600">Your cart is empty.</p>
        <Link to="/products" className="btn-primary mt-6">Browse parts</Link>
      </div>
    );
  }

  const blocked = cart.items.some((i) => !i.available);
  // the server re-checks the coupon, so if the cart changed after applying it, the numbers shown here are only a preview
  const discount = coupon ? coupon.discount : 0;
  const total = Math.round((cart.subtotal - discount + cart.shipping) * 100) / 100;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Checkout</h1>
      {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 text-lg font-bold">1. Delivery address</h2>

          <div className="space-y-3">
            {addresses.map((a) => (
              <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border-2 bg-white p-4 ${selected === a.id ? 'border-brand-600' : 'border-gray-200'}`}>
                <input type="radio" name="address" className="mt-1" checked={selected === a.id} onChange={() => setSelected(a.id)} />
                <span className="flex-1 text-sm">
                  <span className="block font-bold">{a.full_name} · {a.phone}</span>
                  <span className="block text-gray-600">{[a.line1, a.line2, a.city, `${a.state} - ${a.pincode}`].filter(Boolean).join(', ')}</span>
                </span>
                <button type="button" className="self-start text-xs font-semibold text-red-600 hover:underline" onClick={(e) => { e.preventDefault(); removeAddress(a.id); }}>Remove</button>
              </label>
            ))}
          </div>

          {!adding && <button className="btn-outline mt-3" onClick={() => setAdding(true)}>+ Add a new address</button>}

          {adding && (
            <form onSubmit={saveAddress} className="mt-3 grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2" noValidate>
              <div><label htmlFor="full_name" className="mb-1 block text-sm font-semibold">Full name</label><input id="full_name" name="full_name" className="input" value={form.full_name} onChange={onChange} autoComplete="name" /></div>
              <div><label htmlFor="phone" className="mb-1 block text-sm font-semibold">Phone</label><input id="phone" name="phone" className="input" value={form.phone} onChange={onChange} autoComplete="tel" /></div>
              <div className="sm:col-span-2"><label htmlFor="line1" className="mb-1 block text-sm font-semibold">Address</label><input id="line1" name="line1" className="input" value={form.line1} onChange={onChange} placeholder="House no., street, area" autoComplete="address-line1" /></div>
              <div className="sm:col-span-2"><label htmlFor="line2" className="mb-1 block text-sm font-semibold">Landmark (optional)</label><input id="line2" name="line2" className="input" value={form.line2} onChange={onChange} autoComplete="address-line2" /></div>
              <div><label htmlFor="city" className="mb-1 block text-sm font-semibold">City</label><input id="city" name="city" className="input" value={form.city} onChange={onChange} autoComplete="address-level2" /></div>
              <div><label htmlFor="state" className="mb-1 block text-sm font-semibold">State</label><input id="state" name="state" className="input" value={form.state} onChange={onChange} autoComplete="address-level1" /></div>
              <div><label htmlFor="pincode" className="mb-1 block text-sm font-semibold">Pincode</label><input id="pincode" name="pincode" className="input" value={form.pincode} onChange={onChange} inputMode="numeric" maxLength={6} autoComplete="postal-code" /></div>
              <div className="flex items-end gap-2">
                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button>
                {addresses.length > 0 && <button type="button" className="btn-outline" onClick={() => { setAdding(false); setForm(EMPTY_FORM); }}>Cancel</button>}
              </div>
            </form>
          )}

          <h2 className="mb-3 mt-8 text-lg font-bold">2. Review items</h2>
          <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
            {cart.items.map((i) => (
              <li key={i.productId} className="flex items-center gap-3 p-3 text-sm">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-white">{i.image && <img src={i.image} alt="" className="h-full w-full object-contain" />}</div>
                <span className="flex-1">{i.name} <span className="text-gray-500">× {i.quantity}</span></span>
                <span className="font-semibold">{formatPrice(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="h-fit rounded-xl border border-gray-200 bg-white p-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(cart.subtotal)}</dd></div>
            {coupon && <div className="flex justify-between text-brand-700"><dt>Coupon ({coupon.code})</dt><dd>-{formatPrice(discount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{cart.shipping === 0 ? <span className="font-semibold text-brand-700">Free</span> : formatPrice(cart.shipping)}</dd></div>
            <div className="flex justify-between border-t border-gray-200 pt-3 text-lg font-extrabold"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
          </dl>
            {coupon ? (
            <p className="mt-4 flex items-center justify-between rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">
              <span>✓ {coupon.code} applied</span>
              <button type="button" className="underline" onClick={removeCoupon}>Remove</button>
            </p>
          ) : (
            <form onSubmit={applyCoupon} className="mt-4">
              <label htmlFor="coupon" className="mb-1 block text-sm font-semibold">Have a coupon?</label>
              <div className="flex gap-2">
                <input id="coupon" className="input uppercase" placeholder="Enter code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
                <button className="btn-outline" disabled={couponBusy || !couponInput.trim()}>{couponBusy ? '…' : 'Apply'}</button>
              </div>
              {couponMsg && <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{couponMsg}</p>}
            </form>
          )}
          <button className="btn-primary mt-5 w-full" disabled={paying || !selected || blocked} onClick={pay}>
            {paying ? 'Opening payment…' : `Pay ${formatPrice(total)}`}
          </button>
          {blocked && <p className="mt-2 text-xs text-red-600">Some items are unavailable. <Link to="/cart" className="underline">Update your cart</Link>.</p>}
          {!selected && !blocked && <p className="mt-2 text-xs text-gray-500">Choose or add a delivery address.</p>}
          <p className="mt-3 text-center text-xs text-gray-500">Demo store: payments run in test mode, no real money is charged.</p>
        </aside>
      </div>
    </div>
  );
}
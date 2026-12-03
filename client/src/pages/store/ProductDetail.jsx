import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import Stars from '../../components/product/Stars.jsx';
import ProductCard from '../../components/product/ProductCard.jsx';
import { discountPercent, formatDate, formatPrice } from '../../utils/format.js';
import ReviewForm from '../../components/product/ReviewForm.jsx';
import FitmentNotice from '../../components/garage/FitmentNotice.jsx';
import WishlistButton from '../../components/product/WishlistButton.jsx';

// "specs": { position: "Front" } -> "Position: Front"
const label = (key) => key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function ProductDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); 
  const [active, setActive] = useState(0); 
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [cartMsg, setCartMsg] = useState({ type: '', text: '' });
  const reloadProduct = () => api.get(`/products/${slug}`).then((r) => setData(r.data)).catch(() => {});

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setActive(0);
    setQty(1);
    setCartMsg({ type: '', text: '' });
    api
      .get(`/products/${slug}`)
      .then((r) => { if (!cancelled) { setData(r.data); setStatus('ok'); } })
      .catch((err) => { if (!cancelled) setStatus(err.response?.status === 404 ? 'notfound' : 'error'); });
    window.scrollTo(0, 0);
    return () => { cancelled = true; };
  }, [slug]);

  if (status === 'loading') {
    return (
      <div className="mx-auto grid max-w-7xl animate-pulse gap-8 px-4 py-8 md:grid-cols-2">
        <div className="aspect-square rounded-xl bg-gray-200" />
        <div className="space-y-4"><div className="h-6 w-2/3 rounded bg-gray-200" /><div className="h-4 w-1/3 rounded bg-gray-200" /><div className="h-10 w-1/2 rounded bg-gray-200" /></div>
      </div>
    );
  }
  if (status !== 'ok') {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl font-extrabold">{status === 'notfound' ? 'Part not found' : 'Something went wrong'}</h1>
        <p className="mt-2 text-gray-600">{status === 'notfound' ? 'This product may have been removed.' : 'Please try again in a moment.'}</p>
        <Link to="/products" className="btn-primary mt-6">Back to shop</Link>
      </div>
    );
  }

  const { product: p, images, reviews, related } = data;

  const addToCart = async () => {
    if (!user) return navigate('/login', { state: { from: location } }); // log in first, then come back here
    setAdding(true);
    setCartMsg({ type: '', text: '' });
    try {
      await addItem(p.id, qty);
      setCartMsg({ type: 'ok', text: `Added ${qty} to your cart.` });
    } catch (err) {
      setCartMsg({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setAdding(false);
    }
  };
  const off = discountPercent(p.price, p.mrp);
  const inStock = p.stock > 0;
  const specs = Object.entries(p.specs || {});

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="mb-4 text-sm text-gray-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-600">Home</Link> /{' '}
        <Link to="/products" className="hover:text-brand-600">Shop</Link>
        {p.category && <> / <Link to={`/products?category=${p.category_slug}`} className="hover:text-brand-600">{p.category}</Link></>}
      </nav>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {/* gallery */}
        <div className="min-w-0">
          <div className="aspect-square overflow-hidden rounded-xl border border-gray-200 bg-white">
            {images[active] && <img src={images[active]} alt={p.name} className="h-full w-full object-contain" />}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button key={src} onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`}
                      className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white ${i === active ? 'border-brand-600' : 'border-transparent'}`}>
                  <img src={src} alt="" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* info */}
        <div className="min-w-0"> 
          <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">{p.brand}</p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight">{p.name}</h1>
          <div className="mt-2 flex items-center gap-3">
            <Stars rating={p.rating} count={p.review_count} />
            <span className="text-sm text-gray-400">SKU: {p.sku}</span>
          </div>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-brand-700">{formatPrice(p.price)}</span>
            {off > 0 && (
              <>
                <span className="text-lg text-gray-400 line-through">{formatPrice(p.mrp)}</span>
                <span className="rounded bg-accent px-2 py-0.5 text-sm font-bold text-white">{off}% OFF</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-500">Inclusive of all taxes</p>

          <p className={`mt-4 font-semibold ${inStock ? 'text-brand-700' : 'text-red-600'}`}>
            {inStock ? (p.stock <= 5 ? `Only ${p.stock} left in stock` : 'In stock') : 'Out of stock'}
          </p>

          <FitmentNotice slug={slug} />

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {inStock && (
              <select aria-label="Quantity" className="input !w-20" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                {Array.from({ length: Math.min(10, p.stock) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            )}
            <button className="btn-primary px-6" disabled={!inStock || adding} onClick={addToCart}>
              {adding ? 'Adding…' : inStock ? 'Add to cart' : 'Out of stock'}
            </button>
            <WishlistButton productId={p.id} variant="button" />
          </div>
          {cartMsg.text && (
            <p role={cartMsg.type === 'error' ? 'alert' : 'status'} className={`mt-3 text-sm font-semibold ${cartMsg.type === 'error' ? 'text-red-600' : 'text-brand-700'}`}>
              {cartMsg.text} {cartMsg.type === 'ok' && <Link to="/cart" className="underline">View cart</Link>}
            </p>
          )}

          {p.description && <p className="mt-6 leading-relaxed text-gray-700">{p.description}</p>}

          {specs.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-lg font-bold">Specifications</h2>
              <dl className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
                {specs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-2 gap-2 px-4 py-2 text-sm">
                    <dt className="font-semibold text-gray-600">{label(k)}</dt>
                    <dd>{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* reviews */}
      <section className="mt-12" id="reviews">
        <h2 className="text-2xl font-extrabold">Customer reviews</h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-gray-500">No reviews yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{r.user_name}</span>
                  <span className="text-xs text-gray-400">{formatDate(r.created_at)}</span>
                </div>
                <Stars rating={r.rating} />
                {r.comment && <p className="mt-1 text-gray-700">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
        <ReviewForm productId={p.id} onChanged={reloadProduct} />
      </section>

      {/* related */}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-extrabold">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((r) => <ProductCard key={r.id} product={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}
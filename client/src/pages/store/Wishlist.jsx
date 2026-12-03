import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { useCart } from '../../context/CartContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import { formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function Wishlist() {
  const { addItem } = useCart();
  const { toggle } = useWishlist();
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    api.get('/wishlist').then((r) => setProducts(r.data.products)).catch((err) => setError(getErrorMessage(err)));
  }, []);

  const remove = async (id) => {
    setError('');
    try {
      await toggle(id);
      setProducts((list) => list.filter((p) => p.id !== id));
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const moveToCart = async (p) => {
    setError(''); setNote('');
    try {
      await addItem(p.id, 1);
      setNote(`${p.name} was added to your cart.`);
    } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">My wishlist</h1>
      <p className="mt-1 text-gray-600">Parts you saved for later.</p>
      {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p>}
      {note && <p role="status" className="mt-4 text-sm font-semibold text-brand-700">{note} <Link to="/cart" className="underline">View cart</Link></p>}

      {!products && !error && <div className="mt-6 h-40 animate-pulse rounded-xl bg-gray-200" />}
      {products && products.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="text-gray-600">Nothing saved yet. Tap the ♡ on any part to keep it here.</p>
          <Link to="/products" className="btn-primary mt-4">Browse parts</Link>
        </div>
      )}
      <ul className="mt-6 space-y-3">
        {(products || []).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-white p-3">
            <Link to={`/products/${p.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded bg-white">
              {p.image && <img src={p.image} alt="" className="h-full w-full object-contain" />}
            </Link>
            <div className="min-w-0 flex-1">
              <Link to={`/products/${p.slug}`} className="font-bold hover:text-brand-600">{p.name}</Link>
              <p className="text-xs text-gray-500">{p.brand}</p>
              <p className="mt-1 font-extrabold text-brand-700">{formatPrice(p.price)}</p>
              {p.stock <= 0 && <p className="text-sm font-semibold text-red-600">Out of stock</p>}
            </div>
            <div className="flex items-center gap-3 text-sm">
              <button className="btn-primary !py-1" disabled={p.stock <= 0} onClick={() => moveToCart(p)}>Add to cart</button>
              <button className="font-semibold text-red-600 hover:underline" onClick={() => remove(p.id)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
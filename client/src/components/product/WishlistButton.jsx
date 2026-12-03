import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';

// variant "icon": a small heart on a product card.  variant "button": the full button on the product page
export default function WishlistButton({ productId, variant = 'icon' }) {
  const { user } = useAuth();
  const { has, toggle } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const saved = has(productId);

  const click = async (e) => {
    e.preventDefault(); // the card is a link: don't open the product
    e.stopPropagation();
    if (!user) return navigate('/login', { state: { from: location } });
    if (busy) return undefined;
    setBusy(true);
    try { await toggle(productId); } catch { /* the heart already went back */ } finally { setBusy(false); }
    return undefined;
  };

  if (variant === 'button') {
    return (
      <button type="button" className="btn-outline px-6" aria-pressed={saved} onClick={click}>
        <span className={saved ? 'text-red-600' : ''}>{saved ? '♥' : '♡'}</span> {saved ? 'In wishlist' : 'Wishlist'}
      </button>
    );
  }
  return (
    <button
      type="button" onClick={click} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-lg shadow hover:bg-white"
    >
      <span className={saved ? 'text-red-600' : 'text-gray-500'}>{saved ? '♥' : '♡'}</span>
    </button>
  );
}
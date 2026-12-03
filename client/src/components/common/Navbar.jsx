import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import AnimatedLogo from './AnimatedLogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';

const links = [
  ['/products', 'Shop'],
  ['/garage', 'My Garage'],
  ['/about', 'About'],
  ['/contact', 'Contact'],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, isAdmin, logout } = useAuth();
  const { cart } = useCart();

  const linkClass = ({ isActive }) =>
    `font-semibold hover:text-brand-600 ${isActive ? 'text-brand-600' : 'text-ink'}`;

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2">
        <Link to="/" aria-label="Gearoom home">
          <AnimatedLogo variant="calm" className="h-12 w-auto" />
        </Link>

        {/* desktop links */}
        <nav className="hidden items-center gap-6 md:flex">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user && <Link to="/orders" className="font-semibold hover:text-brand-600">Orders</Link>}
          <Link to="/wishlist" className="font-semibold hover:text-brand-600">Wishlist</Link>
          <Link to="/cart" className="relative mr-3 font-semibold hover:text-brand-600">
            Cart
            {cart.count > 0 && (
              <span className="absolute -right-4 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-white">{cart.count}</span>
            )}
          </Link>
          {isAdmin && <Link to="/admin" className="btn-outline !py-1">Admin Panel</Link>}
          {user ? (
            <>
              <Link to="/account" className="font-semibold hover:text-brand-600">{user.name}</Link>
              <button onClick={logout} className="btn-outline !py-1">Logout</button>
            </>
          ) : (
            <Link to="/login" className="btn-primary !py-1">Login</Link>
          )}
        </div>

        {/* mobile hamburger */}
        <button
          className="rounded-lg p-2 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          <span className="block h-0.5 w-6 bg-ink" />
          <span className="mt-1.5 block h-0.5 w-6 bg-ink" />
          <span className="mt-1.5 block h-0.5 w-6 bg-ink" />
        </button>
      </div>

      {open && (
        <div className="space-y-1 border-t border-gray-100 px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
          {[
              ...links,
              ...(user ? [['/orders', 'My orders']] : []),
              ['/wishlist', 'Wishlist'],
              ['/cart', cart.count > 0 ? `Cart (${cart.count})` : 'Cart'],
            ].map(([to, label]) => (
              <NavLink key={to} to={to} className={(s) => `block py-2 ${linkClass(s)}`}>{label}</NavLink>
        ))}
        {isAdmin && <NavLink to="/admin" className="block py-2 font-semibold text-brand-700">Admin Panel</NavLink>}
        {user ? (
              <button onClick={logout} className="block py-2 font-semibold">Logout</button>
        ) : (
              <NavLink to="/login" className="block py-2 font-semibold text-brand-700">Login</NavLink>
    )}
  </div>
)}
    </header>
  );
}

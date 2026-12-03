import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import logo from '../assets/logo.png';

const items = [
  ['/admin', 'Dashboard', true],
  ['/admin/products', 'Products'],
  ['/admin/categories', 'Categories & Brands'],
  ['/admin/vehicles', 'Vehicles & Fitment'],
  ['/admin/orders', 'Orders'],
  ['/admin/customers', 'Customers'],
  ['/admin/coupons', 'Coupons'],
  ['/admin/reviews', 'Reviews'],
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const cls = ({ isActive }) =>
    `block rounded-lg px-3 py-2 font-semibold ${isActive ? 'bg-brand-600 text-white' : 'text-gray-300 hover:bg-white/10'}`;

  return (
    <div className="min-h-screen md:flex">
      {/* mobile top bar */}
      <div className="flex items-center justify-between bg-ink p-3 md:hidden">
        <span className="font-bold text-white">Gearoom Admin</span>
        <button className="rounded border border-white/30 px-3 py-1 text-white" onClick={() => setOpen((o) => !o)}>Menu</button>
      </div>

      <aside className={`${open ? 'block' : 'hidden'} w-full shrink-0 bg-ink p-4 md:block md:w-60`}>
        <Link to="/admin" className="mb-6 hidden rounded bg-white p-2 md:block">
          <img src={logo} alt="Gearoom" className="h-8 w-auto" />
        </Link>
        <nav className="space-y-1" onClick={() => setOpen(false)}>
          {items.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end} className={cls}>{label}</NavLink>
          ))}
          <Link to="/" className="mt-4 block rounded-lg px-3 py-2 text-sm text-gray-400 hover:text-white">← Back to store</Link>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:p-8"><Outlet /></main>
    </div>
  );
}

import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import StatusBadge from '../../components/orders/StatusBadge.jsx';

function Card({ label, value }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm font-semibold text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats').then((r) => setData(r.data)).catch((err) => setError(getErrorMessage(err)));
  }, []);

  if (error) return <p role="alert" className="text-red-600">{error}</p>;
  if (!data) return <div className="animate-pulse space-y-4"><div className="h-8 w-1/3 rounded bg-gray-200" /><div className="h-24 rounded-xl bg-gray-200" /></div>;

  const { totals, byStatus, recentOrders, lowStock } = data;
  return (
    <div>
      <h1 className="text-3xl font-extrabold">Dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card label="Revenue" value={formatPrice(totals.revenue)} />
        <Card label="Paid orders" value={totals.orders} />
        <Card label="Customers" value={totals.customers} />
        <Card label="Products" value={totals.products} />
      </div>

      <Suspense fallback={<div className="mt-8 h-72 animate-pulse rounded-xl bg-gray-200" />}>
        <SalesCharts />
      </Suspense>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between"><h2 className="font-bold">Recent orders</h2><Link to="/admin/orders" className="text-sm text-brand-700 underline">View all</Link></div>
          {recentOrders.length === 0 ? <p className="mt-3 text-sm text-gray-500">No orders yet.</p> : (
            <ul className="mt-3 divide-y divide-gray-100">
              {recentOrders.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:text-brand-700">
                    <span><b>#{o.id}</b> · {o.customer}<br /><span className="text-gray-500">{formatDate(o.created_at)}</span></span>
                    <span className="text-right font-semibold">{formatPrice(o.total)}<br /><StatusBadge status={o.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="font-bold">Low stock (5 or fewer)</h2>
          {lowStock.length === 0 ? <p className="mt-3 text-sm text-gray-500">Everything is well stocked.</p> : (
            <ul className="mt-3 divide-y divide-gray-100">
              {lowStock.map((p) => (
                <li key={p.id}>
                  <Link to={`/admin/products/${p.id}`} className="flex items-center justify-between py-2 text-sm hover:text-brand-700">
                    <span>{p.name} <span className="text-gray-400">({p.sku})</span></span>
                    <span className={`font-bold ${p.stock === 0 ? 'text-red-600' : 'text-amber-600'}`}>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {byStatus.length > 0 && (
        <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="font-bold">Orders by status</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {byStatus.map((s) => <div key={s.status} className="flex items-center gap-2"><StatusBadge status={s.status} /><b>{s.count}</b></div>)}
          </div>
        </section>
      )}
    </div>
  );
}

// the charts library is only downloaded when an admin opens the dashboard
const SalesCharts = lazy(() => import('../../components/admin/SalesCharts.jsx'));
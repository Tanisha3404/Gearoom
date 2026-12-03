import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import StatusBadge from '../../components/orders/StatusBadge.jsx';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/orders').then((r) => setOrders(r.data.orders)).catch((err) => setError(getErrorMessage(err)));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">My orders</h1>

      {error && <p role="alert" className="mt-6 text-red-600">{error}</p>}
      {!orders && !error && (
        <div className="mt-6 animate-pulse space-y-3">{[1, 2, 3].map((n) => <div key={n} className="h-24 rounded-xl bg-gray-200" />)}</div>
      )}

      {orders && orders.length === 0 && (
        <div className="mt-10 text-center">
          <p className="text-gray-600">You haven't placed any orders yet.</p>
          <Link to="/products" className="btn-primary mt-4">Start shopping</Link>
        </div>
      )}

      {orders && orders.length > 0 && (
        <ul className="mt-6 space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-brand-600">
                <div className="flex -space-x-3">
                  {o.images.filter(Boolean).map((src, i) => (
                    <img key={i} src={src} alt="" className="h-14 w-14 rounded-lg border-2 border-white bg-white object-contain" />
                  ))}
                </div>
                <div className="min-w-40 flex-1">
                  <p className="font-bold">Order #{o.id}</p>
                  <p className="text-sm text-gray-500">{formatDate(o.created_at)} · {o.item_count} item{o.item_count === 1 ? '' : 's'}</p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold">{formatPrice(o.total)}</p>
                  <StatusBadge status={o.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
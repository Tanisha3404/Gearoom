import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import StatusBadge, { STATUS_LABEL } from '../../components/orders/StatusBadge.jsx';
import Pager from '../../components/admin/Pager.jsx';

export default function AdminOrders() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/orders', { params: { status: status || undefined, page } })
      .then((r) => { setData(r.data); setError(''); })
      .catch((err) => setError(getErrorMessage(err)));
  }, [status, page]);

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Orders</h1>
      <div className="mt-4">
        <select aria-label="Filter by status" className="input !w-56" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {!data && !error && <div className="mt-4 h-40 animate-pulse rounded-xl bg-gray-200" />}
      {data && (
        <>
          <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Date</th><th className="p-3">Total</th><th className="p-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.orders.map((o) => (
                  <tr key={o.id} className="hover:bg-gray-50">
                    <td className="p-3"><Link to={`/admin/orders/${o.id}`} className="font-bold text-brand-700 hover:underline">#{o.id}</Link><br /><span className="text-xs text-gray-500">{o.item_count} item(s)</span></td>
                    <td className="p-3">{o.customer}<br /><span className="text-xs text-gray-500">{o.email}</span></td>
                    <td className="p-3">{formatDate(o.created_at)}</td>
                    <td className="p-3 font-semibold">{formatPrice(o.total)}</td>
                    <td className="p-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
                {data.orders.length === 0 && <tr><td colSpan="5" className="p-6 text-center text-gray-500">No orders found.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
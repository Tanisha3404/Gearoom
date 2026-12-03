import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { formatDate } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import Stars from '../../components/product/Stars.jsx';
import Pager from '../../components/admin/Pager.jsx';

export default function AdminReviews() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = () => api.get('/admin/reviews', { params: { page } })
    .then((r) => { setData(r.data); setError(''); })
    .catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (r) => {
    if (!window.confirm(`Delete ${r.user_name}'s review of "${r.product_name}"?`)) return;
    try { await api.delete(`/admin/reviews/${r.id}`); await load(); } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Reviews</h1>
      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {!data && !error && <div className="mt-4 h-40 animate-pulse rounded-xl bg-gray-200" />}
      {data && (
        <>
          <ul className="mt-4 space-y-3">
            {data.reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span><b>{r.user_name}</b> on <Link to={`/products/${r.slug}`} className="text-brand-700 hover:underline">{r.product_name}</Link></span>
                  <span className="text-xs text-gray-400">{formatDate(r.created_at)}</span>
                </div>
                <Stars rating={r.rating} />
                {r.comment && <p className="mt-1 text-gray-700">{r.comment}</p>}
                <button onClick={() => remove(r)} className="mt-2 font-semibold text-red-600 hover:underline">Delete</button>
              </li>
            ))}
            {data.reviews.length === 0 && <li className="rounded-xl border border-gray-200 bg-white p-6 text-center text-gray-500">No reviews yet.</li>}
          </ul>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
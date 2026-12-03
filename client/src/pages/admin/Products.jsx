import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import Pager from '../../components/admin/Pager.jsx';

export default function AdminProducts() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = () => {
    api.get('/admin/products', { params: { search: term || undefined, page } })
      .then((r) => { setData(r.data); setError(''); })
      .catch((err) => setError(getErrorMessage(err)));
  };
  useEffect(load, [term, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Old orders keep their details. This cannot be undone.`)) return;
    try { await api.delete(`/admin/products/${p.id}`); load(); } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Products</h1>
        <Link to="/admin/products/new" className="btn-primary">+ Add product</Link>
      </div>

      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(search.trim()); }}>
        <input className="input max-w-xs" placeholder="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn-outline">Search</button>
      </form>

      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {!data && !error && <div className="mt-4 h-40 animate-pulse rounded-xl bg-gray-200" />}

      {data && (
        <>
          <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3" /></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-white">{p.image && <img src={p.image} alt="" className="h-full w-full object-contain" />}</div>
                        <div><p className="font-semibold">{p.name}</p><p className="text-xs text-gray-500">{p.sku}{p.brand && ` · ${p.brand}`}</p></div>
                      </div>
                    </td>
                    <td className="p-3">{p.category || '—'}</td>
                    <td className="p-3">{formatPrice(p.price)}</td>
                    <td className={`p-3 font-semibold ${p.stock === 0 ? 'text-red-600' : p.stock <= 5 ? 'text-amber-600' : ''}`}>{p.stock}</td>
                    <td className="p-3">{p.is_active ? <span className="text-brand-700">Active</span> : <span className="text-gray-400">Hidden</span>}{p.is_featured && ' ★'}</td>
                    <td className="space-x-3 whitespace-nowrap p-3 text-right">
                      <Link to={`/admin/products/${p.id}`} className="font-semibold text-brand-700 hover:underline">Edit</Link>
                      <button onClick={() => remove(p)} className="font-semibold text-red-600 hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
                {data.products.length === 0 && <tr><td colSpan="6" className="p-6 text-center text-gray-500">No products found.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
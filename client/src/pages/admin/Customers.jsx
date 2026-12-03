import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';
import Pager from '../../components/admin/Pager.jsx';

export default function AdminCustomers() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/customers', { params: { search: term || undefined, page } })
      .then((r) => { setData(r.data); setError(''); })
      .catch((err) => setError(getErrorMessage(err)));
  }, [term, page]);

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Customers</h1>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(search.trim()); }}>
        <input className="input max-w-xs" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn-outline">Search</button>
      </form>
      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {!data && !error && <div className="mt-4 h-40 animate-pulse rounded-xl bg-gray-200" />}
      {data && (
        <>
          <div className="mt-4 overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Joined</th><th className="p-3">Orders</th><th className="p-3">Spent</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {data.customers.map((c) => (
                  <tr key={c.id}><td className="p-3 font-semibold">{c.name}</td><td className="p-3">{c.email}</td><td className="p-3">{formatDate(c.created_at)}</td><td className="p-3">{c.orders}</td><td className="p-3">{formatPrice(c.spent)}</td></tr>
                ))}
                {data.customers.length === 0 && <tr><td colSpan="5" className="p-6 text-center text-gray-500">No customers found.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
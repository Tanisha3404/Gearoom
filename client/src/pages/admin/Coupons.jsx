import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { formatDate, formatPrice } from '../../utils/format.js';
import { getErrorMessage } from '../../utils/errors.js';

const EMPTY = { code: '', type: 'percent', value: '', min_order: '', max_discount: '', usage_limit: '', expires_at: '', is_active: true };

// the date input wants YYYY-MM-DD
const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

const describe = (c) => (c.type === 'percent' ? `${c.value}% off${c.max_discount ? ` (up to ${formatPrice(c.max_discount)})` : ''}` : `${formatPrice(c.value)} off`);

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/admin/coupons').then((r) => setCoupons(r.data.coupons)).catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const reset = () => { setForm(EMPTY); setEditingId(null); setError(''); };

  const edit = (c) => {
    setEditingId(c.id);
    setError('');
    setForm({
      code: c.code, type: c.type, value: String(c.value), min_order: c.min_order ? String(c.min_order) : '',
      max_discount: c.max_discount ? String(c.max_discount) : '', usage_limit: c.usage_limit ? String(c.usage_limit) : '',
      expires_at: toDateInput(c.expires_at), is_active: c.is_active,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    // an expiry date means "valid until the end of that day" (Indian time)
    const body = { ...form, expires_at: form.expires_at ? `${form.expires_at}T23:59:59+05:30` : '' };
    try {
      if (editingId) await api.put(`/admin/coupons/${editingId}`, body);
      else await api.post('/admin/coupons', body);
      reset();
      await load();
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  const toggleActive = async (c) => {
    try {
      await api.put(`/admin/coupons/${c.id}`, { ...c, expires_at: c.expires_at || '', is_active: !c.is_active });
      await load();
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}? Past orders keep their discount.`)) return;
    try { await api.delete(`/admin/coupons/${c.id}`); if (editingId === c.id) reset(); await load(); } catch (err) { setError(getErrorMessage(err)); }
  };

  const expired = (c) => c.expires_at && new Date(c.expires_at) < new Date();

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Coupons</h1>
      <p className="mt-1 text-sm text-gray-600">Customers type the code at checkout. The discount is worked out on the server from the cart total.</p>

      <form onSubmit={submit} className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-bold">{editingId ? 'Edit coupon' : 'New coupon'}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div><label htmlFor="cp-code" className="mb-1 block text-sm font-semibold">Code</label><input id="cp-code" required className="input uppercase" placeholder="SAVE15" value={form.code} onChange={set('code')} /></div>
          <div>
            <label htmlFor="cp-type" className="mb-1 block text-sm font-semibold">Type</label>
            <select id="cp-type" className="input" value={form.type} onChange={set('type')}>
              <option value="percent">Percent off</option>
              <option value="flat">Flat amount off</option>
            </select>
          </div>
          <div><label htmlFor="cp-value" className="mb-1 block text-sm font-semibold">{form.type === 'percent' ? 'Percent (1-100)' : 'Amount (₹)'}</label><input id="cp-value" required type="number" min="1" step="any" className="input" value={form.value} onChange={set('value')} /></div>
          <div><label htmlFor="cp-min" className="mb-1 block text-sm font-semibold">Minimum order (₹)</label><input id="cp-min" type="number" min="0" className="input" placeholder="0" value={form.min_order} onChange={set('min_order')} /></div>
          {form.type === 'percent' && (
            <div><label htmlFor="cp-max" className="mb-1 block text-sm font-semibold">Maximum discount (₹)</label><input id="cp-max" type="number" min="1" className="input" placeholder="No cap" value={form.max_discount} onChange={set('max_discount')} /></div>
          )}
          <div><label htmlFor="cp-limit" className="mb-1 block text-sm font-semibold">Usage limit</label><input id="cp-limit" type="number" min="1" className="input" placeholder="Unlimited" value={form.usage_limit} onChange={set('usage_limit')} /></div>
          <div><label htmlFor="cp-exp" className="mb-1 block text-sm font-semibold">Valid until</label><input id="cp-exp" type="date" className="input" value={form.expires_at} onChange={set('expires_at')} /></div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Active</label>
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
        <div className="mt-4 flex gap-3">
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create coupon'}</button>
          {editingId && <button type="button" className="btn-outline" onClick={reset}>Cancel</button>}
        </div>
      </form>

      {!coupons && !error && <div className="mt-6 h-40 animate-pulse rounded-xl bg-gray-200" />}
      {coupons && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr><th className="p-3">Code</th><th>Discount</th><th>Min order</th><th>Used</th><th>Valid until</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id} className="border-t border-gray-100">
                  <td className="p-3 font-bold">{c.code}</td>
                  <td>{describe(c)}</td>
                  <td>{c.min_order ? formatPrice(c.min_order) : '—'}</td>
                  <td>{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ''}</td>
                  <td>{c.expires_at ? formatDate(c.expires_at) : 'No expiry'}</td>
                  <td>
                    <button className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${c.is_active && !expired(c) ? 'bg-brand-100 text-brand-700' : 'bg-gray-200 text-gray-600'}`} onClick={() => toggleActive(c)} title="Click to switch on / off">
                      {expired(c) ? 'Expired' : c.is_active ? 'Active' : 'Off'}
                    </button>
                  </td>
                  <td className="space-x-3 pr-3 text-right">
                    <button className="font-semibold text-brand-700 hover:underline" onClick={() => edit(c)}>Edit</button>
                    <button className="font-semibold text-red-600 hover:underline" onClick={() => remove(c)}>Delete</button>
                  </td>
                </tr>
              ))}
              {coupons.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-gray-500">No coupons yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
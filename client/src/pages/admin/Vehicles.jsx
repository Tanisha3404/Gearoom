import { useEffect, useMemo, useState } from 'react';
import api from '../../api/client.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function AdminVehicles() {
  const [vehicles, setVehicles] = useState(null);
  const [form, setForm] = useState({ make: '', model: '', yearFrom: '', yearTo: '' });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/admin/vehicles').then((r) => setVehicles(r.data.vehicles)).catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // group the rows: Make -> Model -> years
  const groups = useMemo(() => {
    const map = new Map();
    (vehicles || []).forEach((v) => {
      const key = `${v.make}|${v.model}`;
      if (!map.has(key)) map.set(key, { make: v.make, model: v.model, years: [] });
      map.get(key).years.push(v);
    });
    return [...map.values()];
  }, [vehicles]);
  const makes = [...new Set((vehicles || []).map((v) => v.make))];

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const add = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setMsg('');
    try {
      const r = await api.post('/admin/vehicles', { ...form, yearTo: form.yearTo || form.yearFrom });
      setMsg(r.data.added ? `Added ${r.data.added} vehicle${r.data.added === 1 ? '' : 's'}.` : 'Those vehicles already exist.');
      setForm({ make: '', model: '', yearFrom: '', yearTo: '' });
      await load();
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  const removeYear = async (v) => {
    if (!window.confirm(`Delete ${v.year} ${v.make} ${v.model}? ${v.product_count} product link(s) and any garage entries will be removed.`)) return;
    try { await api.delete(`/admin/vehicles/${v.id}`); await load(); } catch (err) { setError(getErrorMessage(err)); }
  };
  const removeModel = async (g) => {
    if (!window.confirm(`Delete ${g.make} ${g.model} (all ${g.years.length} years)?`)) return;
    try { await api.delete('/admin/vehicles', { params: { make: g.make, model: g.model } }); await load(); } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Vehicles &amp; fitment</h1>
      <p className="mt-1 text-sm text-gray-600">These feed the vehicle selector in the store. To say which parts fit which vehicle, open a product and use the "Fits these vehicles" section.</p>

      <form onSubmit={add} className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-bold">Add a vehicle</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-5">
          <input className="input" required list="makes" placeholder="Make" aria-label="Make" value={form.make} onChange={set('make')} />
          <datalist id="makes">{makes.map((m) => <option key={m} value={m} />)}</datalist>
          <input className="input" required placeholder="Model" aria-label="Model" value={form.model} onChange={set('model')} />
          <input className="input" required type="number" min="1980" max="2100" placeholder="Year from" aria-label="Year from" value={form.yearFrom} onChange={set('yearFrom')} />
          <input className="input" type="number" min="1980" max="2100" placeholder="Year to (optional)" aria-label="Year to" value={form.yearTo} onChange={set('yearTo')} />
          <button className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
        {msg && <p role="status" className="mt-2 text-sm font-semibold text-brand-700">{msg}</p>}
      </form>

      {!vehicles && !error && <div className="mt-6 h-40 animate-pulse rounded-xl bg-gray-200" />}
      <ul className="mt-6 space-y-3">
        {groups.map((g) => (
          <li key={`${g.make}|${g.model}`} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold">{g.make} {g.model}</p>
              <button className="text-sm font-semibold text-red-600 hover:underline" onClick={() => removeModel(g)}>Delete model</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {g.years.map((v) => (
                <span key={v.id} className="inline-flex items-center gap-1 rounded-full bg-gray-100 py-1 pl-3 pr-1 text-sm">
                  {v.year} <span className="text-xs text-gray-500">· {v.product_count} parts</span>
                  <button aria-label={`Delete ${v.year} ${v.make} ${v.model}`} className="flex h-5 w-5 items-center justify-center rounded-full text-gray-500 hover:bg-red-100 hover:text-red-600" onClick={() => removeYear(v)}>×</button>
                </span>
              ))}
            </div>
          </li>
        ))}
        {vehicles && groups.length === 0 && <li className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-gray-500">No vehicles yet.</li>}
      </ul>
    </div>
  );
}
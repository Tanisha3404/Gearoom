import { useEffect, useMemo, useState } from 'react';
import api from '../../api/client.js';
import { getErrorMessage } from '../../utils/errors.js';

// Tick the vehicles a product fits. Nothing ticked = the product is "universal" (fits every vehicle).
// Has no <form> of its own (it sits inside the product form), so its buttons are type="button".
export default function FitmentEditor({ productId }) {
  const [vehicles, setVehicles] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    Promise.all([api.get('/admin/vehicles'), api.get(`/admin/products/${productId}/fitment`)])
      .then(([v, f]) => { setVehicles(v.data.vehicles); setSelected(new Set(f.data.vehicleIds)); })
      .catch((err) => setMsg({ type: 'error', text: getErrorMessage(err) }));
  }, [productId]);

  const groups = useMemo(() => {
    const map = new Map();
    (vehicles || []).forEach((v) => {
      const key = `${v.make}|${v.model}`;
      if (!map.has(key)) map.set(key, { make: v.make, model: v.model, years: [] });
      map.get(key).years.push(v);
    });
    const f = filter.trim().toLowerCase();
    return [...map.values()].filter((g) => !f || `${g.make} ${g.model}`.toLowerCase().includes(f));
  }, [vehicles, filter]);

  const flip = (ids, on) => setSelected((s) => {
    const next = new Set(s);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    return next;
  });

  const save = async () => {
    setSaving(true); setMsg({ type: '', text: '' });
    try {
      await api.put(`/admin/products/${productId}/fitment`, { vehicleIds: [...selected] });
      setMsg({ type: 'ok', text: 'Fitment saved.' });
    } catch (err) { setMsg({ type: 'error', text: getErrorMessage(err) }); } finally { setSaving(false); }
  };

  return (
    <section className="mt-8 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-bold">Fits these vehicles</h2>
      <p className="text-sm text-gray-600">
        {selected.size === 0 ? 'Nothing ticked: this part is shown as universal (fits every vehicle).' : `${selected.size} vehicle${selected.size === 1 ? '' : 's'} ticked.`}
      </p>
      <input
        className="input mt-3 max-w-xs" placeholder="Filter, e.g. swift" aria-label="Filter vehicles" value={filter}
        onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />

      {!vehicles && <div className="mt-3 h-24 animate-pulse rounded bg-gray-200" />}
      <ul className="mt-3 max-h-96 space-y-3 overflow-y-auto">
        {groups.map((g) => {
          const ids = g.years.map((y) => y.id);
          const count = ids.filter((id) => selected.has(id)).length;
          return (
            <li key={`${g.make}|${g.model}`}>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox" checked={count === ids.length}
                  ref={(el) => { if (el) el.indeterminate = count > 0 && count < ids.length; }}
                  onChange={(e) => flip(ids, e.target.checked)}
                />
                {g.make} {g.model} <span className="font-normal text-gray-500">(all years)</span>
              </label>
              <div className="mt-1 flex flex-wrap gap-2 pl-6">
                {g.years.map((y) => (
                  <button
                    key={y.id} type="button" aria-pressed={selected.has(y.id)} onClick={() => flip([y.id], !selected.has(y.id))}
                    className={`rounded-full border px-3 py-0.5 text-sm ${selected.has(y.id) ? 'border-brand-600 bg-brand-600 text-white' : 'border-gray-300 hover:border-brand-600'}`}
                  >{y.year}</button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" disabled={saving || !vehicles} onClick={save}>{saving ? 'Saving…' : 'Save fitment'}</button>
        {selected.size > 0 && <button type="button" className="btn-outline" onClick={() => setSelected(new Set())}>Clear all</button>}
        {msg.text && <span role={msg.type === 'error' ? 'alert' : 'status'} className={`text-sm font-semibold ${msg.type === 'error' ? 'text-red-600' : 'text-brand-700'}`}>{msg.text}</span>}
      </div>
    </section>
  );
}
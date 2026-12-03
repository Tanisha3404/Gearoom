import { useEffect, useState } from 'react';
import api from '../../api/client.js';
import { getErrorMessage } from '../../utils/errors.js';

// Make -> Model -> Year dropdowns. Calls onSelect({ id, make, model, year }) when the form is submitted
export default function VehicleSelector({ onSelect, submitText = 'Find parts', className = '' }) {
  const [opts, setOpts] = useState({ makes: [], models: [], years: [] });
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [yearId, setYearId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api.get('/vehicles', { params: { make: make || undefined, model: model || undefined } })
      .then((r) => { if (!cancelled) setOpts({ makes: r.data.makes || [], models: r.data.models || [], years: r.data.years || [] }); })
      .catch(() => { if (!cancelled) setError('Could not load vehicles. Check that the server is running.'); });
    return () => { cancelled = true; };
  }, [make, model]);

  const submit = async (e) => {
    e.preventDefault();
    const year = opts.years.find((y) => String(y.id) === yearId);
    if (!year) return setError('Please choose a make, model and year.');
    setBusy(true); setError('');
    try {
      await onSelect({ id: year.id, make, model, year: year.year });
      setMake(''); setModel(''); setYearId('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className={className}>
      <div className="grid gap-3 sm:grid-cols-4">
        <select className="input" aria-label="Make" value={make} onChange={(e) => { setMake(e.target.value); setModel(''); setYearId(''); }}>
          <option value="">Make</option>
          {opts.makes.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="input" aria-label="Model" value={model} disabled={!make} onChange={(e) => { setModel(e.target.value); setYearId(''); }}>
          <option value="">Model</option>
          {opts.models.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="input" aria-label="Year" value={yearId} disabled={!model} onChange={(e) => setYearId(e.target.value)}>
          <option value="">Year</option>
          {opts.years.map((y) => <option key={y.id} value={y.id}>{y.year}</option>)}
        </select>
        <button className="btn-primary" disabled={busy || !yearId}>{busy ? 'Please wait…' : submitText}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </form>
  );
}
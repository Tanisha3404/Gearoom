import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGarage, vehicleLabel } from '../../context/GarageContext.jsx';
import VehicleSelector from '../../components/garage/VehicleSelector.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function Garage() {
  const { vehicles, loading, selectVehicle, setActive, removeVehicle } = useGarage();
  const [error, setError] = useState('');

  const run = async (fn) => {
    setError('');
    try { await fn(); } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">My Garage</h1>
      <p className="mt-1 text-gray-600">Save your vehicles, then shop only the parts that fit the one marked as active.</p>

      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-bold">Add a vehicle</h2>
        <VehicleSelector className="mt-3" submitText="Add to garage" onSelect={selectVehicle} />
      </section>

      {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      <section className="mt-6">
        <h2 className="font-bold">Your vehicles</h2>
        {loading && <div className="mt-3 h-20 animate-pulse rounded-xl bg-gray-200" />}
        {!loading && vehicles.length === 0 && (
          <p className="mt-3 rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-gray-500">
            Your garage is empty. Add your first vehicle above.
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {vehicles.map((v) => (
            <li key={v.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 ${v.is_active ? 'border-brand-600' : 'border-gray-200'}`}>
              <div>
                <p className="font-bold">{vehicleLabel(v)}</p>
                {v.is_active && <span className="mt-1 inline-block rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">Active vehicle</span>}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <Link to={`/products?vehicle=${v.id}`} className="btn-primary !py-1" onClick={() => !v.is_active && run(() => setActive(v.id))}>Shop parts</Link>
                {!v.is_active && <button className="btn-outline !py-1" onClick={() => run(() => setActive(v.id))}>Set active</button>}
                <button className="font-semibold text-red-600 hover:underline" onClick={() => window.confirm(`Remove ${vehicleLabel(v)} from your garage?`) && run(() => removeVehicle(v.id))}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
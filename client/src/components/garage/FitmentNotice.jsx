import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { useGarage, vehicleLabel } from '../../context/GarageContext.jsx';

// On a product page: does this part fit the vehicle the shopper chose?
export default function FitmentNotice({ slug }) {
  const { active } = useGarage();
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!active) { setResult(null); return undefined; }
    let cancelled = false;
    api.get(`/products/${slug}/fits`, { params: { vehicle: active.id } })
      .then((r) => { if (!cancelled) setResult(r.data); })
      .catch(() => { if (!cancelled) setResult(null); });
    return () => { cancelled = true; };
  }, [slug, active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!active) {
    return (
      <p className="mt-4 rounded-lg bg-gray-100 p-3 text-sm">
        <Link to="/" className="font-semibold text-brand-700 underline">Choose your vehicle</Link> to check that this part fits it.
      </p>
    );
  }
  if (!result) return null;

  return result.fits ? (
    <p className="mt-4 rounded-lg bg-brand-50 p-3 text-sm font-semibold text-brand-700">
      ✓ {result.universal ? 'Universal part: fits all vehicles' : `Fits your ${vehicleLabel(active)}`}
    </p>
  ) : (
    <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-800">
      This part may not fit your {vehicleLabel(active)}.{' '}
      <Link to={`/products?vehicle=${active.id}`} className="underline">See parts that do</Link>
    </p>
  );
}
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

// "2022 Maruti Suzuki Swift"
export const vehicleLabel = (v) => `${v.year} ${v.make} ${v.model}`;

const KEY = 'gearoom_vehicle';
const readGuest = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};
const writeGuest = (v) => {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable - ignore */
  }
};

const GarageContext = createContext(null);

// Logged-in customers: the garage lives in the database
export function GarageProvider({ children }) {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState([]); // the garage (logged-in only)
  const [guest, setGuest] = useState(readGuest);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setVehicles([]);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        let list = (await api.get('/garage')).data.vehicles;
        const chosen = readGuest();
        if (chosen) {
          // a vehicle picked before logging in moves into the garage (if the garage was empty)
          if (list.length === 0) list = (await api.post('/garage', { vehicleId: chosen.id }).catch(() => ({ data: { vehicles: [] } }))).data.vehicles;
          writeGuest(null);
          if (!cancelled) setGuest(null);
        }
        if (!cancelled) setVehicles(list);
      } catch {
        /* the garage page shows its own error if needed */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = user ? vehicles.find((v) => v.is_active) || null : guest;

  // v = { id, make, model, year }
  const selectVehicle = useCallback(async (v) => {
    if (user) {
      const r = await api.post('/garage', { vehicleId: v.id });
      setVehicles(r.data.vehicles);
    } else {
      const g = { id: v.id, make: v.make, model: v.model, year: v.year };
      writeGuest(g);
      setGuest(g);
    }
  }, [user]);

  const setActive = useCallback(async (id) => {
    const r = await api.patch(`/garage/${id}/active`);
    setVehicles(r.data.vehicles);
  }, []);

  const removeVehicle = useCallback(async (id) => {
    const r = await api.delete(`/garage/${id}`);
    setVehicles(r.data.vehicles);
  }, []);

  const clearGuest = useCallback(() => { writeGuest(null); setGuest(null); }, []);

  const value = useMemo(
    () => ({ vehicles, active, loading, selectVehicle, setActive, removeVehicle, clearGuest }),
    [vehicles, active, loading, selectVehicle, setActive, removeVehicle, clearGuest]
  );
  return <GarageContext.Provider value={value}>{children}</GarageContext.Provider>;
}

export const useGarage = () => useContext(GarageContext);
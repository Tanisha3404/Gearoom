import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const WishlistContext = createContext(null);

// Which products the logged-in customer has saved. Visitors have no wishlist (the heart sends them to log in)
export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [ids, setIds] = useState(() => new Set());

  useEffect(() => {
    if (!user) {
      setIds(new Set());
      return undefined;
    }
    let cancelled = false;
    api.get('/wishlist')
      .then((r) => { if (!cancelled) setIds(new Set(r.data.ids)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // adds or removes; the heart changes straight away and goes back if the server says no
  const toggle = useCallback(async (productId) => {
    const had = ids.has(productId);
    const apply = (on) => setIds((s) => {
      const next = new Set(s);
      if (on) next.add(productId); else next.delete(productId);
      return next;
    });
    apply(!had);
    try {
      if (had) await api.delete(`/wishlist/${productId}`);
      else await api.put(`/wishlist/${productId}`);
    } catch (err) {
      apply(had);
      throw err;
    }
  }, [ids]);

  const value = useMemo(() => ({ ids, has: (id) => ids.has(id), toggle, count: ids.size }), [ids, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
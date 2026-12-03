import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);
const EMPTY = { items: [], count: 0, subtotal: 0, shipping: 0, total: 0, freeShippingAbove: 1000 };

// the cart lives on the server (per user), so it follows the customer to any device
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);

  // load the cart when someone logs in, clear it when they log out
  useEffect(() => {
    if (!user) {
      setCart(EMPTY);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get('/cart')
      .then((r) => !cancelled && setCart(r.data))
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(
    () => ({
      cart,
      loading,
      refresh: async () => setCart((await api.get('/cart')).data),
      addItem: async (productId, quantity = 1) => setCart((await api.post('/cart/items', { productId, quantity })).data),
      updateItem: async (productId, quantity) => setCart((await api.patch(`/cart/items/${productId}`, { quantity })).data),
      removeItem: async (productId) => setCart((await api.delete(`/cart/items/${productId}`)).data),
    }),
    [cart, loading]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
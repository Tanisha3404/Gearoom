// shipping rule: free for orders of Rs 1000 or more, otherwise Rs 60.
export const FREE_SHIPPING_ABOVE = 1000;
export const SHIPPING_FEE = 60;

export const round2 = (n) => Math.round(n * 100) / 100;
export const shippingFor = (subtotal) => (subtotal === 0 || subtotal >= FREE_SHIPPING_ABOVE ? 0 : SHIPPING_FEE);
import { query } from '../config/db.js';
import { round2, shippingFor, FREE_SHIPPING_ABOVE } from '../utils/pricing.js';

// returns the user's cart with live prices/stock and totals
export async function loadCart(userId) {
  await query('INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [userId]);

  const { rows } = await query(
    `SELECT ci.product_id, ci.quantity, p.name, p.slug, p.sku, p.price::float AS price, p.mrp::float AS mrp,
            p.stock, p.is_active,
            (SELECT url FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image
     FROM carts c
     JOIN cart_items ci ON ci.cart_id = c.id
     JOIN products p ON p.id = ci.product_id
     WHERE c.user_id = $1
     ORDER BY ci.product_id`,
    [userId]
  );

  const items = rows.map((r) => ({
    productId: r.product_id,
    name: r.name,
    slug: r.slug,
    sku: r.sku,
    image: r.image,
    price: r.price,
    mrp: r.mrp,
    quantity: r.quantity,
    stock: r.stock,
    lineTotal: round2(r.price * r.quantity),
    available: r.is_active && r.stock >= r.quantity,
  }));

  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const shipping = shippingFor(subtotal);
  return {
    items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    subtotal,
    shipping,
    total: round2(subtotal + shipping),
    freeShippingAbove: FREE_SHIPPING_ABOVE,
  };
}
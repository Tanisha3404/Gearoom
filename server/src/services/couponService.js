import { query } from '../config/db.js';
import { HttpError } from '../utils/asyncHandler.js';
import { round2 } from '../utils/pricing.js';

// GET /api/coupons/validate?code=...&subtotal=...
export async function evaluateCoupon(rawCode, subtotal) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) throw new HttpError(400, 'Enter a coupon code');

  const { rows } = await query(
    `SELECT id, code, type, value::float AS value, min_order::float AS min_order, max_discount::float AS max_discount,
            expires_at, usage_limit, used_count, is_active
     FROM coupons WHERE UPPER(code) = $1`,
    [code]
  );
  const c = rows[0];
  if (!c || !c.is_active) throw new HttpError(400, 'This coupon code is not valid');
  if (c.expires_at && new Date(c.expires_at) < new Date()) throw new HttpError(400, 'This coupon has expired');
  if (c.usage_limit !== null && c.used_count >= c.usage_limit) throw new HttpError(400, 'This coupon has been fully used');
  if (subtotal < c.min_order) throw new HttpError(400, `Add items worth ₹${c.min_order} or more to use ${c.code}`);

  let discount = c.type === 'percent' ? (subtotal * c.value) / 100 : c.value;
  if (c.type === 'percent' && c.max_discount) discount = Math.min(discount, c.max_discount);
  discount = round2(Math.min(discount, subtotal)); // never more than the items cost
  return { coupon: c, discount };
}
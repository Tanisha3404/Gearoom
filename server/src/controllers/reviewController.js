import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

// a customer may review a product only after buying it (paid order that was not cancelled or returned)
async function hasBought(userId, productId) {
  const { rowCount } = await query(
    `SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1 AND oi.product_id = $2 AND o.payment_status = 'paid' AND o.status NOT IN ('cancelled', 'returned')
     LIMIT 1`,
    [userId, productId]
  );
  return rowCount > 0;
}

function productIdOf(req) {
  const id = Number(req.params.productId);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid product');
  return id;
}

// GET /api/reviews/product/:productId -> { canReview, review }
export const getMyReview = asyncHandler(async (req, res) => {
  const productId = productIdOf(req);
  const [canReview, mine] = await Promise.all([
    hasBought(req.user.id, productId),
    query('SELECT id, rating, comment FROM reviews WHERE user_id = $1 AND product_id = $2', [req.user.id, productId]),
  ]);
  res.json({ canReview, review: mine.rows[0] || null });
});

// PUT /api/reviews/product/:productId   { rating, comment }   (creates or updates your single review)
export const saveReview = asyncHandler(async (req, res) => {
  const productId = productIdOf(req);
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim().slice(0, 1000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Please choose a rating from 1 to 5');
  if (!(await hasBought(req.user.id, productId))) throw new HttpError(403, 'Only customers who bought this product can review it');

  const { rows } = await query(
    `INSERT INTO reviews (user_id, product_id, rating, comment) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id, product_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment
     RETURNING id, rating, comment`,
    [req.user.id, productId, rating, comment || null]
  );
  res.json({ review: rows[0] });
});

// DELETE /api/reviews/product/:productId
export const deleteReview = asyncHandler(async (req, res) => {
  await query('DELETE FROM reviews WHERE user_id = $1 AND product_id = $2', [req.user.id, productIdOf(req)]);
  res.json({ message: 'Review deleted' });
});
import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

const productIdOf = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid product');
  return id;
};

// GET /api/wishlist  ->  { ids: [..], products: [...] }  (newest first)
export const getWishlist = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.id, p.name, p.slug, p.price::float AS price, p.mrp::float AS mrp, p.stock, p.is_active,
            c.name AS category, b.name AS brand,
            (SELECT url FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image,
            COALESCE(r.avg, 0)::float AS rating, COALESCE(r.count, 0)::int AS review_count
     FROM wishlist w
     JOIN products p ON p.id = w.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN (SELECT product_id, AVG(rating) AS avg, COUNT(*) AS count FROM reviews GROUP BY product_id) r ON r.product_id = p.id
     WHERE w.user_id = $1 AND p.is_active = TRUE
     ORDER BY w.added_at DESC`,
    [req.user.id]
  );
  const products = rows.map((r) => ({ ...r, rating: Math.round(r.rating * 10) / 10 }));
  res.json({ ids: products.map((p) => p.id), products });
});

// PUT /api/wishlist/:productId 
export const addToWishlist = asyncHandler(async (req, res) => {
  const productId = productIdOf(req.params.productId);
  const exists = await query('SELECT 1 FROM products WHERE id = $1 AND is_active = TRUE', [productId]);
  if (!exists.rowCount) throw new HttpError(404, 'Product not found');
  await query('INSERT INTO wishlist (user_id, product_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, productId]);
  res.status(201).json({ message: 'Added' });
});

// DELETE /api/wishlist/:productId
export const removeFromWishlist = asyncHandler(async (req, res) => {
  await query('DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2', [req.user.id, productIdOf(req.params.productId)]);
  res.json({ message: 'Removed' });
});
import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { loadCart } from '../services/cartService.js';

const MAX_PER_ITEM = 10;

async function getProduct(productId) {
  if (!Number.isInteger(productId)) throw new HttpError(400, 'Invalid product');
  const { rows } = await query('SELECT id, name, stock, is_active FROM products WHERE id = $1', [productId]);
  if (!rows[0] || !rows[0].is_active) throw new HttpError(404, 'Product not found');
  return rows[0];
}

function checkQuantity(quantity, product) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new HttpError(400, 'Quantity must be at least 1');
  if (quantity > MAX_PER_ITEM) throw new HttpError(400, `You can buy at most ${MAX_PER_ITEM} of one item`);
  if (quantity > product.stock) {
    throw new HttpError(400, product.stock > 0 ? `Only ${product.stock} left in stock` : `${product.name} is out of stock`);
  }
}

// GET /api/cart
export const getCart = asyncHandler(async (req, res) => {
  res.json(await loadCart(req.user.id));
});

// POST /api/cart/items   { productId, quantity }
export const addItem = asyncHandler(async (req, res) => {
  const productId = Number(req.body.productId);
  const add = req.body.quantity === undefined ? 1 : Number(req.body.quantity);
  const product = await getProduct(productId);

  await query('INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [req.user.id]);
  const existing = await query(
    `SELECT ci.quantity FROM cart_items ci JOIN carts c ON c.id = ci.cart_id
     WHERE c.user_id = $1 AND ci.product_id = $2`,
    [req.user.id, productId]
  );
  const newQty = (existing.rows[0]?.quantity || 0) + add;
  checkQuantity(newQty, product);

  await query(
    `INSERT INTO cart_items (cart_id, product_id, quantity)
     VALUES ((SELECT id FROM carts WHERE user_id = $1), $2, $3)
     ON CONFLICT (cart_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity`,
    [req.user.id, productId, newQty]
  );
  res.status(201).json(await loadCart(req.user.id));
});

// PATCH /api/cart/items/:productId   { quantity }
export const updateItem = asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  const quantity = Number(req.body.quantity);
  const product = await getProduct(productId);
  checkQuantity(quantity, product);

  const result = await query(
    `UPDATE cart_items SET quantity = $3
     WHERE product_id = $2 AND cart_id = (SELECT id FROM carts WHERE user_id = $1)`,
    [req.user.id, productId, quantity]
  );
  if (!result.rowCount) throw new HttpError(404, 'Item is not in your cart');
  res.json(await loadCart(req.user.id));
});

// DELETE /api/cart/items/:productId
export const removeItem = asyncHandler(async (req, res) => {
  await query(
    `DELETE FROM cart_items WHERE product_id = $2 AND cart_id = (SELECT id FROM carts WHERE user_id = $1)`,
    [req.user.id, Number(req.params.productId)]
  );
  res.json(await loadCart(req.user.id));
});
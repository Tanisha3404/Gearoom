import { query, pool } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { adminSetStatus } from '../services/orderService.js';
import { loadInvoiceData, streamInvoice } from '../services/invoiceService.js';

const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const pageOf = (req, def = 15) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || def, 1), 100);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  return { limit, page, offset: (page - 1) * limit };
};
const idOf = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid id');
  return id;
};

// Dashboard 
// GET /api/admin/stats
export const stats = asyncHandler(async (_req, res) => {
  const [totals, byStatus, recent, low] = await Promise.all([
    query(`SELECT
             (SELECT COALESCE(SUM(total), 0)::float FROM orders WHERE payment_status = 'paid') AS revenue,
             (SELECT COUNT(*)::int FROM orders WHERE payment_status = 'paid') AS orders,
             (SELECT COUNT(*)::int FROM users WHERE role = 'customer') AS customers,
             (SELECT COUNT(*)::int FROM products) AS products`),
    query(`SELECT status, COUNT(*)::int AS count FROM orders WHERE payment_status IN ('paid','refunded') GROUP BY status`),
    query(`SELECT o.id, o.total::float AS total, o.status, o.created_at, u.name AS customer
           FROM orders o JOIN users u ON u.id = o.user_id
           WHERE o.payment_status IN ('paid','refunded') ORDER BY o.created_at DESC LIMIT 5`),
    query(`SELECT id, name, sku, stock FROM products WHERE is_active AND stock <= 5 ORDER BY stock, id LIMIT 8`),
  ]);
  res.json({ totals: totals.rows[0], byStatus: byStatus.rows, recentOrders: recent.rows, lowStock: low.rows });
});

// Products 
const PRODUCT_LIST = `
  SELECT p.id, p.name, p.sku, p.price::float AS price, p.stock, p.is_active, p.is_featured,
         c.name AS category, b.name AS brand,
         (SELECT url FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image
  FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id`;

// GET /api/admin/products?search=&page=
export const listProducts = asyncHandler(async (req, res) => {
  const { limit, page, offset } = pageOf(req);
  const params = [];
  let where = '';
  if (req.query.search) {
    params.push(`%${String(req.query.search).trim().slice(0, 100)}%`);
    where = `WHERE p.name ILIKE $1 OR p.sku ILIKE $1`;
  }
  const total = await query(`SELECT COUNT(*)::int AS n FROM products p ${where}`, params);
  const { rows } = await query(`${PRODUCT_LIST} ${where} ORDER BY p.id DESC LIMIT ${limit} OFFSET ${offset}`, params);
  res.json({ products: rows, page, pages: Math.max(Math.ceil(total.rows[0].n / limit), 1), total: total.rows[0].n });
});

// GET /api/admin/products/:id  
export const getProduct = asyncHandler(async (req, res) => {
  const id = idOf(req);
  const { rows } = await query(
    `SELECT id, name, sku, description, price::float AS price, mrp::float AS mrp, stock, category_id, brand_id,
            specs, is_active, is_featured FROM products WHERE id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Product not found');
  const images = await query('SELECT url FROM product_images WHERE product_id = $1 ORDER BY position', [id]);
  res.json({ product: { ...rows[0], images: images.rows.map((i) => i.url) } });
});

// checks  & cleans the product form; throws a friendly 400 on bad input
function cleanProduct(body) {
  const name = String(body.name || '').trim();
  const sku = String(body.sku || '').trim();
  if (name.length < 3 || name.length > 200) throw new HttpError(400, 'Name must be 3-200 characters');
  if (!sku || sku.length > 60) throw new HttpError(400, 'SKU is required (max 60 characters)');
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, 'Price must be a number, 0 or more');
  const mrp = body.mrp === '' || body.mrp == null ? null : Number(body.mrp);
  if (mrp !== null && (!Number.isFinite(mrp) || mrp < price)) throw new HttpError(400, 'MRP must be a number not lower than the price');
  const stock = Number(body.stock);
  if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, 'Stock must be a whole number, 0 or more');

  const optId = (v) => (v === '' || v == null ? null : Number.isInteger(Number(v)) ? Number(v) : null);

  let specs = body.specs ?? {};
  if (typeof specs === 'string') {
    try { specs = specs.trim() ? JSON.parse(specs) : {}; } catch { throw new HttpError(400, 'Specifications must be valid JSON'); }
  }
  if (typeof specs !== 'object' || Array.isArray(specs) || specs === null) throw new HttpError(400, 'Specifications must be a JSON object');

  const images = (Array.isArray(body.images) ? body.images : [])
    .map((u) => String(u).trim()).filter(Boolean).slice(0, 8);
  if (images.some((u) => !/^https?:\/\//i.test(u))) throw new HttpError(400, 'Image links must start with http:// or https://');

  return {
    name, sku, price, mrp, stock, images, specs,
    description: String(body.description || '').trim().slice(0, 5000) || null,
    categoryId: optId(body.category_id), brandId: optId(body.brand_id),
    isActive: body.is_active !== false, isFeatured: body.is_featured === true,
  };
}

async function uniqueSlug(client, name, ignoreId = 0) {
  const base = slugify(name) || 'product';
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const { rowCount } = await client.query('SELECT 1 FROM products WHERE slug = $1 AND id <> $2', [slug, ignoreId]);
    if (!rowCount) return slug;
  }
}

async function saveImages(client, productId, images) {
  await client.query('DELETE FROM product_images WHERE product_id = $1', [productId]);
  for (const [i, url] of images.entries()) {
    await client.query('INSERT INTO product_images (product_id, url, position) VALUES ($1,$2,$3)', [productId, url, i]);
  }
}

const duplicateSku = (err) => {
  if (err.code === '23505') throw new HttpError(409, 'Another product already uses this SKU');
  if (err.code === '23503') throw new HttpError(400, 'Chosen category or brand does not exist');
  throw err;
};

// POST /api/admin/products
export const createProduct = asyncHandler(async (req, res) => {
  const d = cleanProduct(req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const slug = await uniqueSlug(client, d.name);
    const { rows } = await client.query(
      `INSERT INTO products (name, slug, sku, description, price, mrp, stock, category_id, brand_id, specs, is_active, is_featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [d.name, slug, d.sku, d.description, d.price, d.mrp, d.stock, d.categoryId, d.brandId, JSON.stringify(d.specs), d.isActive, d.isFeatured]
    );
    await saveImages(client, rows[0].id, d.images);
    await client.query('COMMIT');
    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    duplicateSku(err);
  } finally {
    client.release();
  }
});

// PUT /api/admin/products/:id
export const updateProduct = asyncHandler(async (req, res) => {
  const id = idOf(req);
  const d = cleanProduct(req.body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT name, slug FROM products WHERE id = $1 FOR UPDATE', [id]);
    if (!exists.rows[0]) throw new HttpError(404, 'Product not found');
    // keep the same web address unless the name changed
    const slug = exists.rows[0].name === d.name ? exists.rows[0].slug : await uniqueSlug(client, d.name, id);
    await client.query(
      `UPDATE products SET name=$2, slug=$3, sku=$4, description=$5, price=$6, mrp=$7, stock=$8, category_id=$9,
              brand_id=$10, specs=$11, is_active=$12, is_featured=$13 WHERE id=$1`,
      [id, d.name, slug, d.sku, d.description, d.price, d.mrp, d.stock, d.categoryId, d.brandId, JSON.stringify(d.specs), d.isActive, d.isFeatured]
    );
    await saveImages(client, id, d.images);
    await client.query('COMMIT');
    res.json({ id });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err instanceof HttpError) throw err;
    duplicateSku(err);
  } finally {
    client.release();
  }
});

// DELETE /api/admin/products/:id 
export const deleteProduct = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM products WHERE id = $1', [idOf(req)]);
  if (!rowCount) throw new HttpError(404, 'Product not found');
  res.json({ message: 'Product deleted' });
});

// Categories & brands 
export const listCategories = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug, c.image_url, COUNT(p.id)::int AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.name`);
  res.json({ categories: rows });
});

export const createCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'Category name must be 2-100 characters');
  const image = String(req.body.image_url || '').trim() || null;
  try {
    const { rows } = await query('INSERT INTO categories (name, slug, image_url) VALUES ($1,$2,$3) RETURNING id', [name, slugify(name), image]);
    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'A category with this name already exists');
    throw err;
  }
});

export const updateCategory = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'Category name must be 2-100 characters');
  const image = String(req.body.image_url || '').trim() || null;
  try {
    const { rowCount } = await query('UPDATE categories SET name=$2, slug=$3, image_url=$4 WHERE id=$1', [idOf(req), name, slugify(name), image]);
    if (!rowCount) throw new HttpError(404, 'Category not found');
    res.json({ message: 'Saved' });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'A category with this name already exists');
    throw err;
  }
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [idOf(req)]); // its products become "uncategorised"
  if (!rowCount) throw new HttpError(404, 'Category not found');
  res.json({ message: 'Deleted' });
});

export const listBrands = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT b.id, b.name, COUNT(p.id)::int AS product_count
     FROM brands b LEFT JOIN products p ON p.brand_id = b.id GROUP BY b.id ORDER BY b.name`);
  res.json({ brands: rows });
});

export const createBrand = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'Brand name must be 2-100 characters');
  try {
    const { rows } = await query('INSERT INTO brands (name) VALUES ($1) RETURNING id', [name]);
    res.status(201).json({ id: rows[0].id });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'A brand with this name already exists');
    throw err;
  }
});

export const updateBrand = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'Brand name must be 2-100 characters');
  try {
    const { rowCount } = await query('UPDATE brands SET name=$2 WHERE id=$1', [idOf(req), name]);
    if (!rowCount) throw new HttpError(404, 'Brand not found');
    res.json({ message: 'Saved' });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'A brand with this name already exists');
    throw err;
  }
});

export const deleteBrand = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM brands WHERE id = $1', [idOf(req)]);
  if (!rowCount) throw new HttpError(404, 'Brand not found');
  res.json({ message: 'Deleted' });
});

// Orders 
const ORDER_STATUSES = ['placed', 'packed', 'shipped', 'delivered', 'cancelled', 'return_requested', 'returned'];

// GET /api/admin/orders?status=&page=
export const listOrders = asyncHandler(async (req, res) => {
  const { limit, page, offset } = pageOf(req);
  const params = [];
  let where = `WHERE o.payment_status IN ('paid','refunded')`;
  if (req.query.status) {
    if (!ORDER_STATUSES.includes(req.query.status)) throw new HttpError(400, 'Unknown status');
    params.push(req.query.status);
    where += ` AND o.status = $1`;
  }
  const total = await query(`SELECT COUNT(*)::int AS n FROM orders o ${where}`, params);
  const { rows } = await query(
    `SELECT o.id, o.total::float AS total, o.status, o.created_at, o.invoice_number, u.name AS customer, u.email,
            (SELECT COALESCE(SUM(quantity),0)::int FROM order_items WHERE order_id = o.id) AS item_count
     FROM orders o JOIN users u ON u.id = o.user_id ${where}
     ORDER BY o.created_at DESC LIMIT ${limit} OFFSET ${offset}`, params);
  res.json({ orders: rows, page, pages: Math.max(Math.ceil(total.rows[0].n / limit), 1), total: total.rows[0].n });
});

// GET /api/admin/orders/:id
export const getOrder = asyncHandler(async (req, res) => {
  const id = idOf(req);
  const { rows } = await query(
    `SELECT o.id, o.ship_name, o.ship_phone, o.ship_address, o.subtotal::float AS subtotal, o.discount::float AS discount,
            o.shipping_fee::float AS shipping_fee, o.total::float AS total, o.status, o.payment_status, o.invoice_number,
                        o.created_at, o.cancel_reason, o.return_reason, o.delivered_at, u.name AS customer, u.email,
            (SELECT code FROM coupons WHERE id = o.coupon_id) AS coupon_code
     FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Order not found');
  const items = await query(
    'SELECT product_name, sku, price::float AS price, quantity FROM order_items WHERE order_id = $1 ORDER BY id', [id]);
  res.json({ order: { ...rows[0], items: items.rows } });
});

// PATCH /api/admin/orders/:id/status  
export const setOrderStatus = asyncHandler(async (req, res) => {
  await adminSetStatus(idOf(req), String(req.body.status || ''));
  res.json({ message: 'Status updated' });
});

// Customers 
// GET /api/admin/customers?search=&page=
export const listCustomers = asyncHandler(async (req, res) => {
  const { limit, page, offset } = pageOf(req);
  const params = [];
  let where = `WHERE u.role = 'customer'`;
  if (req.query.search) {
    params.push(`%${String(req.query.search).trim().slice(0, 100)}%`);
    where += ` AND (u.name ILIKE $1 OR u.email ILIKE $1)`;
  }
  const total = await query(`SELECT COUNT(*)::int AS n FROM users u ${where}`, params);
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.created_at,
            COUNT(o.id) FILTER (WHERE o.payment_status = 'paid')::int AS orders,
            COALESCE(SUM(o.total) FILTER (WHERE o.payment_status = 'paid'), 0)::float AS spent
     FROM users u LEFT JOIN orders o ON o.user_id = u.id ${where}
     GROUP BY u.id ORDER BY u.created_at DESC LIMIT ${limit} OFFSET ${offset}`, params);
  res.json({ customers: rows, page, pages: Math.max(Math.ceil(total.rows[0].n / limit), 1), total: total.rows[0].n });
});

// Reviews
// GET /api/admin/reviews?page=
export const listReviews = asyncHandler(async (req, res) => {
  const { limit, page, offset } = pageOf(req);
  const total = await query('SELECT COUNT(*)::int AS n FROM reviews');
  const { rows } = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name, p.name AS product_name, p.slug
     FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id
     ORDER BY r.created_at DESC LIMIT ${limit} OFFSET ${offset}`);
  res.json({ reviews: rows, page, pages: Math.max(Math.ceil(total.rows[0].n / limit), 1), total: total.rows[0].n });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM reviews WHERE id = $1', [idOf(req)]);
  if (!rowCount) throw new HttpError(404, 'Review not found');
  res.json({ message: 'Review deleted' });
});

// Sales charts
// GET /api/admin/stats/sales?days=30  ->  { daily: [{ date, revenue, orders }], top: [{ name, units, revenue }] }
// Counts paid orders only (cancelled / returned orders are refunded, so they drop out)
export const salesStats = asyncHandler(async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const [daily, top] = await Promise.all([
    query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              COALESCE(SUM(o.total), 0)::float AS revenue,
              COUNT(o.id)::int AS orders
       FROM generate_series((NOW() AT TIME ZONE 'Asia/Kolkata')::date - ($1::int - 1), (NOW() AT TIME ZONE 'Asia/Kolkata')::date, INTERVAL '1 day') AS d(day)
       LEFT JOIN orders o ON o.payment_status = 'paid' AND (o.created_at AT TIME ZONE 'Asia/Kolkata')::date = d.day::date
       GROUP BY d.day ORDER BY d.day`,
      [days]
    ),
    query(
      `SELECT oi.product_name AS name, SUM(oi.quantity)::int AS units, SUM(oi.price * oi.quantity)::float AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.payment_status = 'paid' AND (o.created_at AT TIME ZONE 'Asia/Kolkata')::date > (NOW() AT TIME ZONE 'Asia/Kolkata')::date - $1::int
       GROUP BY oi.product_name ORDER BY units DESC, revenue DESC LIMIT 5`,
      [days]
    ),
  ]);
  res.json({ days, daily: daily.rows, top: top.rows });
});

// Vehicles & fitment 
// GET /api/admin/vehicles  ->  every vehicle (make / model / year) with how many products are mapped to it
export const listVehicles = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT v.id, v.make, v.model, v.year, COUNT(f.product_id)::int AS product_count
     FROM vehicles v LEFT JOIN product_fitment f ON f.vehicle_id = v.id
     GROUP BY v.id ORDER BY v.make, v.model, v.year`
  );
  res.json({ vehicles: rows });
});

// POST /api/admin/vehicles   { make, model, yearFrom, yearTo }  
export const createVehicles = asyncHandler(async (req, res) => {
  const make = String(req.body.make || '').trim();
  const model = String(req.body.model || '').trim();
  const from = Number(req.body.yearFrom);
  const to = Number(req.body.yearTo ?? req.body.yearFrom);
  if (!make || !model || make.length > 60 || model.length > 80) throw new HttpError(400, 'Make and model are required');
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1980 || to > 2100 || to < from) {
    throw new HttpError(400, 'Years must be between 1980 and 2100, and "to" cannot be before "from"');
  }
  if (to - from > 40) throw new HttpError(400, 'Add at most 40 years at a time');
  let added = 0;
  for (let year = from; year <= to; year += 1) {
    const r = await query('INSERT INTO vehicles (make, model, year) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [make, model, year]);
    added += r.rowCount;
  }
  res.status(201).json({ added });
});

// DELETE /api/admin/vehicles/:id   
export const deleteVehicle = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM vehicles WHERE id = $1', [idOf(req)]);
  if (!rowCount) throw new HttpError(404, 'Vehicle not found');
  res.json({ message: 'Deleted' });
});

// DELETE /api/admin/vehicles?make=..&model=..  
export const deleteVehicleModel = asyncHandler(async (req, res) => {
  const make = String(req.query.make || '').trim();
  const model = String(req.query.model || '').trim();
  if (!make || !model) throw new HttpError(400, 'Make and model are required');
  const { rowCount } = await query('DELETE FROM vehicles WHERE make = $1 AND model = $2', [make, model]);
  res.json({ deleted: rowCount });
});

// GET /api/admin/products/:id/fitment  ->  { vehicleIds: [...] }   (empty = fits every vehicle)
export const getFitment = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT vehicle_id FROM product_fitment WHERE product_id = $1', [idOf(req)]);
  res.json({ vehicleIds: rows.map((r) => r.vehicle_id) });
});

// PUT /api/admin/products/:id/fitment   { vehicleIds: [...] }
export const setFitment = asyncHandler(async (req, res) => {
  const id = idOf(req);
  const ids = [...new Set((Array.isArray(req.body.vehicleIds) ? req.body.vehicleIds : []).map(Number))].filter((n) => Number.isInteger(n) && n > 0);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const p = await client.query('SELECT 1 FROM products WHERE id = $1', [id]);
    if (!p.rowCount) throw new HttpError(404, 'Product not found');
    await client.query('DELETE FROM product_fitment WHERE product_id = $1', [id]);
    if (ids.length) {
      // only real vehicles are inserted
      await client.query(
        `INSERT INTO product_fitment (product_id, vehicle_id) SELECT $1, v.id FROM vehicles v WHERE v.id = ANY($2::int[])`,
        [id, ids]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  res.json({ message: 'Fitment saved' });
});

// GET /api/admin/orders/:id/invoice  (PDF)
export const downloadInvoice = asyncHandler(async (req, res) => {
  streamInvoice(res, await loadInvoiceData(idOf(req), null));
});

// Coupons 
const COUPON_COLUMNS = `id, code, type, value::float AS value, min_order::float AS min_order, max_discount::float AS max_discount,
  expires_at, usage_limit, used_count, is_active`;

// checks &  tidies the coupon form; empty optional fields become NULL
function cleanCoupon(body) {
  const code = String(body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new HttpError(400, 'Code must be 3-30 letters, numbers, "-" or "_"');
  const type = body.type;
  if (!['percent', 'flat'].includes(type)) throw new HttpError(400, 'Choose percent or flat');
  const value = Number(body.value);
  if (!(value > 0)) throw new HttpError(400, 'Discount value must be more than 0');
  if (type === 'percent' && value > 100) throw new HttpError(400, 'A percent discount cannot be more than 100');
  const minOrder = body.min_order === '' || body.min_order == null ? 0 : Number(body.min_order);
  if (!(minOrder >= 0)) throw new HttpError(400, 'Minimum order cannot be negative');
  const maxDiscount = body.max_discount === '' || body.max_discount == null ? null : Number(body.max_discount);
  if (maxDiscount !== null && !(maxDiscount > 0)) throw new HttpError(400, 'Maximum discount must be more than 0');
  const usageLimit = body.usage_limit === '' || body.usage_limit == null ? null : Number(body.usage_limit);
  if (usageLimit !== null && !(Number.isInteger(usageLimit) && usageLimit > 0)) throw new HttpError(400, 'Usage limit must be a whole number above 0');
  let expiresAt = null;
  if (body.expires_at) {
    expiresAt = new Date(body.expires_at);
    if (Number.isNaN(expiresAt.getTime())) throw new HttpError(400, 'Expiry date is not valid');
  }
  return [code, type, value, minOrder, type === 'percent' ? maxDiscount : null, expiresAt, usageLimit, body.is_active !== false];
}

// GET /api/admin/coupons
export const listCoupons = asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT ${COUPON_COLUMNS} FROM coupons ORDER BY id DESC`);
  res.json({ coupons: rows });
});

// POST /api/admin/coupons
export const createCoupon = asyncHandler(async (req, res) => {
  const v = cleanCoupon(req.body);
  try {
    const { rows } = await query(
      `INSERT INTO coupons (code, type, value, min_order, max_discount, expires_at, usage_limit, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${COUPON_COLUMNS}`, v);
    res.status(201).json({ coupon: rows[0] });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'A coupon with this code already exists');
    throw err;
  }
});

// PUT /api/admin/coupons/:id
export const updateCoupon = asyncHandler(async (req, res) => {
  const v = cleanCoupon(req.body);
  try {
    const { rows } = await query(
      `UPDATE coupons SET code=$2, type=$3, value=$4, min_order=$5, max_discount=$6, expires_at=$7, usage_limit=$8, is_active=$9
       WHERE id=$1 RETURNING ${COUPON_COLUMNS}`, [idOf(req), ...v]);
    if (!rows[0]) throw new HttpError(404, 'Coupon not found');
    res.json({ coupon: rows[0] });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'A coupon with this code already exists');
    throw err;
  }
});

// DELETE /api/admin/coupons/:id  
export const deleteCoupon = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM coupons WHERE id = $1', [idOf(req)]);
  if (!rowCount) throw new HttpError(404, 'Coupon not found');
  res.json({ message: 'Deleted' });
});
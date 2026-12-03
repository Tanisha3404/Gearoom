import { query } from '../config/db.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';

// columns shown on product cards
const CARD_SELECT = `
  p.id, p.name, p.slug, p.price::float AS price, p.mrp::float AS mrp, p.stock,
  c.name AS category, c.slug AS category_slug, b.name AS brand,
  (SELECT url FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image,
  COALESCE(r.avg, 0)::float AS rating, COALESCE(r.count, 0)::int AS review_count`;

const CARD_FROM = `
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN brands b ON b.id = p.brand_id
  LEFT JOIN (SELECT product_id, AVG(rating) AS avg, COUNT(*) AS count FROM reviews GROUP BY product_id) r
         ON r.product_id = p.id`;

const tidy = (row) => ({ ...row, rating: Math.round(row.rating * 10) / 10 });

// "Does this product fit vehicle $n?"  Yes if it is listed for that vehicle, or if it has no fitment list at all
const fitsSql = (ref) => `(
  EXISTS (SELECT 1 FROM product_fitment f WHERE f.product_id = p.id AND f.vehicle_id = ${ref})
  OR NOT EXISTS (SELECT 1 FROM product_fitment f WHERE f.product_id = p.id))`;

const vehicleIdOf = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// sort options for /api/products?sort=...
const SORTS = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id',
  price_desc: 'p.price DESC, p.id',
  name: 'p.name ASC',
  rating: 'COALESCE(r.avg, 0) DESC, p.id',
};

// GET /api/categories
export const listCategories = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug, c.image_url,
            COUNT(p.id) FILTER (WHERE p.is_active)::int AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id ORDER BY c.name`
  );
  res.json({ categories: rows });
});

// GET /api/brands
export const listBrands = asyncHandler(async (_req, res) => {
  const { rows } = await query('SELECT id, name FROM brands ORDER BY name');
  res.json({ brands: rows });
});

// GET /api/products?search=&category=&brand=&minPrice=&maxPrice=&inStock=true&sort=&page=&limit=
export const listProducts = asyncHandler(async (req, res) => {
  const { search, category, brand, minPrice, maxPrice, inStock, sort } = req.query;
  const vehicleId = vehicleIdOf(req.query.vehicle);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 48);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const where = ['p.is_active = TRUE'];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (search && String(search).trim()) {
    const s = add(String(search).trim().slice(0, 100));
    // full-text match OR partial match on name / sku (so "brak" still finds "Brake")
    where.push(
      `(p.search_vector @@ websearch_to_tsquery('english', ${s}) OR p.name ILIKE '%' || ${s} || '%' OR p.sku ILIKE '%' || ${s} || '%')`
    );
  }
  if (category) where.push(`c.slug = ${add(String(category))}`);
  if (brand) {
    const ids = String(brand).split(',').map(Number).filter(Number.isInteger);
    if (ids.length) where.push(`p.brand_id = ANY(${add(ids)})`);
  }
  if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) where.push(`p.price >= ${add(Number(minPrice))}`);
  if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) where.push(`p.price <= ${add(Number(maxPrice))}`);
  if (inStock === 'true') where.push('p.stock > 0');
  if (vehicleId) where.push(fitsSql(add(vehicleId))); // only parts that fit the chosen vehicle

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const orderSql = SORTS[sort] || SORTS.newest;

  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM products p LEFT JOIN categories c ON c.id = p.category_id ${whereSql}`,
    params
  );
  const total = countResult.rows[0].total;

  const { rows } = await query(
    `SELECT ${CARD_SELECT}${vehicleId ? ', TRUE AS fits' : ''} ${CARD_FROM} ${whereSql}
     ORDER BY ${orderSql} LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`,
    params
  );

  res.json({ products: rows.map(tidy), total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

// GET /api/products/featured
export const featuredProducts = asyncHandler(async (req, res) => {
  const vehicleId = vehicleIdOf(req.query.vehicle);
  const { rows } = await query(
    `SELECT ${CARD_SELECT}${vehicleId ? `, ${fitsSql('$1')} AS fits` : ''} ${CARD_FROM}
     WHERE p.is_active = TRUE AND p.is_featured = TRUE ORDER BY p.id LIMIT 8`,
    vehicleId ? [vehicleId] : []
  );
  res.json({ products: rows.map(tidy) });
});

// GET /api/products/:slug  (full details + images + reviews + related products)
export const getProduct = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.id, p.name, p.slug, p.sku, p.description, p.price::float AS price, p.mrp::float AS mrp,
            p.stock, p.specs, p.category_id, p.brand_id, c.name AS category, c.slug AS category_slug, b.name AS brand,
            COALESCE(r.avg, 0)::float AS rating, COALESCE(r.count, 0)::int AS review_count
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN (SELECT product_id, AVG(rating) AS avg, COUNT(*) AS count FROM reviews GROUP BY product_id) r
            ON r.product_id = p.id
     WHERE p.slug = $1 AND p.is_active = TRUE`,
    [req.params.slug]
  );
  const product = rows[0];
  if (!product) throw new HttpError(404, 'Product not found');

  const [images, reviews, related] = await Promise.all([
    query('SELECT url FROM product_images WHERE product_id = $1 ORDER BY position', [product.id]),
    query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
      [product.id]
    ),
    // related = same category and/or same brand
    query(
      `SELECT ${CARD_SELECT} ${CARD_FROM}
       WHERE p.is_active = TRUE AND p.id <> $1 AND (p.category_id = $2 OR p.brand_id = $3)
       ORDER BY COALESCE(p.category_id = $2, FALSE)::int * 2 + COALESCE(p.brand_id = $3, FALSE)::int DESC,
                (SELECT COUNT(*) FROM product_fitment a JOIN product_fitment b ON b.vehicle_id = a.vehicle_id
                 WHERE a.product_id = p.id AND b.product_id = $1) DESC,
                (p.stock > 0) DESC, COALESCE(r.avg, 0) DESC, p.id
       LIMIT 4`,
      [product.id, product.category_id, product.brand_id]
    ),
  ]);

   res.json({
    product: tidy(product),
    images: images.rows.map((i) => i.url),
    reviews: reviews.rows,
    related: related.rows.map(tidy),
  });
});

// GET /api/products/:slug/fits?vehicle=ID  ->  { fits: true | false, universal: true | false }
export const productFits = asyncHandler(async (req, res) => {
  const vehicleId = vehicleIdOf(req.query.vehicle);
  if (!vehicleId) throw new HttpError(400, 'Choose a vehicle first');
  const { rows } = await query(
    `SELECT ${fitsSql('$2')} AS fits,
            NOT EXISTS (SELECT 1 FROM product_fitment f WHERE f.product_id = p.id) AS universal
     FROM products p WHERE p.slug = $1 AND p.is_active = TRUE`,
    [req.params.slug, vehicleId]
  );
  if (!rows[0]) throw new HttpError(404, 'Product not found');
  res.json(rows[0]);
});
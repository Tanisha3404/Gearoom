import { query, pool } from '../config/db.js';
import { env } from '../config/env.js';
import {
  razorpayEnabled, createRazorpayOrder, verifyPaymentSignature, verifyWebhookSignature,
} from '../config/razorpay.js';
import { asyncHandler, HttpError } from '../utils/asyncHandler.js';
import { loadCart } from '../services/cartService.js';
import { markOrderPaid, cancelOrder, requestReturn, orderActions } from '../services/orderService.js';
import { evaluateCoupon } from '../services/couponService.js';
import { loadInvoiceData, streamInvoice } from '../services/invoiceService.js';
import { round2 } from '../utils/pricing.js';

const ORDER_COLUMNS = `id, ship_name, ship_phone, ship_address, subtotal::float AS subtotal, discount::float AS discount,
  shipping_fee::float AS shipping_fee, total::float AS total, status, payment_status, invoice_number, created_at,
  cancel_reason, return_reason, delivered_at, (SELECT code FROM coupons WHERE id = orders.coupon_id) AS coupon_code`;

async function loadOrder(orderId, userId) {
  const { rows } = await query(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1 AND user_id = $2`, [orderId, userId]);
  if (!rows[0]) throw new HttpError(404, 'Order not found');
  const items = await query(
    `SELECT oi.product_id, oi.product_name, oi.sku, oi.price::float AS price, oi.quantity,
            (SELECT p.slug FROM products p WHERE p.id = oi.product_id) AS slug,
            (SELECT url FROM product_images WHERE product_id = oi.product_id ORDER BY position LIMIT 1) AS image
     FROM order_items oi WHERE oi.order_id = $1 ORDER BY oi.id`,
    [orderId]
  );
    return { ...rows[0], ...orderActions(rows[0]), items: items.rows };
}

// POST /api/orders/checkout   { addressId, couponCode? }
// creates the order from the cart (prices re-read from the database) and starts the payment
export const checkout = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const addressId = Number(req.body.addressId);
  if (!Number.isInteger(addressId)) throw new HttpError(400, 'Please choose a delivery address');

  const addr = await query('SELECT * FROM addresses WHERE id = $1 AND user_id = $2', [addressId, userId]);
  if (!addr.rows[0]) throw new HttpError(400, 'Delivery address not found');
  const a = addr.rows[0];

  const cart = await loadCart(userId);
  if (!cart.items.length) throw new HttpError(400, 'Your cart is empty');
  const bad = cart.items.find((i) => !i.available);
  if (bad) throw new HttpError(400, `"${bad.name}" is no longer available in the quantity you chose. Please update your cart.`);

  // optional coupon
  let coupon = null;
  let discount = 0;
  if (String(req.body.couponCode || '').trim()) {
    ({ coupon, discount } = await evaluateCoupon(req.body.couponCode, cart.subtotal));
  }
  const total = round2(cart.subtotal - discount + cart.shipping);
  const shipAddress = [a.line1, a.line2, a.city, `${a.state} - ${a.pincode}`, a.country].filter(Boolean).join(', ');

  // 1. save the order 
  const client = await pool.connect();
  let orderId;
  try {
    await client.query('BEGIN');
    const o = await client.query(
      `INSERT INTO orders (user_id, ship_name, ship_phone, ship_address, subtotal, discount, shipping_fee, total, coupon_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [userId, a.full_name, a.phone, shipAddress, cart.subtotal, discount, cart.shipping, total, coupon?.id ?? null]
    );
    orderId = o.rows[0].id;
    for (const i of cart.items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, sku, price, quantity) VALUES ($1,$2,$3,$4,$5,$6)`,
        [orderId, i.productId, i.name, i.sku, i.price, i.quantity]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  // 2a. DEMO mode 
  if (!razorpayEnabled) {
    if (env.isProduction) throw new HttpError(500, 'Payments are not configured');
    await query(`INSERT INTO payments (order_id, amount, status) VALUES ($1,$2,'pending')`, [orderId, total]);
    return res.status(201).json({ orderId, mode: 'demo', url: `${env.clientUrls[0]}/order-success/${orderId}?demo=1` });
  }

  // 2b. Razorpay: create a payment order; the browser then opens Razorpay's payment popup
  const buyer = (await query('SELECT name, email FROM users WHERE id = $1', [userId])).rows[0];
  const rzp = await createRazorpayOrder({
    amountPaise: Math.round(total * 100),
    receipt: `GRM-${orderId}`,
    notes: { orderId: String(orderId) },
  });
  await query(
    `INSERT INTO payments (order_id, gateway_order_id, amount, status) VALUES ($1,$2,$3,'pending')`,
    [orderId, rzp.id, total]
  );
  res.status(201).json({
    orderId,
    mode: 'razorpay',
    razorpay: { keyId: env.razorpayKeyId, orderId: rzp.id, amount: rzp.amount, currency: rzp.currency },
    prefill: { name: a.full_name, email: buyer?.email, contact: a.phone },
  });
});

// POST /api/orders/:id/confirm
//   Razorpay: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
export const confirmPayment = asyncHandler(async (req, res) => {
  const orderId = Number(req.params.id);
  const order = await loadOrder(orderId, req.user.id); // also checks the order belongs to this user
  if (order.payment_status === 'paid') return res.json({ order });

  if (razorpayEnabled) {
    const { razorpay_order_id: rzpOrderId, razorpay_payment_id: rzpPaymentId, razorpay_signature: signature } = req.body;
    if (!rzpOrderId || !rzpPaymentId || !signature) throw new HttpError(400, 'Missing payment details');

    // the payment must belong to THIS order (stops someone reusing a cheaper order's payment)
    const match = await query('SELECT 1 FROM payments WHERE order_id = $1 AND gateway_order_id = $2', [orderId, String(rzpOrderId)]);
    if (!match.rowCount) throw new HttpError(400, 'Payment does not match this order');
    if (!verifyPaymentSignature(rzpOrderId, rzpPaymentId, signature)) throw new HttpError(400, 'Payment could not be verified');

    await markOrderPaid(orderId, String(rzpPaymentId));
  } else if (!env.isProduction && req.body.demo === true) {
    await markOrderPaid(orderId, 'demo-payment');
  } else {
    throw new HttpError(400, 'Payment has not been completed');
  }
  res.json({ order: await loadOrder(orderId, req.user.id) });
});

// GET /api/orders/:id
export const getOrder = asyncHandler(async (req, res) => {
  res.json({ order: await loadOrder(Number(req.params.id), req.user.id) });
});

// GET /api/orders   (only the logged-in user's orders)
// POST /api/orders/:id/cancel   { reason }
export const cancel = asyncHandler(async (req, res) => {
  const reason = String(req.body.reason || '').trim().slice(0, 500);
  await cancelOrder(Number(req.params.id), req.user.id, reason);
  res.json({ order: await loadOrder(Number(req.params.id), req.user.id) });
});

// POST /api/orders/:id/return   { reason } 
export const returnOrder = asyncHandler(async (req, res) => {
  const reason = String(req.body.reason || '').trim().slice(0, 500);
  if (reason.length < 5) throw new HttpError(400, 'Please tell us why you want to return this order');
  await requestReturn(Number(req.params.id), req.user.id, reason);
  res.json({ order: await loadOrder(Number(req.params.id), req.user.id) });
});

// GET /api/orders 
export const listMyOrders = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT ${ORDER_COLUMNS},
            (SELECT COALESCE(SUM(quantity), 0)::int FROM order_items WHERE order_id = orders.id) AS item_count,
            (SELECT COALESCE(json_agg(img), '[]'::json) FROM (
               SELECT (SELECT url FROM product_images WHERE product_id = oi.product_id ORDER BY position LIMIT 1) AS img
               FROM order_items oi WHERE oi.order_id = orders.id ORDER BY oi.id LIMIT 3) t) AS images
     FROM orders WHERE user_id = $1 AND payment_status IN ('paid', 'refunded') ORDER BY created_at DESC`,
    [req.user.id]
  );
  res.json({ orders: rows });
});

// POST /api/webhooks/razorpay - Razorpay tells us a payment finished (works even if the customer closes the tab)
export const razorpayWebhook = asyncHandler(async (req, res) => {
  if (!razorpayEnabled || !env.razorpayWebhookSecret) return res.status(503).json({ message: 'Webhook not configured' });

  const signature = req.headers['x-razorpay-signature'];
  if (!signature || !verifyWebhookSignature(req.body, String(signature))) {
    return res.status(400).json({ message: 'Invalid signature' });
  }

  const event = JSON.parse(req.body.toString('utf8'));
  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const payment = event.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id || event.payload?.order?.entity?.id;
    if (rzpOrderId) {
      const { rows } = await query('SELECT order_id FROM payments WHERE gateway_order_id = $1', [rzpOrderId]);
      if (rows[0]) await markOrderPaid(rows[0].order_id, payment?.id);
    }
  }
  res.json({ received: true });
});

// POST /api/coupons/validate   { code }  ->  what the cart would cost with that coupon
export const validateCoupon = asyncHandler(async (req, res) => {
  const cart = await loadCart(req.user.id);
  if (!cart.items.length) throw new HttpError(400, 'Your cart is empty');
  const { coupon, discount } = await evaluateCoupon(req.body.code, cart.subtotal);
  res.json({
    code: coupon.code,
    discount,
    subtotal: cart.subtotal,
    shipping: cart.shipping,
    total: round2(cart.subtotal - discount + cart.shipping),
  });
});

// GET /api/orders/:id/invoice   (PDF; only the owner of a paid order)
export const downloadInvoice = asyncHandler(async (req, res) => {
  streamInvoice(res, await loadInvoiceData(Number(req.params.id), req.user.id));
});
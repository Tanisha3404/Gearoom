import { pool } from '../config/db.js';
import { HttpError } from '../utils/asyncHandler.js';
import { razorpayEnabled, refundRazorpayPayment } from '../config/razorpay.js';
import { sendOrderConfirmation, sendOrderCancelled, sendReturnRequested, sendOrderStatusUpdate } from './mailer.js';

// marks an order as paid
export async function markOrderPaid(orderId, paymentRef) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    // only a pending order can become paid (paid = already done, refunded = cancelled)
    if (order.payment_status !== 'pending') {
      await client.query('COMMIT');
      return order;
    }

    const updated = await client.query(
      `UPDATE orders
       SET payment_status = 'paid', invoice_number = 'GRM-' || nextval('invoice_seq')
       WHERE id = $1 RETURNING *`,
      [orderId]
    );

    // the coupon (if any) is now used up once more
    if (order.coupon_id) await client.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = $1', [order.coupon_id]);

    // reduce stock for every item (never below zero)
    const items = await client.query('SELECT product_id, quantity FROM order_items WHERE order_id = $1', [orderId]);
    for (const it of items.rows) {
      if (it.product_id) {
        await client.query('UPDATE products SET stock = GREATEST(stock - $2, 0) WHERE id = $1', [it.product_id, it.quantity]);
      }
    }

    // remove the purchased products from the buyer's cart
    await client.query(
      `DELETE FROM cart_items
       WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1) AND product_id = ANY($2::int[])`,
      [order.user_id, items.rows.map((i) => i.product_id).filter(Boolean)]
    );

    // record the payment
    const paid = await client.query(
      `UPDATE payments SET status = 'paid', gateway_payment_id = $2 WHERE order_id = $1`,
      [orderId, paymentRef || null]
    );
    if (!paid.rowCount) {
      await client.query(
        `INSERT INTO payments (order_id, gateway_payment_id, amount, status) VALUES ($1,$2,$3,'paid')`,
        [orderId, paymentRef || null, order.total]
      );
    }

    await client.query('COMMIT');

    // confirmation email after the commit; never blocks or breaks the payment
    const buyer = (await pool.query('SELECT name, email FROM users WHERE id = $1', [order.user_id])).rows[0];
    const mailItems = (await pool.query('SELECT product_name, price::float AS price, quantity FROM order_items WHERE order_id = $1 ORDER BY id', [orderId])).rows;
    if (buyer) sendOrderConfirmation(buyer, updated.rows[0], mailItems);

    return updated.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

const RETURN_WINDOW_DAYS = 7;

// wht the customer is allowed to do with an order right now
export function orderActions(order) {
  const paid = order.payment_status === 'paid';
  const deliveredAt = order.delivered_at ? new Date(order.delivered_at) : null;
  const returnDeadline = deliveredAt ? new Date(deliveredAt.getTime() + RETURN_WINDOW_DAYS * 86400000) : null;
  return {
    can_cancel: paid && ['placed', 'packed'].includes(order.status),
    can_return: paid && order.status === 'delivered' && returnDeadline !== null && returnDeadline > new Date(),
    return_deadline: returnDeadline,
  };
}

// cancels a paid order that has not shipped: refunds the money, puts the stock back
export async function cancelOrder(orderId, userId, reason) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE', [orderId, userId]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    if (!orderActions(order).can_cancel) throw new HttpError(400, 'This order can no longer be cancelled');

    // refund first (Razorpay only)
    const pay = (await client.query(`SELECT * FROM payments WHERE order_id = $1 AND status = 'paid' ORDER BY id DESC LIMIT 1`, [orderId])).rows[0];
    if (razorpayEnabled && pay?.gateway_payment_id && !pay.gateway_payment_id.startsWith('demo-')) {
      await refundRazorpayPayment(pay.gateway_payment_id, Math.round(Number(order.total) * 100));
    }
    await client.query(`UPDATE payments SET status = 'refunded' WHERE order_id = $1 AND status = 'paid'`, [orderId]);

    const updated = await client.query(
      `UPDATE orders SET status = 'cancelled', payment_status = 'refunded', cancel_reason = $2 WHERE id = $1 RETURNING *`,
      [orderId, reason || null]
    );

    // the coupon becomes usable again
    if (order.coupon_id) await client.query('UPDATE coupons SET used_count = GREATEST(used_count - 1, 0) WHERE id = $1', [order.coupon_id]);

    // put the stock back
    const items = await client.query('SELECT product_id, quantity FROM order_items WHERE order_id = $1', [orderId]);
    for (const it of items.rows) {
      if (it.product_id) await client.query('UPDATE products SET stock = stock + $2 WHERE id = $1', [it.product_id, it.quantity]);
    }

    await client.query('COMMIT');
    const buyer = (await pool.query('SELECT name, email FROM users WHERE id = $1', [userId])).rows[0];
    if (buyer) sendOrderCancelled(buyer, updated.rows[0]);
    return updated.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// customer asks to return a delivered order (within 7 days of delivery)
export async function requestReturn(orderId, userId, reason) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE', [orderId, userId]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    if (!orderActions(order).can_return) throw new HttpError(400, 'This order cannot be returned (the 7-day return window may have ended)');
    const updated = await client.query(`UPDATE orders SET status = 'return_requested', return_reason = $2 WHERE id = $1 RETURNING *`, [orderId, reason]);
    await client.query('COMMIT');
    const buyer = (await pool.query('SELECT name, email FROM users WHERE id = $1', [userId])).rows[0];
    if (buyer) sendReturnRequested(buyer, updated.rows[0]);
    return updated.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Admin actions

// allowed status changes; cancelled / returned order is final
const NEXT = {
  placed: ['packed'],
  packed: ['shipped'],
  shipped: ['delivered'],
  return_requested: ['returned', 'delivered'], // returned = approve the return, delivered = reject it
};

export async function adminSetStatus(orderId, status) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.payment_status !== 'paid') throw new HttpError(400, 'Only paid orders can change status');
    if (!(NEXT[order.status] || []).includes(status)) {
      throw new HttpError(400, `An order that is "${order.status}" cannot be changed to "${status}"`);
    }

    let updated;
    if (status === 'returned') {
      // approve the return: refund the money and put the stock back
      const pay = (await client.query(`SELECT * FROM payments WHERE order_id = $1 AND status = 'paid' ORDER BY id DESC LIMIT 1`, [orderId])).rows[0];
      if (razorpayEnabled && pay?.gateway_payment_id && !pay.gateway_payment_id.startsWith('demo-')) {
        await refundRazorpayPayment(pay.gateway_payment_id, Math.round(Number(order.total) * 100));
      }
      await client.query(`UPDATE payments SET status = 'refunded' WHERE order_id = $1 AND status = 'paid'`, [orderId]);
      updated = await client.query(`UPDATE orders SET status = 'returned', payment_status = 'refunded' WHERE id = $1 RETURNING *`, [orderId]);
      if (order.coupon_id) await client.query('UPDATE coupons SET used_count = GREATEST(used_count - 1, 0) WHERE id = $1', [order.coupon_id]);
      const items = await client.query('SELECT product_id, quantity FROM order_items WHERE order_id = $1', [orderId]);
      for (const it of items.rows) {
        if (it.product_id) await client.query('UPDATE products SET stock = stock + $2 WHERE id = $1', [it.product_id, it.quantity]);
      }
    } else if (status === 'delivered' && order.status === 'return_requested') {
      // return rejected: back to delivered (delivered_at is kept)
      updated = await client.query(`UPDATE orders SET status = 'delivered' WHERE id = $1 RETURNING *`, [orderId]);
    } else if (status === 'delivered') {
      updated = await client.query(`UPDATE orders SET status = 'delivered', delivered_at = NOW() WHERE id = $1 RETURNING *`, [orderId]);
    } else {
      updated = await client.query(`UPDATE orders SET status = $2 WHERE id = $1 RETURNING *`, [orderId, status]);
    }
    await client.query('COMMIT');

    const buyer = (await pool.query('SELECT name, email FROM users WHERE id = $1', [order.user_id])).rows[0];
    if (buyer) sendOrderStatusUpdate(buyer, updated.rows[0], status);
    return updated.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
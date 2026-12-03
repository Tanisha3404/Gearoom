import crypto from 'node:crypto';
import { env } from './env.js';
import { HttpError } from '../utils/asyncHandler.js';

const API = 'https://api.razorpay.com/v1';

// false when no keys are set -> the app falls back to the DEMO payment (development only)
export const razorpayEnabled = Boolean(env.razorpayKeyId && env.razorpayKeySecret);

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Creates a payment "order" at Razorpay
export async function createRazorpayOrder({ amountPaise, receipt, notes }) {
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  const res = await fetch(`${API}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Razorpay order failed:', data?.error || res.status);
    throw new HttpError(502, data?.error?.description || 'Could not start the payment. Please try again.');
  }
  return data; // { id: 'order_xxx', amount, currency, ... }
}

// After paying, the browser gets { order_id, payment_id, signature }
export const verifyPaymentSignature = (orderId, paymentId, signature) =>
  safeEqual(hmac(env.razorpayKeySecret, `${orderId}|${paymentId}`), signature);

// Razorpay signs webhook calls with the webhook secret 
export const verifyWebhookSignature = (rawBody, signature) =>
  safeEqual(hmac(env.razorpayWebhookSecret, rawBody), signature);

// Refunds a payment (full amount); used when a customer cancels a paid order
export async function refundRazorpayPayment(paymentId, amountPaise) {
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  const res = await fetch(`${API}/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({ amount: amountPaise }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Razorpay refund failed:', data?.error || res.status);
    throw new HttpError(502, 'The refund could not be started. Please try again or contact support.');
  }
  return data;
}
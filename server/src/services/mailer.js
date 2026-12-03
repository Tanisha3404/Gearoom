import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const smtpEnabled = Boolean(env.smtpHost);

const transporter = smtpEnabled
  ? nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
    })
  : null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => `Rs. ${Number(n).toLocaleString('en-IN')}`;


export async function sendMail({ to, subject, html, text }) {
  if (!to) return;
  if (!transporter) {
    console.log(`\n[email -> ${to}] ${subject}\n${text}\n`);
    return;
  }
  try {
    await transporter.sendMail({ from: env.mailFrom, to, subject, html, text });
  } catch (err) {
    console.error('Email failed:', err.message);
  }
}

// Same layout for every email.
function layout(title, bodyHtml) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">
  <h2 style="color:#168a47;margin-bottom:4px">Gearoom</h2>
  <h3 style="margin-top:0">${esc(title)}</h3>
  ${bodyHtml}
  <p style="color:#888;font-size:12px;margin-top:32px">Gearoom is a fictional demo store built for a portfolio project.</p>
</div>`;
}

function itemsTable(items) {
  const rows = items
    .map((i) => `<tr><td style="padding:4px 0">${esc(i.product_name)} &times; ${i.quantity}</td><td style="text-align:right">${inr(i.price * i.quantity)}</td></tr>`)
    .join('');
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>`;
}

export function sendOrderConfirmation(user, order, items) {
  const subject = `Order #${order.id} confirmed - Gearoom`;
  const text = `Hi ${user.name}, thanks for your order #${order.id} (invoice ${order.invoice_number}).\nTotal paid: ${inr(order.total)}\nDelivering to: ${order.ship_name}, ${order.ship_address}`;
  const html = layout(`Thanks ${user.name}, your order is confirmed!`, `
    <p>Order <b>#${order.id}</b> &middot; Invoice <b>${esc(order.invoice_number)}</b></p>
    ${itemsTable(items)}
    <p style="font-size:14px">Shipping: ${Number(order.shipping_fee) === 0 ? 'Free' : inr(order.shipping_fee)}<br><b>Total paid: ${inr(order.total)}</b></p>
    <p style="font-size:14px"><b>Delivering to</b><br>${esc(order.ship_name)} &middot; ${esc(order.ship_phone)}<br>${esc(order.ship_address)}</p>
    <p><a href="${env.clientUrls[0]}/orders/${order.id}" style="color:#168a47">View your order</a></p>`);
  return sendMail({ to: user.email, subject, html, text });
}

export function sendOrderCancelled(user, order) {
  const subject = `Order #${order.id} cancelled - Gearoom`;
  const text = `Hi ${user.name}, your order #${order.id} was cancelled. A refund of ${inr(order.total)} has been started and usually reaches you in 5-7 working days.`;
  const html = layout('Your order was cancelled', `
    <p>Hi ${esc(user.name)}, order <b>#${order.id}</b> has been cancelled.</p>
    <p>A refund of <b>${inr(order.total)}</b> has been started. It usually reaches your account in 5-7 working days.</p>`);
  return sendMail({ to: user.email, subject, html, text });
}

export function sendReturnRequested(user, order) {
  const subject = `Return request received for order #${order.id} - Gearoom`;
  const text = `Hi ${user.name}, we received your return request for order #${order.id}. We will contact you with the next steps.`;
  const html = layout('We received your return request', `
    <p>Hi ${esc(user.name)}, we received your return request for order <b>#${order.id}</b>.</p>
    <p>Our team will review it and contact you with the next steps.</p>`);
  return sendMail({ to: user.email, subject, html, text });
}

export function sendPasswordReset(email, link) {
  const subject = 'Reset your Gearoom password';
  const text = `Use this link to reset your password (valid for 1 hour):\n${link}\nIf you did not ask for this, ignore this email.`;
  const html = layout('Reset your password', `
    <p>Click the button below to choose a new password. The link is valid for 1 hour.</p>
    <p><a href="${esc(link)}" style="background:#168a47;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Reset password</a></p>
    <p style="font-size:13px;color:#555">If you did not ask for this, you can ignore this email.</p>`);
  return sendMail({ to: email, subject, html, text });
}

const STATUS_TEXT = {
  packed: ['is packed', 'Your order has been packed and will ship soon.'],
  shipped: ['has shipped', 'Your order is on its way.'],
  delivered: ['was delivered', 'Your order has been delivered. You can now review the products you bought, and you can request a return within 7 days.'],
  returned: ['return was approved', 'Your return was approved and a refund has been started. It usually reaches you in 5-7 working days.'],
};

export function sendOrderStatusUpdate(user, order, status) {
  const info = STATUS_TEXT[status];
  if (!info) return Promise.resolve();
  const subject = `Order #${order.id} ${info[0]} - Gearoom`;
  const text = `Hi ${user.name}, order #${order.id} ${info[0]}. ${info[1]}`;
  const html = layout(`Order #${order.id} ${info[0]}`, `
    <p>Hi ${esc(user.name)}, ${esc(info[1])}</p>
    <p><a href="${env.clientUrls[0]}/orders/${order.id}" style="color:#168a47">View your order</a></p>`);
  return sendMail({ to: user.email, subject, html, text });
}
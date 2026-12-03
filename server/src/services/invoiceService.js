import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';
import { HttpError } from '../utils/asyncHandler.js';

// PDFKit's built-in fonts have no rupee sign, so amounts are written as "Rs. 1,299.00"
const money = (n) => `Rs. ${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

// loads what the invoice needs; userId = the customer (must own the order); pass null for an admin
export async function loadInvoiceData(orderId, userId) {
  const { rows } = await query(
    `SELECT o.*, u.name AS buyer_name, u.email AS buyer_email,
            (SELECT code FROM coupons WHERE id = o.coupon_id) AS coupon_code
     FROM orders o JOIN users u ON u.id = o.user_id
     WHERE o.id = $1 ${userId ? 'AND o.user_id = $2' : ''}`,
    userId ? [orderId, userId] : [orderId]
  );
  const order = rows[0];
  if (!order) throw new HttpError(404, 'Order not found');
  if (!order.invoice_number) throw new HttpError(400, 'An invoice is created once the payment is complete');
  const items = (await query('SELECT product_name, sku, price::float AS price, quantity FROM order_items WHERE order_id = $1 ORDER BY id', [orderId])).rows;
  return { order, items };
}

// draws the invoice and streams it into `res`
export function streamInvoice(res, { order, items }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${order.invoice_number}.pdf"`);
  doc.pipe(res);

  const GREEN = '#168a47';
  const GREY = '#6b7280';
  const left = 50;
  const right = 545;

  // header
  doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(24).text('Gearoom', left, 50);
  doc.fillColor(GREY).font('Helvetica').fontSize(9).text('Find the part that fits your ride', left, 78);
  doc.fillColor('#111827').font('Helvetica-Bold').fontSize(18).text('INVOICE', left, 50, { width: right - left, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor(GREY)
    .text(`Invoice no: ${order.invoice_number}`, left, 74, { width: right - left, align: 'right' })
    .text(`Date: ${date(order.created_at)}`, { width: right - left, align: 'right' })
    .text(`Order no: #${order.id}`, { width: right - left, align: 'right' });
  doc.moveTo(left, 120).lineTo(right, 120).strokeColor('#e5e7eb').stroke();

  // bill to
  doc.fillColor(GREY).font('Helvetica-Bold').fontSize(9).text('BILL TO / SHIP TO', left, 134);
  doc.fillColor('#111827').font('Helvetica-Bold').fontSize(11).text(order.ship_name, left, 148);
  doc.font('Helvetica').fontSize(10).fillColor('#374151')
    .text(order.ship_address, left, 164, { width: 260 })
    .text(`Phone: ${order.ship_phone}`)
    .text(order.buyer_email);

  // items table
  let y = 240;
  doc.rect(left, y, right - left, 22).fill('#f3f4f6');
  doc.fillColor('#374151').font('Helvetica-Bold').fontSize(9);
  doc.text('ITEM', left + 8, y + 7, { width: 260 });
  doc.text('PRICE', 320, y + 7, { width: 70, align: 'right' });
  doc.text('QTY', 395, y + 7, { width: 40, align: 'right' });
  doc.text('AMOUNT', 440, y + 7, { width: right - 448, align: 'right' });
  y += 30;

  doc.font('Helvetica').fontSize(10).fillColor('#111827');
  for (const it of items) {
    if (y > 700) { doc.addPage(); y = 60; }
    const nameHeight = doc.heightOfString(it.product_name, { width: 260 });
    doc.text(it.product_name, left + 8, y, { width: 260 });
    doc.fillColor(GREY).fontSize(8).text(`SKU ${it.sku}`, left + 8, y + nameHeight + 1, { width: 260 });
    doc.fillColor('#111827').fontSize(10);
    doc.text(money(it.price), 320, y, { width: 70, align: 'right' });
    doc.text(String(it.quantity), 395, y, { width: 40, align: 'right' });
    doc.text(money(it.price * it.quantity), 440, y, { width: right - 448, align: 'right' });
    y += nameHeight + 18;
    doc.moveTo(left, y - 6).lineTo(right, y - 6).strokeColor('#f3f4f6').stroke();
  }

  // totals
  if (y > 640) { doc.addPage(); y = 60; }
  y += 6;
  const row = (label, value, bold = false, color = '#111827') => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor(color);
    doc.text(label, 270, y, { width: 160, lineBreak: false });
    doc.text(value, 430, y, { width: right - 430, align: 'right' });
    y += bold ? 22 : 18;
  };
  row('Subtotal', money(order.subtotal));
  if (Number(order.discount) > 0) row(`Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`, `- ${money(order.discount)}`, false, GREEN);
  row('Shipping', Number(order.shipping_fee) === 0 ? 'Free' : money(order.shipping_fee));
  doc.moveTo(270, y).lineTo(right, y).strokeColor('#e5e7eb').stroke();
  y += 8;
  row('Total paid', money(order.total), true);

  if (order.payment_status === 'refunded') {
    doc.fillColor('#b91c1c').font('Helvetica-Bold').fontSize(10).text('This order was cancelled / returned and the amount has been refunded.', left, y + 6, { width: right - left });
  }

  // footer
  doc.fillColor(GREY).font('Helvetica').fontSize(8)
    .text('Gearoom is a fictional demo store built for a portfolio project. No real goods are sold and no real money is charged.', left, 770, { width: right - left, align: 'center' });
  doc.end();
}
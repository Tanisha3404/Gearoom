import { useState } from 'react';
import { downloadInvoice, invoiceErrorMessage } from '../../utils/invoice.js';

// downloads the invoice PDF for the given order. If the order has no invoice number, returns null. Otherwise, renders a button that downloads the invoice when clicked. If an error occurs during download, displays an error message below the button.
export default function InvoiceButton({ order, admin = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!order.invoice_number) return null;

  const click = async () => {
    setBusy(true); setError('');
    try {
      await downloadInvoice(`${admin ? '/admin' : ''}/orders/${order.id}/invoice`, `${order.invoice_number}.pdf`);
    } catch (err) { setError(await invoiceErrorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" className="btn-outline !py-1.5" disabled={busy} onClick={click}>{busy ? 'Preparing…' : '⬇ Download invoice (PDF)'}</button>
      {error && <span role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</span>}
    </span>
  );
}
import api from '../api/client.js';

// the invoice is a protected PDF
export async function downloadInvoice(path, fileName = 'invoice.pdf') {
  const res = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// with responseType 'blob' an error message arrives as a Blob too; this reads it
export async function invoiceErrorMessage(err) {
  try {
    const text = await err.response.data.text();
    return JSON.parse(text).message || 'Could not download the invoice';
  } catch {
    return 'Could not download the invoice';
  }
}
import { useState } from 'react';

const CONTACT_EMAIL = 'support@gearoom.example';

const FAQ = [
  ['How much is shipping?', 'Shipping is free on orders of ₹1000 or more. Below that, it is a flat ₹60.'],
  ['Can I return a part?', 'Yes. Once your order is delivered you have 7 days to request a return from the order page. After we approve it, the refund goes back to your original payment method.'],
  ['Can I cancel an order?', 'You can cancel from the order page while it is still placed or packed. Once it has shipped, use the return option after delivery.'],
  ['How do I know a part fits my car?', 'Add your vehicle in My Garage. Every product then shows whether it fits your make, model and year.'],
];

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const subject = form.subject.trim() || 'Message from the Gearoom website';
    const body = `${form.message}\n\n— ${form.name} (${form.email})`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">Contact us</h1>
      <p className="mt-1 text-gray-600">Questions about a part, an order or a return? We are happy to help.</p>

      <div className="mt-8 grid gap-8 md:grid-cols-5">
        <form onSubmit={submit} className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 md:col-span-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="mb-1 block text-sm font-semibold">Your name</label>
              <input id="c-name" className="input" required value={form.name} onChange={set('name')} />
            </div>
            <div>
              <label htmlFor="c-email" className="mb-1 block text-sm font-semibold">Your email</label>
              <input id="c-email" type="email" className="input" required value={form.email} onChange={set('email')} />
            </div>
          </div>
          <div>
            <label htmlFor="c-subject" className="mb-1 block text-sm font-semibold">Subject</label>
            <input id="c-subject" className="input" value={form.subject} onChange={set('subject')} />
          </div>
          <div>
            <label htmlFor="c-message" className="mb-1 block text-sm font-semibold">Message</label>
            <textarea id="c-message" className="input min-h-32" required value={form.message} onChange={set('message')} />
          </div>
          <button className="btn-primary">Send message</button>
          <p className="text-xs text-gray-500">This opens your email app with the message ready to send.</p>
        </form>

        <aside className="space-y-4 md:col-span-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 text-sm">
            <h2 className="font-bold">Get in touch</h2>
            <p className="mt-2"><span className="text-gray-500">Email</span><br /><a className="font-semibold text-brand-700 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
            <p className="mt-3"><span className="text-gray-500">Support hours</span><br />Mon–Sat, 10:00 – 18:00 IST</p>
            <p className="mt-3"><span className="text-gray-500">Reply time</span><br />Within 1 working day</p>
          </div>
        </aside>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Frequently asked questions</h2>
        <div className="mt-4 space-y-2">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-xl border border-gray-200 bg-white p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-sm text-gray-600">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
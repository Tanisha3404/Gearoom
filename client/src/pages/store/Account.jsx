import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../utils/errors.js';

const card = 'rounded-xl border border-gray-200 bg-white p-5';
const label = 'mb-1 block text-sm font-semibold';
const EMPTY_ADDRESS = { full_name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', is_default: false };

function Notice({ error, note }) {
  if (error) return <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>;
  if (note) return <p role="status" className="mt-3 text-sm font-semibold text-brand-700">{note}</p>;
  return null;
}

function ProfileCard() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setNote('');
    try {
      const { data } = await api.patch('/auth/profile', { name, phone });
      updateUser(data.user);
      setNote('Profile saved.');
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className={card}>
      <h2 className="text-lg font-bold">Profile</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="acc-name" className={label}>Name</label>
          <input id="acc-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="acc-phone" className={label}>Phone (optional)</label>
          <input id="acc-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="acc-email" className={label}>Email</label>
          <input id="acc-email" className="input bg-gray-50 text-gray-500" value={user?.email || ''} readOnly />
          <p className="mt-1 text-xs text-gray-500">Your email is your login, so it cannot be changed here.</p>
        </div>
      </div>
      <button className="btn-primary mt-4" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      <Notice error={error} note={note} />
    </form>
  );
}

function PasswordCard() {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setError(''); setNote('');
    if (form.next.length < 8) return setError('New password must be at least 8 characters');
    if (form.next !== form.confirm) return setError('The new passwords do not match');
    setBusy(true);
    try {
      await api.post('/auth/change-password', { currentPassword: form.current, newPassword: form.next });
      setForm({ current: '', next: '', confirm: '' });
      setNote('Password changed.');
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <form onSubmit={save} className={card}>
      <h2 className="text-lg font-bold">Change password</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="pw-current" className={label}>Current password</label>
          <input id="pw-current" type="password" className="input" autoComplete="current-password" required value={form.current} onChange={set('current')} />
        </div>
        <div>
          <label htmlFor="pw-next" className={label}>New password</label>
          <input id="pw-next" type="password" className="input" autoComplete="new-password" required value={form.next} onChange={set('next')} />
        </div>
        <div>
          <label htmlFor="pw-confirm" className={label}>Confirm new password</label>
          <input id="pw-confirm" type="password" className="input" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} />
        </div>
      </div>
      <button className="btn-primary mt-4" disabled={busy}>{busy ? 'Updating…' : 'Change password'}</button>
      <Notice error={error} note={note} />
    </form>
  );
}

function AddressForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (initial.id) await api.put(`/addresses/${initial.id}`, form);
      else await api.post('/addresses', form);
      await onSaved();
    } catch (err) { setError(getErrorMessage(err)); setBusy(false); }
  };

  const field = (name, text, extra = '', props = {}) => (
    <div className={extra}>
      <label htmlFor={`ad-${name}`} className={label}>{text}</label>
      <input id={`ad-${name}`} name={name} className="input" value={form[name] || ''} onChange={onChange} {...props} />
    </div>
  );

  return (
    <form onSubmit={save} className="mt-3 grid gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2" noValidate>
      {field('full_name', 'Full name', '', { autoComplete: 'name' })}
      {field('phone', 'Phone', '', { autoComplete: 'tel' })}
      {field('line1', 'Address', 'sm:col-span-2', { placeholder: 'House no., street, area', autoComplete: 'address-line1' })}
      {field('line2', 'Landmark (optional)', 'sm:col-span-2', { autoComplete: 'address-line2' })}
      {field('city', 'City', '', { autoComplete: 'address-level2' })}
      {field('state', 'State', '', { autoComplete: 'address-level1' })}
      {field('pincode', 'Pincode', '', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code' })}
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" name="is_default" checked={Boolean(form.is_default)} disabled={Boolean(initial.is_default)} onChange={onChange} />
        Use as my default address
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function AddressesCard() {
  const [addresses, setAddresses] = useState(null);
  const [mode, setMode] = useState(null); // null | 'new' | address id being edited
  const [error, setError] = useState('');

  const load = () => api.get('/addresses').then((r) => setAddresses(r.data.addresses)).catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, []);

  const saved = async () => { setMode(null); await load(); };
  const remove = async (a) => {
    if (!window.confirm('Remove this address?')) return;
    setError('');
    try { await api.delete(`/addresses/${a.id}`); await load(); } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Saved addresses</h2>
        {mode !== 'new' && <button className="btn-outline !py-1" onClick={() => setMode('new')}>+ Add address</button>}
      </div>
      <Notice error={error} />
      {mode === 'new' && <AddressForm initial={EMPTY_ADDRESS} onSaved={saved} onCancel={() => setMode(null)} />}
      {!addresses && !error && <div className="mt-3 h-20 animate-pulse rounded bg-gray-200" />}
      {addresses && addresses.length === 0 && mode !== 'new' && <p className="mt-3 text-sm text-gray-500">No saved addresses yet. They also get saved when you check out.</p>}
      <ul className="mt-3 space-y-3">
        {(addresses || []).map((a) => (mode === a.id ? (
          <li key={a.id}><AddressForm initial={a} onSaved={saved} onCancel={() => setMode(null)} /></li>
        ) : (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-gray-200 p-3 text-sm">
            <div>
              <p className="font-bold">
                {a.full_name}
                {a.is_default && <span className="ml-2 rounded bg-brand-100 px-1.5 py-0.5 text-xs font-bold text-brand-700">Default</span>}
              </p>
              <p className="text-gray-600">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
              <p className="text-gray-600">{a.city}, {a.state} {a.pincode}</p>
              <p className="text-gray-600">Phone: {a.phone}</p>
            </div>
            <div className="space-x-3 whitespace-nowrap">
              <button className="font-semibold text-brand-700 hover:underline" onClick={() => setMode(a.id)}>Edit</button>
              <button className="font-semibold text-red-600 hover:underline" onClick={() => remove(a)}>Remove</button>
            </div>
          </li>
        )))}
      </ul>
    </section>
  );
}

export default function Account() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">My account</h1>
          <p className="mt-1 text-gray-600">Signed in as {user?.email}</p>
        </div>
        <button className="btn-outline" onClick={logout}>Log out</button>
      </div>

      <nav aria-label="Account shortcuts" className="mt-6 grid gap-3 sm:grid-cols-3">
        {[['/orders', 'My orders', 'Track, cancel or return'], ['/wishlist', 'Wishlist', 'Parts saved for later'], ['/garage', 'My Garage', 'Your vehicles']].map(([to, title, sub]) => (
          <Link key={to} to={to} className="rounded-xl border border-gray-200 bg-white p-4 transition hover:border-brand-500 hover:shadow-sm">
            <span className="block font-bold">{title}</span>
            <span className="text-sm text-gray-500">{sub}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-6 space-y-6">
        <ProfileCard />
        <PasswordCard />
        <AddressesCard />
      </div>
    </div>
  );
}
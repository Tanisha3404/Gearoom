import { useEffect, useRef, useState } from 'react';
import api from '../../api/client.js';
import { getErrorMessage } from '../../utils/errors.js';


function Manager({ title, path, listKey, withImage }) {
  const [items, setItems] = useState(null);
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [editing, setEditing] = useState(null); // item being edited
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = () => api.get(path).then((r) => setItems(r.data[listKey])).catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => { setEditing(null); setName(''); setImage(''); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const body = withImage ? { name, image_url: image } : { name };
    try {
      if (editing) await api.put(`${path}/${editing.id}`, body);
      else await api.post(path, body);
      reset(); await load();
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  // upload an image to the server, which returns a URL for it
  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true); setError('');
    try {
      const data = new FormData();
      data.append('images', file);
      const r = await api.post('/admin/uploads', data);
      setImage(r.data.urls[0]);
    } catch (err) { setError(getErrorMessage(err)); } finally { setUploading(false); }
  };

  const remove = async (item) => {
    const note = item.product_count ? ` Its ${item.product_count} product(s) will have no ${title.toLowerCase().slice(0, -1)}.` : '';
    if (!window.confirm(`Delete "${item.name}"?${note}`)) return;
    try { await api.delete(`${path}/${item.id}`); await load(); } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-xl font-bold">{title}</h2>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
        <input className="input !w-48 flex-1" required placeholder={`${title.slice(0, -1)} name`} value={name} onChange={(e) => setName(e.target.value)} />
        {withImage && (
          <>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} aria-label="Choose a category image" />
            <button type="button" className="btn-outline whitespace-nowrap" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? 'Uploading…' : '⬆ Upload image'}
            </button>
          </>
        )}
        <button className="btn-primary" disabled={busy || uploading}>{editing ? 'Save' : 'Add'}</button>
        {editing && <button type="button" className="btn-outline" onClick={reset}>Cancel</button>}
        {withImage && image && (
          <div className="flex basis-full items-center gap-3">
            <img src={image} alt="Category" className="h-16 w-16 rounded border border-gray-200 bg-white object-contain" />
            <button type="button" className="text-sm font-semibold text-red-600 hover:underline" onClick={() => setImage('')}>Remove image</button>
          </div>
        )}
      </form>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
      {!items ? <div className="mt-4 h-24 animate-pulse rounded bg-gray-200" /> : (
        <ul className="mt-3 divide-y divide-gray-100">
          {items.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="flex items-center gap-3">
                {title === 'Categories' && (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-gray-200 bg-white">
                    {i.image_url && <img src={i.image_url} alt="" className="h-full w-full object-contain" />}
                  </span>
                )}
                <span><b>{i.name}</b> <span className="text-gray-500">· {i.product_count} product{i.product_count === 1 ? '' : 's'}</span></span>
              </span>
              <span className="space-x-3 whitespace-nowrap">
                <button className="font-semibold text-brand-700 hover:underline" onClick={() => { setEditing(i); setName(i.name); setImage(i.image_url || ''); }}>Edit</button>
                <button className="font-semibold text-red-600 hover:underline" onClick={() => remove(i)}>Delete</button>
              </span>
            </li>
          ))}
          {items.length === 0 && <li className="py-3 text-sm text-gray-500">Nothing here yet.</li>}
        </ul>
      )}
    </section>
  );
}

export default function AdminCategories() {
  return (
    <div>
      <h1 className="text-3xl font-extrabold">Categories &amp; Brands</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Manager title="Categories" path="/admin/categories" listKey="categories" withImage />
        <Manager title="Brands" path="/admin/brands" listKey="brands" />
      </div>
    </div>
  );
}
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import { getErrorMessage } from '../../utils/errors.js';
import ImageUploader from '../../components/admin/ImageUploader.jsx';

const EMPTY = {
  name: '', sku: '', description: '', price: '', mrp: '', stock: 0, category_id: '', brand_id: '',
  specs: '{}', images: [], is_active: true, is_featured: false,
};

function Field({ label, children, hint }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <div className="mt-1 font-normal">{children}</div>
      {hint && <span className="text-xs font-normal text-gray-500">{hint}</span>}
    </label>
  );
}

// Used for both "Add product" (/admin/products/new) and "Edit product" (/admin/products/:id)
export default function ProductForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/categories').then((r) => setCategories(r.data.categories)).catch(() => {});
    api.get('/admin/brands').then((r) => setBrands(r.data.brands)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!editing) return;
    api.get(`/admin/products/${id}`)
      .then((r) => {
        const p = r.data.product;
        setForm({
          ...EMPTY, ...p,
          mrp: p.mrp ?? '', description: p.description || '', category_id: p.category_id ?? '', brand_id: p.brand_id ?? '',
          specs: JSON.stringify(p.specs || {}, null, 2), images: p.images,
        });
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id, editing]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setError('');
    const body = {
      name: form.name, sku: form.sku, description: form.description,
      price: form.price, mrp: form.mrp, stock: Number(form.stock),
      category_id: form.category_id, brand_id: form.brand_id,
      specs: form.specs, images: form.images,
      is_active: form.is_active, is_featured: form.is_featured,
    };
    try {
      if (editing) await api.put(`/admin/products/${id}`, body);
      else await api.post('/admin/products', body);
      navigate('/admin/products');
    } catch (err) {
      setError(getErrorMessage(err));
      window.scrollTo(0, 0);
    } finally { setSaving(false); }
  };

  if (loading) return <div className="h-64 animate-pulse rounded-xl bg-gray-200" />;

  return (
    <form onSubmit={submit} className="max-w-3xl">
      <Link to="/admin/products" className="text-sm text-gray-500 hover:text-brand-600">← Products</Link>
      <h1 className="mt-1 text-3xl font-extrabold">{editing ? 'Edit product' : 'Add product'}</h1>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Name"><input className="input" required value={form.name} onChange={set('name')} /></Field></div>
        <Field label="SKU" hint="Unique code, e.g. BR-004"><input className="input" required value={form.sku} onChange={set('sku')} /></Field>
        <Field label="Stock"><input className="input" type="number" min="0" step="1" required value={form.stock} onChange={set('stock')} /></Field>
        <Field label="Price (₹)"><input className="input" type="number" min="0" step="0.01" required value={form.price} onChange={set('price')} /></Field>
        <Field label="MRP (₹)" hint="Optional. Shown struck-through with a % off badge."><input className="input" type="number" min="0" step="0.01" value={form.mrp} onChange={set('mrp')} /></Field>
        <Field label="Category">
          <select className="input" value={form.category_id} onChange={set('category_id')}>
            <option value="">— None —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Brand">
          <select className="input" value={form.brand_id} onChange={set('brand_id')}>
            <option value="">— None —</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </Field>
        <div className="sm:col-span-2"><Field label="Description"><textarea className="input min-h-28" maxLength={5000} value={form.description} onChange={set('description')} /></Field></div>
        <div className="sm:col-span-2">
          <Field label="Image links" hint="One link per line (http or https). The first one is the main image. Cloudinary upload comes later.">
            <textarea className="input min-h-24 font-mono text-xs" value={form.imagesText} onChange={set('imagesText')} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <p className="text-sm font-semibold">Images</p>
          <p className="mb-2 text-xs text-gray-500">The first image is the main one shown on cards. Use the arrows to reorder.</p>
          <ImageUploader images={form.images} onChange={(images) => setForm((f) => ({ ...f, images }))} />
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Visible in the store</label>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.is_featured} onChange={set('is_featured')} /> Featured on home page</label>
      </div>

      <div className="mt-6 flex gap-3">
        <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create product'}</button>
        <Link to="/admin/products" className="btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
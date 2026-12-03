import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client.js';
import { useGarage, vehicleLabel } from '../../context/GarageContext.jsx';
import ProductCard, { ProductGridSkeleton } from '../../components/product/ProductCard.jsx';

const SORT_OPTIONS = [
  ['newest', 'Newest'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['rating', 'Top rated'],
  ['name', 'Name A–Z'],
];

export default function Products() {
  // all filters live in the URL (?category=brakes&sort=price_asc), so pages can be shared and the back button works
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const brand = params.get('brand') || '';
  const sort = params.get('sort') || 'newest';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const inStock = params.get('inStock') === 'true';
  const vehicle = params.get('vehicle') || ''; // vehicle id: show only parts that fit it
  const { active } = useGarage();
  const page = Number(params.get('page')) || 1;

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [data, setData] = useState(null); // { products, total, pages } or null while loading
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [searchText, setSearchText] = useState(q);
  const [price, setPrice] = useState({ min: minPrice, max: maxPrice });

  // Change one or more filters; going to a different filter always resets to page 1
  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  // filter lists (once)
  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.categories)).catch(() => {});
    api.get('/brands').then((r) => setBrands(r.data.brands)).catch(() => {});
  }, []);

  // keep the local inputs in sync if the URL changes (e.g. clicking a category on the home page)
  useEffect(() => setSearchText(q), [q]);
  useEffect(() => setPrice({ min: minPrice, max: maxPrice }), [minPrice, maxPrice]);

  // search box: wait until the user stops typing (400 ms) before searching
  useEffect(() => {
    if (searchText === q) return undefined;
    const t = setTimeout(() => update({ q: searchText.trim() }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  // load products whenever the URL filters change
  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError('');
    api
      .get('/products', { params: { search: q, category, brand, sort, minPrice, maxPrice, inStock: inStock || undefined, vehicle: vehicle || undefined, page, limit: 12 } })
      .then((r) => !cancelled && setData(r.data))
      .catch(() => !cancelled && setError('Could not load products. Please try again.'));
    return () => { cancelled = true; };
  }, [q, category, brand, sort, minPrice, maxPrice, inStock, vehicle, page]);

  const activeFilters = [q, category, brand, minPrice, maxPrice, inStock, vehicle].filter(Boolean).length;

  const filterPanel = (
    <aside className="space-y-6 rounded-xl border border-gray-200 bg-white p-4">
        <div>
        <h3 className="mb-2 font-bold">My vehicle</h3>
        {active ? (
          <label className="flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" className="mt-1" checked={vehicle === String(active.id)} onChange={(e) => update({ vehicle: e.target.checked ? String(active.id) : '' })} />
            <span>Only parts that fit my {vehicleLabel(active)}</span>
          </label>
        ) : (
          <p className="text-sm text-gray-600"><Link to="/" className="font-semibold text-brand-700 underline">Choose your vehicle</Link> to see only the parts that fit it.</p>
        )}
        {vehicle && (!active || vehicle !== String(active.id)) && (
          <button className="mt-2 text-sm font-semibold text-brand-700 underline" onClick={() => update({ vehicle: '' })}>Showing parts for a chosen vehicle. Show all parts</button>
        )}
      </div>
      <div>
        <h3 className="mb-2 font-bold">Category</h3>
        <ul className="space-y-1 text-sm">
          <li>
            <button className={`w-full text-left ${!category ? 'font-bold text-brand-700' : 'hover:text-brand-600'}`} onClick={() => update({ category: '' })}>
              All categories
            </button>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <button
                className={`flex w-full justify-between text-left ${category === c.slug ? 'font-bold text-brand-700' : 'hover:text-brand-600'}`}
                onClick={() => update({ category: c.slug })}
              >
                <span>{c.name}</span><span className="text-gray-400">{c.product_count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <label htmlFor="brand" className="mb-2 block font-bold">Brand</label>
        <select id="brand" className="input" value={brand} onChange={(e) => update({ brand: e.target.value })}>
          <option value="">All brands</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div>
        <h3 className="mb-2 font-bold">Price (₹)</h3>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); update({ minPrice: price.min, maxPrice: price.max }); }}
        >
          <input type="number" min="0" placeholder="Min" aria-label="Minimum price" className="input !px-2" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} />
          <span>–</span>
          <input type="number" min="0" placeholder="Max" aria-label="Maximum price" className="input !px-2" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} />
          <button type="submit" className="btn-outline !px-3">Go</button>
        </form>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={inStock} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} />
        In stock only
      </label>

      {activeFilters > 0 && (
        <button className="btn-outline w-full" onClick={() => { setSearchText(''); setParams({}); }}>Clear all filters</button>
      )}
    </aside>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Shop all parts</h1>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search parts, e.g. brake pads"
          aria-label="Search parts"
          className="input basis-full md:max-w-md md:flex-1 md:basis-auto"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <select aria-label="Sort by" className="input !w-auto" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
          {SORT_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <button className="btn-outline md:hidden" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
          Filters{activeFilters > 0 ? ` (${activeFilters})` : ''}
        </button>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[240px_1fr]">
        <div className={`${showFilters ? 'block' : 'hidden'} md:block`}>{filterPanel}</div>

        <section>
          {data && <p className="mb-3 text-sm text-gray-500">{data.total} {data.total === 1 ? 'part' : 'parts'} found{vehicle && active && vehicle === String(active.id) ? ` that fit your ${vehicleLabel(active)}` : vehicle ? ' that fit the chosen vehicle' : ''}</p>}

          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {data === null && !error && <ProductGridSkeleton count={6} />}
            {data?.products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>

          {data && data.products.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
              <p className="font-bold">No parts match your search.</p>
              <p className="mt-1 text-sm text-gray-500">Try a different word or clear some filters.</p>
              <button className="btn-primary mt-4" onClick={() => { setSearchText(''); setParams({}); }}>Clear filters</button>
            </div>
          )}

          {data && data.pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
              <button className="btn-outline" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Previous</button>
              <span className="text-sm font-semibold">Page {data.page} of {data.pages}</span>
              <button className="btn-outline" disabled={page >= data.pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
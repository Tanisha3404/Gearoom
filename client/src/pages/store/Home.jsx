
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/client.js';
import { useGarage, vehicleLabel } from '../../context/GarageContext.jsx';
import VehicleSelector from '../../components/garage/VehicleSelector.jsx';
import AnimatedLogo from '../../components/common/AnimatedLogo.jsx';
import ProductCard, { ProductGridSkeleton } from '../../components/product/ProductCard.jsx';

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState(null);
  const [error, setError] = useState(false);

  const navigate = useNavigate();
  const { active, selectVehicle } = useGarage();

  // Fetch categories
  useEffect(() => {
    api.get('/categories')
      .then((r) => setCategories(r.data.categories))
      .catch(() => setError(true));
  }, []);

  // Fetch featured products based on selected vehicle
  useEffect(() => {
    setFeatured(null);

    api.get('/products/featured', {
      params: { vehicle: active?.id }
    })
      .then((r) => setFeatured(r.data.products))
      .catch(() => setError(true));
  }, [active?.id]);

  // Select vehicle and navigate to compatible products
  const chooseVehicle = async (v) => {
    await selectVehicle(v);
    navigate(`/products?vehicle=${v.id}`);
  };

  return (
    <>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-brand-50 to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 md:grid-cols-2 md:py-20">

          <div>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
              Find the part that{' '}
              <span className="text-brand-600">
                fits your ride
              </span>
            </h1>

            <p className="mt-4 max-w-md text-gray-600">
              Pick your vehicle once and shop only the brakes,
              batteries, tyres and more that actually fit it.
            </p>

            {/* Vehicle Selector */}
            <div className="mt-6 rounded-xl bg-white p-4 shadow">

              {active && (
                <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span>
                    Shopping for <b>{vehicleLabel(active)}</b>
                  </span>

                  <Link
                    to={`/products?vehicle=${active.id}`}
                    className="font-semibold text-brand-700 underline"
                  >
                    Shop parts that fit
                  </Link>
                </p>
              )}

              <p className="mb-2 text-sm font-bold">
                {active ? 'Change your vehicle' : 'Select your vehicle'}
              </p>

              <VehicleSelector
                submitText="Find parts"
                onSelect={chooseVehicle}
              />
            </div>
          </div>

          <AnimatedLogo
            variant="lively"
            className="mx-auto hidden w-full max-w-md md:block"
          />

        </div>
      </section>

      {/* Shop by Category */}
      <section className="mx-auto max-w-7xl px-4 py-12">

        <h2 className="mb-6 text-2xl font-extrabold">
          Shop by category
        </h2>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">

          {/* Loading Placeholder */}
          {categories.length === 0 && !error &&
            Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl bg-gray-200"
              />
            ))
          }

          {/* Category Cards */}
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/products?category=${c.slug}`}
              className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow sm:flex-row sm:gap-3 sm:text-left"
              >
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
              {c.image_url
              ? <img src={c.image_url} alt="" loading="lazy" className="h-full w-full object-contain" />
              : <span aria-hidden="true" className="text-3xl text-gray-300">⚙</span>}
              </span>
              <span className="min-w-0">
              <span className="block break-words font-bold leading-tight">{c.name}</span>
              <span className="text-xs text-gray-500">{c.product_count} parts</span>
              </span>
            </Link>
          ))}

        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 pb-12">

        <div className="mb-6 flex items-end justify-between">

          <h2 className="text-2xl font-extrabold">
            Featured parts
          </h2>

          <Link
            to="/products"
            className="font-semibold text-brand-700 hover:underline"
          >
            View all →
          </Link>

        </div>

        {/* Error Message */}
        {error && (
          <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load products or categories. Check that the server is running.
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">

          {featured === null && !error && (
            <ProductGridSkeleton count={4} />
          )}

          {featured?.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
            />
          ))}

          {featured?.length === 0 && !error && (
            <p className="col-span-full py-8 text-center text-gray-500">
              No featured products available right now.
            </p>
          )}

        </div>
      </section>
    </>
  );
}

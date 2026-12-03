import { Link } from 'react-router-dom';
import { discountPercent, formatPrice } from '../../utils/format.js';
import Stars from './Stars.jsx';
import WishlistButton from './WishlistButton.jsx';

export default function ProductCard({ product }) {
  const off = discountPercent(product.price, product.mrp);
  const outOfStock = product.stock <= 0;

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md"
    >
      <div className="relative aspect-square overflow-hidden bg-white">
        {product.image && (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
          />
        )}
        {product.fits === true && (
          <span className="absolute bottom-2 left-2 rounded bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">✓ Fits your vehicle</span>
        )}
        <WishlistButton productId={product.id} />
        {off > 0 && !outOfStock && (
          <span className="absolute left-2 top-2 rounded bg-accent px-2 py-0.5 text-xs font-bold text-white">{off}% OFF</span>
        )}
        {outOfStock && (
          <span className="absolute left-2 top-2 rounded bg-gray-800 px-2 py-0.5 text-xs font-bold text-white">Out of stock</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{product.brand}</p>
        <h3 className="mt-0.5 line-clamp-2 font-bold leading-snug">{product.name}</h3>
        <div className="mt-1"><Stars rating={product.rating} count={product.review_count} /></div>
        <div className="mt-auto pt-2">
          <span className="text-lg font-extrabold text-brand-700">{formatPrice(product.price)}</span>
          {off > 0 && <span className="ml-2 text-sm text-gray-400 line-through">{formatPrice(product.mrp)}</span>}
        </div>
      </div>
    </Link>
  );
}

// Grey pulsing placeholders shown while products load
export function ProductGridSkeleton({ count = 8 }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="aspect-square bg-gray-200" />
          <div className="space-y-2 p-3">
            <div className="h-3 w-1/3 rounded bg-gray-200" />
            <div className="h-4 w-4/5 rounded bg-gray-200" />
            <div className="h-5 w-1/2 rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </>
  );
}
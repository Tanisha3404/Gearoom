// Shows a rating like ★★★★☆ (rating is 0-5)
export default function Stars({ rating = 0, count }) {
  const full = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-1 text-sm" aria-label={`Rated ${rating} out of 5`}>
      <span className="text-accent">{'★'.repeat(full)}<span className="text-gray-300">{'★'.repeat(5 - full)}</span></span>
      {count !== undefined && <span className="text-gray-500">({count})</span>}
    </span>
  );
}   
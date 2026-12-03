// Previous / Next buttons for admin lists
export default function Pager({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      <button className="btn-outline !py-1" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn-outline !py-1" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}
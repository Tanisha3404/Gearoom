import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../utils/errors.js';

// Lets a logged-in customer who bought the product write / edit / delete their review
export default function ReviewForm({ productId, onChanged }) {
  const { user } = useAuth();
  const location = useLocation();
  const [info, setInfo] = useState(null); // { canReview, review }
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!user) { setInfo(null); return undefined; }
    let cancelled = false;
    api.get(`/reviews/product/${productId}`)
      .then((r) => {
        if (cancelled) return;
        setInfo(r.data);
        setRating(r.data.review?.rating || 0);
        setComment(r.data.review?.comment || '');
      })
      .catch(() => { if (!cancelled) setInfo(null); });
    return () => { cancelled = true; };
  }, [productId, user]);

  if (!user) {
    return <p className="mt-4 text-sm text-gray-600"><Link to="/login" state={{ from: location }} className="font-semibold text-brand-700 underline">Log in</Link> to review products you have bought.</p>;
  }
  if (!info) return null;
  if (!info.canReview && !info.review) {
    return <p className="mt-4 text-sm text-gray-500">Only customers who bought this product can review it.</p>;
  }

  const save = async (e) => {
    e.preventDefault();
    if (!rating) return setMsg({ type: 'error', text: 'Please choose a star rating.' });
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const r = await api.put(`/reviews/product/${productId}`, { rating, comment });
      setInfo((i) => ({ ...i, review: r.data.review }));
      setMsg({ type: 'ok', text: 'Thanks! Your review is saved.' });
      onChanged?.();
    } catch (err) {
      setMsg({ type: 'error', text: getErrorMessage(err) });
    } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!window.confirm('Delete your review?')) return;
    setBusy(true);
    try {
      await api.delete(`/reviews/product/${productId}`);
      setInfo((i) => ({ ...i, review: null }));
      setRating(0); setComment('');
      setMsg({ type: 'ok', text: 'Review deleted.' });
      onChanged?.();
    } catch (err) {
      setMsg({ type: 'error', text: getErrorMessage(err) });
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="mt-4 max-w-xl rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="font-bold">{info.review ? 'Edit your review' : 'Write a review'}</h3>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  onClick={() => setRating(n)} className={`text-3xl leading-none ${n <= rating ? 'text-accent' : 'text-gray-300'}`}>★</button>
        ))}
      </div>
      <textarea className="input mt-3 min-h-24" maxLength={1000} placeholder="Share your experience (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : info.review ? 'Update review' : 'Submit review'}</button>
        {info.review && <button type="button" className="btn-outline" onClick={remove} disabled={busy}>Delete</button>}
        {msg.text && <span role={msg.type === 'error' ? 'alert' : 'status'} className={`text-sm font-semibold ${msg.type === 'error' ? 'text-red-600' : 'text-brand-700'}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
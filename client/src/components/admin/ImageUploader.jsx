import { useRef, useState } from 'react';
import api from '../../api/client.js';
import { getErrorMessage } from '../../utils/errors.js';

const MAX_IMAGES = 8;

// Product pictures: upload files (they go to Cloudinary) or paste a link. The first picture is the main one.
// Has no <form> of its own (it sits inside the product form), so every button is type="button".
export default function ImageUploader({ images, onChange }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');

  const room = MAX_IMAGES - images.length;

  const upload = async (e) => {
    const files = [...e.target.files];
    e.target.value = ''; // so choosing the same file again still triggers onChange
    if (!files.length) return;
    if (files.length > room) return setError(`You can add ${room} more image${room === 1 ? '' : 's'} (maximum ${MAX_IMAGES}).`);
    setUploading(true); setError('');
    try {
      const data = new FormData();
      files.forEach((f) => data.append('images', f));
      const r = await api.post('/admin/uploads', data);
      onChange([...images, ...r.data.urls]);
    } catch (err) { setError(getErrorMessage(err)); } finally { setUploading(false); }
    return undefined;
  };

  const addLink = () => {
    const url = link.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) return setError('Image links must start with http:// or https://');
    if (room < 1) return setError(`Maximum ${MAX_IMAGES} images.`);
    setError(''); setLink('');
    onChange([...images, url]);
    return undefined;
  };

  const remove = (i) => onChange(images.filter((_, idx) => idx !== i));
  const move = (i, by) => {
    const next = [...images];
    const j = i + by;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div>
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((url, i) => (
            <li key={`${url}-${i}`} className="rounded-lg border border-gray-200 bg-white p-2">
              <div className="relative aspect-square overflow-hidden rounded bg-white">
                <img src={url} alt={`Product image ${i + 1}`} className="h-full w-full object-contain" />
                {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-600 px-1.5 py-0.5 text-xs font-bold text-white">Main</span>}
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="space-x-1">
                  <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-1.5 hover:bg-gray-100 disabled:opacity-30">←</button>
                  <button type="button" aria-label="Move later" disabled={i === images.length - 1} onClick={() => move(i, 1)} className="rounded px-1.5 hover:bg-gray-100 disabled:opacity-30">→</button>
                </span>
                <button type="button" className="font-semibold text-red-600 hover:underline" onClick={() => remove(i)}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={upload} aria-label="Choose images to upload" />
        <button type="button" className="btn-outline" disabled={uploading || room < 1} onClick={() => fileRef.current?.click()}>
          {uploading ? 'Uploading…' : '⬆ Upload images'}
        </button>
        <span className="text-xs text-gray-500">JPG, PNG or WebP, up to 5 MB each. {images.length}/{MAX_IMAGES} used.</span>
      </div>

      <div className="mt-3 flex gap-2">
        <input
          className="input" placeholder="…or paste an image link (https://…)" aria-label="Image link" value={link}
          onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
        />
        <button type="button" className="btn-outline whitespace-nowrap" onClick={addLink}>Add link</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
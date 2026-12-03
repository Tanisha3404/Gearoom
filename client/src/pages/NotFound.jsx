import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-5xl font-extrabold text-brand-600">404</h1>
      <p className="mt-2 text-gray-600">This page took a wrong turn.</p>
      <Link to="/" className="btn-primary mt-6">Back to home</Link>
    </div>
  );
}

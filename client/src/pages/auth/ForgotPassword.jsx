import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import AuthCard, { FormError, FormSuccess } from '../../components/common/AuthCard.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a reset link."
      footer={<Link to="/login" className="font-semibold text-brand-700 hover:underline">← Back to login</Link>}
    >
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />
        <FormSuccess message={message} />

        <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
        <input id="email" type="email" autoComplete="email" required className="input mb-6"
               value={email} onChange={(e) => setEmail(e.target.value)} />

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthCard>
  );
}
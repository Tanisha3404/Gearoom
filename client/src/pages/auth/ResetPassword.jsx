import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client.js';
import AuthCard, { FormError, FormSuccess } from '../../components/common/AuthCard.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters');
    if (password !== confirm) return setError('Passwords do not match');

    setLoading(true);
    try {
      const { data } = await api.post(`/auth/reset-password/${token}`, { password });
      setMessage(data.message);
      setTimeout(() => navigate('/login', { replace: true }), 1800);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Set a new password"
      footer={<Link to="/login" className="font-semibold text-brand-700 hover:underline">← Back to login</Link>}
    >
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />
        <FormSuccess message={message} />

        <label htmlFor="password" className="mb-1 block text-sm font-semibold">New password</label>
        <input id="password" type="password" autoComplete="new-password" required className="input mb-4"
               value={password} onChange={(e) => setPassword(e.target.value)} />

        <label htmlFor="confirm" className="mb-1 block text-sm font-semibold">Confirm new password</label>
        <input id="confirm" type="password" autoComplete="new-password" required className="input mb-6"
               value={confirm} onChange={(e) => setConfirm(e.target.value)} />

        <button type="submit" className="btn-primary w-full" disabled={loading || !!message}>
          {loading ? 'Saving…' : 'Update password'}
        </button>
      </form>
    </AuthCard>
  );
}
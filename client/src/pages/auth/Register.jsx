import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import AuthCard, { FormError } from '../../components/common/AuthCard.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    if (form.password !== form.confirm) return setError('Passwords do not match');

    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Save your vehicles, track orders and check out faster"
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link></>}
    >
      <form onSubmit={onSubmit} noValidate>
        <FormError message={error} />

        <label htmlFor="name" className="mb-1 block text-sm font-semibold">Full name</label>
        <input id="name" name="name" autoComplete="name" required className="input mb-4"
               value={form.name} onChange={onChange} />

        <label htmlFor="email" className="mb-1 block text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input mb-4"
               value={form.email} onChange={onChange} />

        <label htmlFor="password" className="mb-1 block text-sm font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required className="input mb-1"
               value={form.password} onChange={onChange} />
        <p className="mb-4 text-xs text-gray-500">At least 8 characters.</p>

        <label htmlFor="confirm" className="mb-1 block text-sm font-semibold">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="input mb-6"
               value={form.confirm} onChange={onChange} />

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthCard>
  );
}
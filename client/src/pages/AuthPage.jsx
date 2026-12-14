import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { parseError } from '../api/client';

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(form, isRegister) {
  const errors = {};
  if (isRegister && !form.name.trim()) errors.name = 'Name is required';
  if (!EMAIL_RX.test(form.email)) errors.email = 'Enter a valid email';
  if (form.password.length < 6) errors.password = 'At least 6 characters';
  return errors;
}

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validate(form, isRegister);
    setErrors(clientErrors);
    setServerError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      const { name, email, password } = form;
      await (isRegister ? register({ name, email, password }) : login({ email, password }));
      navigate('/');
    } catch (err) {
      const { message, fields } = parseError(err);
      setServerError(message);
      setErrors(fields);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card auth-card">
      <h1>{isRegister ? 'Create account' : 'Welcome back'}</h1>
      <p className="muted">Track every job application in one place.</p>
      {serverError && <div className="alert">{serverError}</div>}
      <form onSubmit={onSubmit} noValidate>
        {isRegister && (
          <Field label="Name" name="name" value={form.name} onChange={onChange} error={errors.name} />
        )}
        <Field label="Email" name="email" type="email" value={form.email} onChange={onChange} error={errors.email} />
        <Field label="Password" name="password" type="password" value={form.password} onChange={onChange} error={errors.password} />
        <button className="btn primary full" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
        </button>
      </form>
      <p className="muted small">
        {isRegister ? 'Already have an account? ' : 'New here? '}
        <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
      </p>
    </div>
  );
}

function Field({ label, error, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} className={error ? 'invalid' : ''} />
      {error && <small className="error">{error}</small>}
    </label>
  );
}

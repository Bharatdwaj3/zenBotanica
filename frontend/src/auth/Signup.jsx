import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { registerUser } from '../util/gardenersApi';
import AuthShell, { Field, FormNote, SubmitButton, inputClass } from '../components/AuthShell';

// The roles the server accepts at signup (privileged roles are assigned server-side only).
const ROLES = [
  { value: 'apprentice', label: 'Apprentice' },
  { value: 'botanist', label: 'Botanist' },
  { value: 'apprentice_botanist', label: 'Apprentice Botanist' },
  { value: 'caretaker', label: 'Caretaker' },
  { value: 'tourist', label: 'Tourist' },
  { value: 'farmer', label: 'Farmer' },
  { value: 'merchant', label: 'Merchant' },
];
// Only these roles write a name profile after their first login.
const NEEDS_PROFILE = ['apprentice', 'botanist', 'apprentice_botanist'];

export default function Signup() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    email: '',
    username: '',
    password: '',
    role: 'apprentice',
  });

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const found = {};
    if (!/^[A-Za-z0-9_.-]{3,30}$/.test(form.username.trim())) found.username = 'Use 3 to 30 letters, numbers, dots, dashes or underscores.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email address.';
    if (form.password.length < 6) found.password = 'Use at least 6 characters.';
    if (!ROLES.some((r) => r.value === form.role)) found.role = 'Choose one of the roles.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);

    try {
      await registerUser({
        email: form.email.trim(),
        username: form.username.trim(),
        password: form.password,
        role: form.role,
      });

      navigate('/login', { state: { message: NEEDS_PROFILE.includes(form.role) ? 'Account created. Please log in to finish your profile.' : 'Account created. Please log in.' } });
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Registration failed. Please try again.';
      if (/username/i.test(msg)) setErrors({ username: msg });
      else if (/exists|email/i.test(msg)) setErrors({ email: msg });
      else setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const describe = (name) => (errors[name] ? `signup-${name}-error` : undefined);

  return (
    <AuthShell
      tab="signup"
      step="Folio setup · 01 / 02"
      headline={<>Begin Your<br />Journey</>}
      blurb="Join our community of cultivators. Start tending to your knowledge and growing your collection today."
    >
      <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-4">
        {error && <FormNote>{error}</FormNote>}

        <Field id="signup-username" label="Username" error={errors.username}>
          <input
            id="signup-username" name="username" type="text" autoComplete="username" maxLength={30} value={form.username}
            placeholder="your_garden_name" onChange={handleChange}
            aria-invalid={Boolean(errors.username)} aria-describedby={describe('username')}
            className={inputClass(errors.username)}
          />
        </Field>

        <Field id="signup-email" label="Email address" error={errors.email}>
          <input
            id="signup-email" name="email" type="email" autoComplete="email" value={form.email}
            placeholder="gardener@zenbotanica.com" onChange={handleChange}
            aria-invalid={Boolean(errors.email)} aria-describedby={describe('email')}
            className={inputClass(errors.email)}
          />
        </Field>

        <Field id="signup-password" label="Password" error={errors.password}>
          <input
            id="signup-password" name="password" type="password" autoComplete="new-password" value={form.password}
            placeholder="At least 6 characters" onChange={handleChange}
            aria-invalid={Boolean(errors.password)} aria-describedby={describe('password')}
            className={inputClass(errors.password)}
          />
        </Field>

        <Field id="signup-role" label="I am a..." error={errors.role}>
          <select
            id="signup-role" name="role" value={form.role} onChange={handleChange}
            aria-invalid={Boolean(errors.role)} aria-describedby={describe('role')}
            className={`${inputClass(errors.role)} cursor-pointer`}
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          {form.role === 'merchant' && <p className="mt-1 text-xs text-[#1E5868]">A curator approves merchant accounts.</p>}
        </Field>

        <div className="pt-2">
          <SubmitButton loading={loading} idle="Create Account" busy="Planting Seeds..." />
        </div>
      </form>

      <p className="mt-6 text-xs text-[#1E5868]">
        Already cultivating?{' '}
        <Link to="/login" className="font-semibold text-[#46000B] underline underline-offset-4 hover:text-[#00281B]">Return to the garden</Link>
      </p>
    </AuthShell>
  );
}

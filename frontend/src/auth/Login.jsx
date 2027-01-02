import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { fetchUser } from '../store/avatarSlice';
import { Eye, EyeOff } from 'lucide-react';
import { loginUser } from '../util/gardenersApi';
import AuthShell, { Field, FormNote, SubmitButton, inputClass } from '../components/AuthShell';

export default function Login() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = location.state?.message;

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const found = {};
    if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) found.email = 'Enter the email address you signed up with.';
    if (!formData.password) found.password = 'Enter your password.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      await loginUser(formData);
      const userData = await dispatch(fetchUser()).unwrap();
      // New apprentices and botanists finish their profile first; everyone else goes home.
      const needsProfile = ((userData.role === 'apprentice' || userData.role === 'apprentice_botanist') && !userData.apprentice) || (userData.role === 'botanist' && !userData.botanist);
      navigate(needsProfile ? '/complete-profile' : '/');
    } catch (err) {
      setError('Invalid credentials. Please try again.');
      setLoading(false);
    }
  };

  return (
    <AuthShell
      tab="login"
      step="Reading room · Sign in"
      headline={<>Welcome<br />Back</>}
      blurb="Return to your garden. Continue cultivating your knowledge and tending to your collection."
    >
      <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-5">
        {error && <FormNote>{error}</FormNote>}
        {successMessage && <FormNote kind="success">{successMessage}</FormNote>}

        <Field id="login-email" label="Email address" error={errors.email}>
          <input
            id="login-email" name="email" type="email" autoComplete="email" value={formData.email}
            placeholder="gardener@zenbotanica.com" onChange={handleChange}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'login-email-error' : undefined}
            className={inputClass(errors.email)}
          />
        </Field>

        <Field id="login-password" label="Password" error={errors.password}>
          <div className="relative min-w-0">
            <input
              id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={formData.password}
              placeholder="Your password" onChange={handleChange}
              aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'login-password-error' : undefined}
              className={`${inputClass(errors.password)} pr-10`}
            />
            <button
              type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[3px] p-1 text-[#00281B]/60 hover:text-[#00281B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E5868]"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>

        <div className="pt-2">
          <SubmitButton loading={loading} idle="Enter the Garden" busy="Authenticating..." />
        </div>
      </form>

      <p className="mt-6 text-xs text-[#1E5868]">
        New to the garden?{' '}
        <Link to="/signup" className="font-semibold text-[#46000B] underline underline-offset-4 hover:text-[#00281B]">Plant your first seed</Link>
      </p>
    </AuthShell>
  );
}

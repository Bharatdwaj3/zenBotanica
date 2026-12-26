import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { registerUser, loginUser } from '../util/gardenersApi';
import { fetchUser } from '../store/avatarSlice';
import { Mail, Lock, Sprout, User } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Signup() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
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
    setLoading(true);

    try {
      await registerUser({
        email: form.email,
        username: form.username.trim(),
        password: form.password,
        role: form.role,
      });

      navigate('/login', { state: { message: 'Account created. Please log in to finish your profile.' } });
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Registration failed. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-coriander p-4 md:p-6 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col md:flex-row w-full max-w-5xl min-h-[550px] rounded-[2.5rem_2.5rem_1.25rem_1.25rem] overflow-hidden shadow-xl border border-indochine/40 bg-card"
      >
        {/* Left Panel - Branding (Mirrored concept for Signup) */}
        <div className="relative w-full md:w-[40%] bg-cello flex flex-col justify-center px-8 md:px-12 py-10 text-peach shrink-0">
          <div className="absolute top-8 left-8 flex items-center gap-2">
            <Sprout className="text-peach" size={20} />
            <span className="text-sm font-[family-name:var(--font-wordmark)] tracking-[0.18em]">Frithgarth</span>
          </div>

          <h1 className="font-display text-5xl md:text-6xl font-bold tracking-tight mb-4 leading-none">
            Begin Your<br />Journey
          </h1>
          <div className="w-12 h-1 bg-buckthorn mb-6 rounded-full" />

          <p className="font-[family-name:var(--font-accent)] italic text-base opacity-90 leading-relaxed max-w-[240px]">
            Join our community of cultivators. Start tending to your knowledge and growing your collection today.
          </p>

          <div className="hidden md:flex absolute -right-6 top-1/2 -translate-y-1/2 w-12 h-12 bg-cello border-[6px] border-card rounded-full items-center justify-center z-10 shadow-xl">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-peach"><path d="m15 18-6-6 6-6"/></svg>
          </div>
        </div>

        {/* Right Panel - Form */}
        <div className="w-full md:w-[60%] p-8 md:p-12 flex flex-col relative bg-card font-sans">
          <div className="flex md:absolute md:top-8 md:right-8 mb-8 md:mb-0 self-end bg-burnham/10 rounded-full p-1 border border-border">
            <button className="px-5 py-1.5 rounded-full text-[10px] font-bold tracking-widest bg-burnham text-peach shadow-sm">SIGN UP</button>
            <Link to="/login" className="px-5 py-1.5 rounded-full text-[10px] font-bold tracking-widest text-foreground/50 hover:text-foreground transition-colors">LOGIN</Link>  
          </div>

          <div className="flex-grow flex flex-col justify-center">
            <form onSubmit={handleSubmit} className="space-y-5 max-w-sm w-full mx-auto md:mx-0">
              {error && (
                <div className="p-3 bg-berry/10 border border-berry/30 rounded-xl text-berry text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-temptress tracking-widest uppercase">Username</label>
                <div className="relative group">
                  <User className="absolute left-0 top-1/2 -translate-y-1/2 text-foreground/30 group-focus-within:text-accent transition-colors" size={16} />
                  <input
                    name="username" minLength={3} maxLength={30} autoComplete="username"
                    type="text"
                    placeholder="your_garden_name"
                    onChange={handleChange}
                    className="w-full bg-transparent border-b border-border pl-8 py-3 text-foreground focus:outline-none focus:border-accent transition-colors text-sm placeholder:text-foreground/30"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-temptress tracking-widest uppercase">Email Address</label>
                <div className="relative group">
                  <Mail className="absolute left-0 top-1/2 -translate-y-1/2 text-foreground/30 group-focus-within:text-accent transition-colors" size={16} />
                  <input
                    name="email"
                    type="email"
                    placeholder="gardener@zenbotanica.com"
                    onChange={handleChange}
                    className="w-full bg-transparent border-b border-border pl-8 py-3 text-foreground focus:outline-none focus:border-accent transition-colors text-sm placeholder:text-foreground/30"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-temptress tracking-widest uppercase">Password</label>
                <div className="relative group">
                  <Lock className="absolute left-0 top-1/2 -translate-y-1/2 text-foreground/30 group-focus-within:text-accent transition-colors" size={16} />
                  <input
                    type="password"
                    name="password" autoComplete="new-password"
                    placeholder="••••••••"
                    onChange={handleChange}
                    minLength={6}
                    className="w-full bg-transparent border-b border-border pl-8 py-3 text-foreground focus:outline-none focus:border-accent transition-colors text-sm placeholder:text-foreground/30"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-temptress tracking-widest uppercase">I am a...</label>
                <div className="relative group">
                  <User className="absolute left-0 top-1/2 -translate-y-1/2 text-foreground/30 group-focus-within:text-accent transition-colors" size={16} />
                  <select
                    name="role"
                    value={form.role}
                    onChange={handleChange}
                    className="w-full bg-transparent border-b border-border pl-8 py-3 text-foreground focus:outline-none focus:border-accent transition-colors text-sm appearance-none cursor-pointer"
                  >
                    <option value="apprentice" className="bg-card">Laerswein (apprentice)</option>
                    <option value="botanist" className="bg-card">Wyrtwita (botanist)</option>
                    <option value="apprentice_botanist" className="bg-card">Apprentice-Botanist</option>
                  </select>
                  <svg className="absolute right-0 top-1/2 -translate-y-1/2 text-foreground/30 pointer-events-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-temptress hover:bg-berry text-peach font-bold text-sm tracking-widest uppercase rounded-xl transition-all duration-300 shadow-md shadow-temptress/25 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Planting Seeds...' : 'Create Account'}
                </button>
              </div>
            </form>

            <p className="mt-8 text-[10px] text-foreground/40 tracking-widest uppercase text-center md:text-left">
              Already cultivating?{' '}
              <Link to="/login" className="text-foreground border-b border-foreground/30 hover:text-accent hover:border-accent transition-colors ml-1">
                Return to the garden
              </Link>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

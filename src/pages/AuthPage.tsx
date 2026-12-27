import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Radio,
  ShieldCheck,
  User,
} from 'lucide-react';
import { ParkSmartLogo } from '../components/ui/ParkSmartLogo';
import { useToast } from '../components/ui/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

interface AuthPageProps {
  initialMode: 'signin' | 'signup';
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode }) => {
  const { user, signIn, signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setSuccessMsg(null);
  }, [initialMode]);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    if (mode === 'signin') {
      const res = await signIn(email.trim(), password);
      setSubmitting(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      toast('Signed in to ParkSmart', { type: 'success' });
      navigate('/', { replace: true });
    } else {
      const res = await signUp(email.trim(), password, fullName);
      setSubmitting(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.needsConfirmation) {
        setSuccessMsg(
          'Account created! Check your email inbox for the confirmation link, then sign in here.'
        );
      } else {
        toast('Welcome to ParkSmart!', { type: 'success' });
        navigate('/', { replace: true });
      }
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#F7F7F8] px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm md:grid-cols-2">
        {/* Left brand panel */}
        <div className="hidden flex-col justify-between bg-[#171717] p-8 text-white md:flex">
          <div>
            <ParkSmartLogo tone="light" showTagline />
            <h1 className="mt-10 text-2xl font-bold tracking-[-0.02em] leading-snug">
              Find, reserve, and manage smart parking bays in real time.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-400">
              Synchronized maps, instant bay locking, and live Supabase occupancy updates across every hub.
            </p>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-6 text-xs text-neutral-300">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-[#FF7900]" />
              <span>Interactive OpenStreetMap parking discovery</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              <span>Atomic database-side double-booking protection</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Radio className="h-4 w-4 text-[#FF7900]" />
              <span>Realtime occupancy updates (simulated IoT)</span>
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="p-6 sm:p-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#737373] hover:text-[#171717]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to parking map
          </Link>

          <h2 className="mt-5 text-2xl font-bold tracking-[-0.02em] text-[#171717]">
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </h2>
          <p className="mt-1 text-xs text-[#737373]">
            {mode === 'signin'
              ? 'Access your reservations, passes, and operator console.'
              : 'Sign up with your email to reserve parking bays.'}
          </p>

          {/* Segmented switcher */}
          <div className="mt-5 grid grid-cols-2 rounded-xl bg-[#F7F7F8] p-1">
            <Link
              to="/login"
              className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                mode === 'signin'
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#737373] hover:text-[#171717]'
              }`}
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                mode === 'signup'
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#737373] hover:text-[#171717]'
              }`}
            >
              Sign up
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#171717]">
                  Full name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="h-10 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#171717]">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#171717]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-10 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className={`inline-flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                mode === 'signup'
                  ? 'bg-[#FF7900] hover:bg-[#e56c00]'
                  : 'bg-[#171717] hover:bg-neutral-800'
              }`}
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign in'
                : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#737373]">
            {mode === 'signin' ? (
              <>
                New to ParkSmart?{' '}
                <Link to="/signup" className="font-semibold text-[#FF7900] hover:underline">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-[#FF7900] hover:underline">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Radio,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { ParkSmartLogo } from '../components/ui/ParkSmartLogo';
import { useToast } from '../components/ui/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
];

interface AuthPageProps {
  initialMode: 'signin' | 'signup';
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode }) => {
  const { user, signIn, signUp, sendPhoneOtp, verifyPhoneOtp, signInWithGoogle } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [googleBusy, setGoogleBusy] = useState(false);

  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [method, setMethod] = useState<'email' | 'phone'>('email');

  // Email state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone OTP state
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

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

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  const fullE164Phone = `${countryCode}${phoneDigits.replace(/\D/g, '')}`;

  const handleGoogleAuth = async () => {
    setError(null);
    setSuccessMsg(null);
    setGoogleBusy(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setGoogleBusy(false);
      setError(res.error);
    }
    // On success, Supabase redirects the browser to Google OAuth
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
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

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = phoneDigits.replace(/\D/g, '');
    if (cleaned.length < 7 || cleaned.length > 15) {
      setError('Enter a valid mobile number (digits only).');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    const res = await sendPhoneOtp(fullE164Phone, mode === 'signup' ? fullName : undefined);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setOtpSent(true);
    setResendCooldown(30);
    setSuccessMsg(`A 6-digit verification code has been sent to ${fullE164Phone}.`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.trim().length < 4) {
      setError('Enter the verification code sent to your mobile number.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    const res = await verifyPhoneOtp(
      fullE164Phone,
      otpCode.trim(),
      mode === 'signup' ? fullName : undefined
    );
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    toast('Mobile number verified!', { type: 'success' });
    navigate('/', { replace: true });
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#F7F7F8] px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm md:grid-cols-2">
        {/* Left brand panel */}
        <div className="hidden flex-col justify-between bg-[#171717] p-8 text-white md:flex">
          <div>
            <ParkSmartLogo tone="light" showTagline />
            <h1 className="mt-10 text-2xl font-bold leading-snug tracking-[-0.02em]">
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
              : 'Continue with your email address or mobile number.'}
          </p>

          {/* Sign in / Sign up tabs */}
          <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#F7F7F8] p-1">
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

          {/* Email vs Mobile method pills */}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMethod('email');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors ${
                method === 'email'
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-neutral-200 bg-white text-[#737373] hover:text-[#171717]'
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod('phone');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors ${
                method === 'phone'
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-neutral-200 bg-white text-[#737373] hover:text-[#171717]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile OTP
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <strong className="font-semibold">Supabase env vars missing in this build.</strong>{' '}
              Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in Vercel Environment
              Variables, then click <strong>Redeploy</strong>.
            </div>
          )}

          {/* Google OAuth button */}
          <button
            type="button"
            disabled={googleBusy || submitting || !isSupabaseConfigured}
            onClick={() => void handleGoogleAuth()}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-neutral-200 bg-white px-4 text-sm font-semibold text-[#171717] transition-colors hover:border-neutral-300 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
              />
            </svg>
            {googleBusy ? 'Redirecting to Google...' : 'Continue with Google'}
          </button>

          <div className="my-4 flex items-center gap-3 text-[11px] text-[#737373]">
            <span className="h-px flex-1 bg-neutral-200" />
            <span>or continue with</span>
            <span className="h-px flex-1 bg-neutral-200" />
          </div>

          {method === 'email' ? (
            <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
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
          ) : (
            <form
              onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
              className="mt-5 space-y-4"
            >
              {mode === 'signup' && !otpSent && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717]">
                    Full name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                    <input
                      type="text"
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
                  Mobile number
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label="Country code"
                    disabled={otpSent}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="h-10 w-24 shrink-0 rounded-lg border border-neutral-200 bg-white px-2 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none disabled:bg-neutral-50"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <Smartphone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                    <input
                      type="tel"
                      required
                      disabled={otpSent}
                      value={phoneDigits}
                      onChange={(e) => setPhoneDigits(e.target.value.replace(/[^\d\s]/g, ''))}
                      placeholder="98450 12345"
                      className="h-10 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 text-sm text-[#171717] focus:border-[#171717] focus:outline-none disabled:bg-neutral-50"
                    />
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-[#737373]">
                  New numbers automatically create a ParkSmart account after OTP verification.
                </p>
              </div>

              {otpSent && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#171717]">
                    6-digit OTP code
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="h-10 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 font-mono text-sm tracking-[0.2em] text-[#171717] focus:border-[#171717] focus:outline-none"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className="font-medium text-[#737373] hover:text-[#171717]"
                    >
                      Change number
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || submitting}
                      onClick={() => void handleSendOtp()}
                      className="font-semibold text-[#FF7900] hover:underline disabled:text-neutral-400 disabled:no-underline"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </div>
              )}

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
                className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#FF7900] text-sm font-semibold text-white transition-colors hover:bg-[#e56c00] disabled:opacity-50"
              >
                {submitting
                  ? otpSent
                    ? 'Verifying...'
                    : 'Sending OTP...'
                  : otpSent
                  ? 'Verify & continue'
                  : 'Send OTP'}
              </button>
            </form>
          )}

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

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Shield,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { ParkSmartLogo } from '../ui/ParkSmartLogo';
import { useToast } from '../ui/ToastProvider';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
];

interface AuthModalProps {
  open: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'signin',
  onClose,
}) => {
  const { signIn, signUp, sendPhoneOtp, verifyPhoneOtp, signInWithGoogle, enterDemoSession } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [googleBusy, setGoogleBusy] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setSuccessMsg(null);
      setOtpSent(false);
      setOtpCode('');
    }
  }, [open, initialMode]);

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
      toast('Signed in successfully', { type: 'success' });
      onClose();
    } else {
      const res = await signUp(email.trim(), password, fullName);
      setSubmitting(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.needsConfirmation) {
        setSuccessMsg('Check your email to confirm your ParkSmart account, then sign in.');
      } else {
        toast('Welcome to ParkSmart!', { type: 'success' });
        onClose();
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
    setSuccessMsg(`A 6-digit OTP has been sent to ${fullE164Phone}.`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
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
    onClose();
  };

  const handleDemo = (role: 'driver' | 'admin') => {
    enterDemoSession(role);
    toast(
      role === 'admin' ? 'Entered Demo Operator Mode' : 'Entered Demo Driver Mode',
      {
        description: 'Using local demonstration data because Supabase env vars are not set.',
        type: 'info',
      }
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[1500] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ParkSmart Authentication"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-[#171717]"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>

            <ParkSmartLogo size="sm" showTagline />

            <h2 className="mt-5 text-xl font-bold tracking-[-0.02em] text-[#171717]">
              {mode === 'signin' ? 'Sign in to ParkSmart' : 'Create your account'}
            </h2>
            <p className="mt-1 text-xs text-[#737373]">
              Continue with your email or mobile number.
            </p>

            {/* Sign in / Sign up tabs */}
            <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#F7F7F8] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className={`h-8.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'signin'
                    ? 'bg-white text-[#171717] shadow-xs'
                    : 'text-[#737373] hover:text-[#171717]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className={`h-8.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'signup'
                    ? 'bg-white text-[#171717] shadow-xs'
                    : 'text-[#737373] hover:text-[#171717]'
                }`}
              >
                Sign up
              </button>
            </div>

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

            <div className="my-3 flex items-center gap-3 text-[11px] text-[#737373]">
              <span className="h-px flex-1 bg-neutral-200" />
              <span>or</span>
              <span className="h-px flex-1 bg-neutral-200" />
            </div>

            {/* Email / Mobile method pills */}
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
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                <p className="text-xs font-semibold text-amber-900">
                  Supabase environment variables not detected
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
                  Preview the full booking and admin experience locally using Demonstration Mode:
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDemo('driver')}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#171717] text-xs font-medium text-white hover:bg-neutral-800"
                  >
                    <User className="h-3.5 w-3.5" />
                    Demo Driver
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemo('admin')}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#FF7900] text-xs font-semibold text-white hover:bg-[#e56c00]"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Demo Admin
                  </button>
                </div>
              </div>
            )}

            {method === 'email' ? (
              <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3.5">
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
                      placeholder="you@company.com"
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
                      placeholder="••••••••"
                      className="h-10 w-full rounded-lg border border-neutral-200 bg-white pr-3 pl-9 text-sm text-[#171717] focus:border-[#171717] focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-2.5 text-xs text-green-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isSupabaseConfigured}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#171717] text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="mt-4 space-y-3.5"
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
                        className="font-semibold text-[#FF7900] hover:underline disabled:text-neutral-400"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-2.5 text-xs text-green-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isSupabaseConfigured}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#FF7900] text-sm font-semibold text-white transition-colors hover:bg-[#e56c00] disabled:cursor-not-allowed disabled:opacity-50"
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Lock, Mail, Shield, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { ParkSmartLogo } from '../ui/ParkSmartLogo';
import { useToast } from '../ui/ToastProvider';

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
  const { signIn, signUp, enterDemoSession } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setSuccessMsg(null);
    }
  }, [open, initialMode]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
              Reserve bays in seconds and manage all your parking passes in one place.
            </p>

            {/* Clear Sign in / Sign up switcher tabs */}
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

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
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
                      placeholder="Riya Sharma"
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

            <div className="mt-4 text-center text-xs text-[#737373]">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="font-semibold text-[#FF7900] hover:underline"
              >
                {mode === 'signin' ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

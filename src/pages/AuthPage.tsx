import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { CarFront, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase/config';
import { useApp } from '../contexts/AppContext';

export const AuthPage: React.FC = () => {
  const { navigate, pushToast, refreshProfile, showroomSettings } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
      await refreshProfile();
      pushToast('Signed in with Google.', 'success');
      navigate('/dashboard');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in popup was closed before completing.');
      } else if (code === 'auth/cancelled-popup-request') {
        setErrorMsg('Another sign-in popup was already open. Please try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg(
          `This domain (${host}) is not authorized in Firebase Authentication. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg('Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network error during Google Sign-In. Check your internet connection and try again.');
      } else {
        setErrorMsg(
          `Google Sign-In failed${code ? ` (${code})` : ''}. Check popups and confirm "${host}" is listed in Firebase Authorized domains.`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        pushToast('Password reset email sent if an account exists.', 'success');
        setMode('login');
      } else if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await refreshProfile();
        pushToast('Account created! Welcome to PrimeDrive Motors.', 'success');
        navigate('/dashboard');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        await refreshProfile();
        pushToast('Signed in successfully.', 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In below, or enable Email/Password under Firebase Auth → Sign-in method.',
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setErrorMsg('Invalid email or password.');
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('An account with this email already exists. Switch to Sign In.');
      } else {
        setErrorMsg('Authentication error. Check your credentials or use Google Sign-In.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[82vh] bg-[#F8FAFC] flex items-center justify-center px-4 py-14">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="bg-[#0A0F1A] text-white p-6 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-amber-500 text-[#0A0F1A] mx-auto flex items-center justify-center">
            <CarFront className="w-6 h-6" />
          </div>
          <h1 className="font-display font-bold text-2xl">{showroomSettings.brandName}</h1>
          <p className="text-xs text-slate-300">
            Access doorstep test-drive orders, crypto txHash tracking, and live Admin support chat.
          </p>
        </div>

        <div className="p-6 space-y-5">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-[#0A0F1A] bg-white font-semibold text-sm text-[#0A0F1A] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="flex-1 h-px bg-slate-200" />
            <span>or email</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`py-2 rounded-md cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#0A0F1A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`py-2 rounded-md cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#0A0F1A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Register
            </button>
          </div>

          {errorMsg ? (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
              {errorMsg}
            </div>
          ) : null}

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'register' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
            ) : null}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
            {mode !== 'reset' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#0A0F1A] hover:bg-amber-500 hover:text-[#0A0F1A] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy
                ? 'Please wait...'
                : mode === 'register'
                  ? 'Create Buyer Account'
                  : mode === 'reset'
                    ? 'Send Reset Link'
                    : 'Sign In'}
            </button>
          </form>

          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => setMode('reset')}
              className="text-xs text-slate-500 hover:text-[#0A0F1A] w-full text-center cursor-pointer"
            >
              Forgot password?
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError } from '../lib/api.ts';

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    authTab,
    setAuthTab,
    adminClaimed,
    requiresEnvPasscode,
    login,
    register,
    claimAdmin,
  } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (authTab === 'login') {
        await login(email, password);
      } else if (authTab === 'register') {
        await register(name, email, password);
      } else {
        await claimAdmin(name, email, password, passcode || undefined);
      }
      setPassword('');
      setPasscode('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {authTab === 'login' ? 'Sign In to WEBVERSE' : authTab === 'register' ? 'Create Account' : 'Claim Platform Admin'}
          </h2>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => { setAuthTab('login'); setError(null); }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              authTab === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setAuthTab('register'); setError(null); }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              authTab === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
          {(!adminClaimed || requiresEnvPasscode) && (
            <button
              type="button"
              onClick={() => { setAuthTab('admin'); setError(null); }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                authTab === 'admin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Claim Admin
            </button>
          )}
        </div>

        {authTab === 'admin' && (
          <p className="text-xs text-slate-600 mb-4 leading-relaxed">
            {requiresEnvPasscode
              ? 'Enter the configured server ADMIN_PASSCODE to promote or create an administrator account.'
              : 'No administrator has been claimed yet. Complete this one-time setup to unlock the Admin Operations Center.'}
          </p>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {authTab !== 'login' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Mercer"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-blue-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.org"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={authTab === 'login' ? 1 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={authTab === 'login' ? 'Enter password' : 'Minimum 8 characters'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-blue-700"
            />
          </div>

          {authTab === 'admin' && requiresEnvPasscode && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Admin Passcode</label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Configured ADMIN_PASSCODE"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-blue-700"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {submitting
              ? 'Verifying...'
              : authTab === 'login'
                ? 'Sign In'
                : authTab === 'register'
                  ? 'Create Account'
                  : 'Claim Admin Access'}
          </button>
        </form>
      </div>
    </div>
  );
}

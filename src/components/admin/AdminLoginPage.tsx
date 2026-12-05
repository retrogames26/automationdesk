import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AdminLoginPageProps {
  onBackToCustomer: () => void;
}

export function AdminLoginPage({ onBackToCustomer }: AdminLoginPageProps) {
  const { loginAdmin } = useAuth();
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginAdmin(usernameOrEmail, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Admin authentication failed.';
      setError(
        msg.includes('auth/operation-not-allowed')
          ? 'Email/Password sign-in must be enabled in Firebase Console -> Authentication -> Sign-in method.'
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center">
              <Shield className="w-4 h-4 text-slate-100" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">SmartHome Desk</div>
              <div className="text-xs text-slate-400">Administrator Console</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToCustomer}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Customer Portal
          </button>
        </div>

        <h1 className="text-xl font-semibold text-white mb-1">Administrator Sign In</h1>
        <p className="text-xs text-slate-400 mb-6">
          Restricted to authorized administrator credentials created in Firebase Authentication and registered in the admins collection.
        </p>

        {error && (
          <div className="mb-5 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Admin Username or Email
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                placeholder="eshaan or eshaan.automotivemail@gmail.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-950 border border-slate-800 text-white rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-950 border border-slate-800 text-white rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-white text-slate-950 text-sm font-semibold rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Verifying Credentials...' : 'Sign In to Admin Portal'}
          </button>
        </form>
      </div>
    </div>
  );
}

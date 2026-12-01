import React, { useState } from 'react';
import { useAuth } from './useAuth';
import { Mail, ArrowLeft, Loader, CheckCircle2, AlertCircle } from 'lucide-react';

interface ForgotPasswordProps {
  onSwitchToLogin: () => void;
  isDarkMode: boolean;
}

export function ForgotPassword({ onSwitchToLogin }: ForgotPasswordProps) {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Unable to dispatch password reset instructions.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-2 font-sans">
      <div className="mb-6 text-center">
        <h2 className="text-xl font-bold tracking-tight text-[#163C32] dark:text-white">Reset Password</h2>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Enter your email to receive a Firebase password reset link.
        </p>
      </div>

      {success ? (
        <div className="p-4 rounded-xl border border-[#DCEFE5] bg-[#EAF7EF] text-[#163C32] mb-6 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-[#218C65] mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm">Recovery Link Sent</h4>
            <p className="text-xs mt-1">
              Check your inbox (and spam folder) for <strong>{email}</strong> for instructions to reset your password.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@iitbhu.ac.in"
                disabled={loading}
                className="block w-full pl-10 pr-3 py-2.5 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#1F2937] dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-2.5 px-4 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-60 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : null}
            <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
          </button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-[#E2EAE4] dark:border-[#1D453B] text-center">
        <button
          onClick={onSwitchToLogin}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#218C65] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </button>
      </div>
    </div>
  );
}

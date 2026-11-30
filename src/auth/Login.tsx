import React, { useState } from 'react';
import { useAuth } from './useAuth';
import { Mail, Lock, Eye, EyeOff, Loader, AlertCircle } from 'lucide-react';

interface LoginProps {
  onSwitchToRegister: () => void;
  onSwitchToForgotPassword: () => void;
  isDarkMode: boolean;
  email?: string;
  setEmail?: (val: string) => void;
  password?: string;
  setPassword?: (val: string) => void;
  handleCredentialsLogin?: (e: React.FormEvent) => void;
  handleGoogleSignIn?: () => void;
  isLoggingIn?: boolean;
}

export function Login({
  onSwitchToRegister,
  onSwitchToForgotPassword,
  isDarkMode,
  email: propEmail,
  setEmail: propSetEmail,
  password: propPassword,
  setPassword: propSetPassword,
  handleCredentialsLogin,
  handleGoogleSignIn: propGoogleSignIn,
  isLoggingIn = false
}: LoginProps) {
  const { signIn, signInWithGoogle } = useAuth();
  const [localEmail, setLocalEmail] = useState('');
  const [localPassword, setLocalPassword] = useState('');

  const email = propEmail !== undefined ? propEmail : localEmail;
  const setEmail = propSetEmail !== undefined ? propSetEmail : setLocalEmail;
  const password = propPassword !== undefined ? propPassword : localPassword;
  const setPassword = propSetPassword !== undefined ? propSetPassword : setLocalPassword;

  const [rememberMe, setRememberMe] = useState(() => !!localStorage.getItem('rememberedEmail'));
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLoading = loading || isLoggingIn;

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email) {
      setError('Please provide your email address.');
      return;
    }
    if (!validateEmail(email)) {
      setError('Email formatting is incorrect (e.g. name@university.edu).');
      return;
    }
    if (!password) {
      setError('Please provide your account password.');
      return;
    }

    if (rememberMe) {
      localStorage.setItem('rememberedEmail', email);
    } else {
      localStorage.removeItem('rememberedEmail');
    }

    if (handleCredentialsLogin) {
      try {
        await handleCredentialsLogin(e);
      } catch (err: any) {
        const errMsg = err.message || '';
        if (errMsg.includes('user-not-found') || errMsg.includes('auth/user-not-found')) {
          setError("This account does not exist. Click 'Create Account' above.");
        } else {
          setError('Email or password is incorrect. Please try again.');
        }
      }
    } else {
      setLoading(true);
      try {
        await signIn(email, password, rememberMe);
      } catch (err: any) {
        console.error(err);
        setError('Email or password is incorrect. Please try again.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleGoogleSignInClick = async () => {
    if (propGoogleSignIn) {
      propGoogleSignIn();
      return;
    }
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      console.error(err);
      setError('Google Sign-In was cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email Address */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
            Campus Email Address
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
              <Mail className="w-4 h-4" />
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. student@university.edu"
              required
              disabled={activeLoading}
              className="block w-full pl-10 pr-3 py-2.5 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-[#1F2937] dark:text-[#F3F7F4] placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#218C65] focus:border-[#218C65] transition-all"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={onSwitchToForgotPassword}
              className="text-xs text-[#218C65] hover:text-[#163C32] dark:text-[#48B987] transition-colors"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
              <Lock className="w-4 h-4" />
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              disabled={activeLoading}
              className="block w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-xl text-[#1F2937] dark:text-[#F3F7F4] placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#218C65] focus:border-[#218C65] transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Remember Me */}
        <div className="flex items-center">
          <input
            id="remember-me"
            name="remember-me"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 text-[#218C65] border-[#E2EAE4] rounded focus:ring-[#218C65]"
          />
          <label htmlFor="remember-me" className="ml-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Remember me on this browser
          </label>
        </div>

        {/* Primary Green Sign In Button */}
        <button
          type="submit"
          disabled={activeLoading}
          className="w-full mt-2 py-2.5 px-4 bg-[#218C65] hover:bg-[#163C32] text-white rounded-xl text-sm font-semibold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {activeLoading ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>

        {/* Google Continue */}
        <div className="pt-2">
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-[#E2EAE4] dark:border-[#1D453B]"></div>
            <span className="flex-shrink mx-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              or continue with
            </span>
            <div className="flex-grow border-t border-[#E2EAE4] dark:border-[#1D453B]"></div>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignInClick}
            disabled={activeLoading}
            className="w-full mt-1.5 py-2.5 px-4 border border-[#E2EAE4] dark:border-[#1D453B] hover:bg-[#F3F7F4] dark:hover:bg-[#163C32] text-[#1F2937] dark:text-[#F3F7F4] rounded-xl text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Google Account</span>
          </button>
        </div>
      </form>

      <div className="mt-5 pt-4 border-t border-[#E2EAE4] dark:border-[#1D453B] text-center">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          New to the portal?{' '}
          <button
            onClick={onSwitchToRegister}
            className="font-semibold text-[#218C65] hover:text-[#163C32] dark:text-[#48B987] transition-colors"
          >
            Create account here
          </button>
        </p>
      </div>
    </div>
  );
}

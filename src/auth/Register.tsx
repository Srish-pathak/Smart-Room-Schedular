import { useState } from 'react';
import { useAuth } from './useAuth';
import { User, Mail, Lock, Eye, EyeOff, Loader, CheckCircle2, AlertCircle } from 'lucide-react';

interface RegisterProps {
  onSwitchToLogin: () => void;
  isDarkMode: boolean;
  email?: string;
  setEmail?: (val: string) => void;
  password?: string;
  setPassword?: (val: string) => void;
  fullName?: string;
  setFullName?: (val: string) => void;
  role?: 'student' | 'faculty';
  setRole?: (val: 'student' | 'faculty') => void;
  handleCredentialsRegister?: (e: React.FormEvent) => void;
  isLoggingIn?: boolean;
}

export function Register({
  onSwitchToLogin,
  email: propEmail,
  setEmail: propSetEmail,
  password: propPassword,
  setPassword: propSetPassword,
  fullName: propFullName,
  setFullName: propSetFullName,
  role: propRole,
  setRole: propSetRole,
  handleCredentialsRegister,
  isLoggingIn = false
}: RegisterProps) {
  const { signUp } = useAuth();
  const [localFullName, setLocalFullName] = useState('');
  const [localEmail, setLocalEmail] = useState('');
  const [localPassword, setLocalPassword] = useState('');
  const [localRole, setLocalRole] = useState<'student' | 'faculty'>('student');

  const fullName = propFullName !== undefined ? propFullName : localFullName;
  const setFullName = propSetFullName !== undefined ? propSetFullName : setLocalFullName;
  const email = propEmail !== undefined ? propEmail : localEmail;
  const setEmail = propSetEmail !== undefined ? propSetEmail : setLocalEmail;
  const password = propPassword !== undefined ? propPassword : localPassword;
  const setPassword = propSetPassword !== undefined ? propSetPassword : setLocalPassword;

  const activeRole: 'student' | 'faculty' =
    (propRole !== undefined ? (propRole === 'faculty' ? 'faculty' : 'student') : localRole);
  const setRole = propSetRole !== undefined ? propSetRole : setLocalRole;

  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const activeLoading = loading || isLoggingIn;

  const getPasswordStrength = (pass: string) => {
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[a-z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    return score;
  };

  const strengthScore = getPasswordStrength(password);
  const strengthText = ['Weak', 'Fair', 'Medium', 'Strong', 'Excellent'][strengthScore - 1] || 'None';
  const strengthColor = [
    'bg-red-500',
    'bg-orange-500',
    'bg-yellow-500',
    'bg-emerald-500',
    'bg-teal-500'
  ][strengthScore - 1] || 'bg-slate-200 dark:bg-slate-700';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!fullName.trim()) {
      setError('Please provide your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || strengthScore < 3) {
      setError('Password must be at least 8 characters and mix uppercase, lowercase, numbers, or symbols.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Confirmation password does not match.');
      return;
    }

    if (handleCredentialsRegister) {
      try {
        await handleCredentialsRegister(e);
        setSuccess(true);
      } catch (err: any) {
        setError(err.message || 'Registration failed.');
      }
    } else {
      setLoading(true);
      try {
        await signUp(email, password, fullName.trim(), activeRole);
        setSuccess(true);
      } catch (err: any) {
        setError(err.message || 'Registration failed.');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-1 font-sans">
      <div className="mb-4 text-center">
        <h2 className="text-xl font-bold tracking-tight text-[#163C32] dark:text-white">Create Account</h2>
        <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
          Register as a Student or Faculty member. Administrator roles are assigned separately.
        </p>
      </div>

      {success ? (
        <div className="p-4 rounded-xl border border-[#DCEFE5] bg-[#EAF7EF] text-[#163C32] mb-4 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-[#218C65] mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm">Account Created</h4>
            <p className="text-xs mt-1">
              A verification email has been sent to <strong>{email}</strong>.
            </p>
            <button
              onClick={onSwitchToLogin}
              className="mt-3 px-4 py-1.5 bg-[#218C65] hover:bg-[#163C32] text-white font-semibold rounded-lg text-xs cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Full Name
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                required
                disabled={activeLoading}
                className="block w-full pl-10 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#1F2937] dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Campus Email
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
                required
                disabled={activeLoading}
                className="block w-full pl-10 pr-3 py-2 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#1F2937] dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Role
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['student', 'faculty'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  disabled={activeLoading}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border capitalize transition-all cursor-pointer ${
                    activeRole === r
                      ? 'bg-[#218C65] border-[#218C65] text-white'
                      : 'bg-white dark:bg-[#0C1E19] border-[#E2EAE4] dark:border-[#1D453B] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
                disabled={activeLoading}
                className="block w-full pl-10 pr-10 py-2 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#1F2937] dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {password.length > 0 && (
              <div className="mt-1.5 space-y-1">
                <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                  <span>Strength</span>
                  <span>{strengthText}</span>
                </div>
                <div className="h-1 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full ${strengthColor}`} style={{ width: `${(strengthScore / 5) * 100}%` }} />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                required
                disabled={activeLoading}
                className="block w-full pl-10 pr-10 py-2 text-sm bg-slate-50 dark:bg-[#0C1E19] border border-[#E2EAE4] dark:border-[#1D453B] rounded-lg text-[#1F2937] dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#218C65]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={activeLoading}
            className="w-full mt-2 py-2.5 px-4 bg-[#218C65] hover:bg-[#163C32] disabled:opacity-60 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            {activeLoading ? <Loader className="w-4 h-4 animate-spin" /> : null}
            <span>{activeLoading ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>
      )}

      <div className="mt-4 pt-3 border-t border-[#E2EAE4] dark:border-[#1D453B] text-center">
        <p className="text-xs text-slate-500">
          Already registered?{' '}
          <button onClick={onSwitchToLogin} className="font-semibold text-[#218C65] hover:underline cursor-pointer">
            Sign In
          </button>
        </p>
      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Building2,
  ShieldCheck,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  Calendar,
  Clock
} from 'lucide-react';
import { Login } from '../auth/Login';
import { Register } from '../auth/Register';
import { ForgotPassword } from '../auth/ForgotPassword';

interface LoginViewProps {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  isRegisterMode: boolean;
  setIsRegisterMode: (val: boolean) => void;
  loginEmail: string;
  setLoginEmail: (val: string) => void;
  loginPassword: string;
  setLoginPassword: (val: string) => void;
  registerName: string;
  setRegisterName: (val: string) => void;
  registerEmail: string;
  setRegisterEmail: (val: string) => void;
  registerPassword: string;
  setRegisterPassword: (val: string) => void;
  registerRole: 'student' | 'faculty';
  setRegisterRole: (val: 'student' | 'faculty') => void;
  isLoggingIn: boolean;
  handleCredentialsLogin: (e: React.FormEvent) => void;
  handleCredentialsRegister: (e: React.FormEvent) => void;
  handleGoogleSignIn?: () => void;
  roomCount?: number;
}

export const LoginView: React.FC<LoginViewProps> = ({
  isDarkMode,
  isRegisterMode,
  setIsRegisterMode,
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  registerName,
  setRegisterName,
  registerEmail,
  setRegisterEmail,
  registerPassword,
  setRegisterPassword,
  registerRole,
  setRegisterRole,
  isLoggingIn,
  handleCredentialsLogin,
  handleCredentialsRegister,
  handleGoogleSignIn,
  roomCount = 0
}) => {
  const [authView, setAuthView] = useState<'login' | 'register' | 'forgot'>(
    isRegisterMode ? 'register' : 'login'
  );

  useEffect(() => {
    setAuthView(isRegisterMode ? 'register' : 'login');
  }, [isRegisterMode]);

  return (
    <div className="min-h-screen bg-[#F3F7F4] dark:bg-[#0C1E19] text-[#1F2937] dark:text-[#F3F7F4] flex flex-col justify-between font-sans transition-colors">
      <header className="w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between border-b border-[#E2EAE4] dark:border-[#1D453B]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#218C65] flex items-center justify-center text-white shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm text-[#163C32] dark:text-[#EAF7EF] tracking-tight leading-tight">
              IIT (BHU) Smart Room Scheduler
            </h1>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Campus Room Reservation & Approval Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span className="w-2 h-2 rounded-full bg-[#48B987]" />
          <span className="font-medium hidden sm:inline">Authentication Required</span>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto my-auto z-10 relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center p-6 sm:p-10">
        <div className="lg:col-span-5 w-full flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-[460px] mx-auto bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
          >
            <div className="flex border-b border-[#E2EAE4] dark:border-[#1D453B]">
              <button
                onClick={() => {
                  setIsRegisterMode(false);
                  setAuthView('login');
                }}
                className={`flex-1 text-center pb-3 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  authView === 'login' || authView === 'forgot'
                    ? 'text-[#218C65] dark:text-[#48B987] border-b-2 border-[#218C65]'
                    : 'text-[#64748B] hover:text-[#1F2937]'
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => {
                  setIsRegisterMode(true);
                  setAuthView('register');
                }}
                className={`flex-1 text-center pb-3 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  authView === 'register'
                    ? 'text-[#218C65] dark:text-[#48B987] border-b-2 border-[#218C65]'
                    : 'text-[#64748B] hover:text-[#1F2937]'
                }`}
              >
                Create Account
              </button>
            </div>

            <AnimatePresence mode="wait">
              {authView === 'forgot' ? (
                <motion.div key="forgot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <ForgotPassword
                    onSwitchToLogin={() => {
                      setIsRegisterMode(false);
                      setAuthView('login');
                    }}
                    isDarkMode={isDarkMode}
                  />
                </motion.div>
              ) : authView === 'register' ? (
                <motion.div key="register" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Register
                    onSwitchToLogin={() => {
                      setIsRegisterMode(false);
                      setAuthView('login');
                    }}
                    isDarkMode={isDarkMode}
                    email={registerEmail}
                    setEmail={setRegisterEmail}
                    password={registerPassword}
                    setPassword={setRegisterPassword}
                    fullName={registerName}
                    setFullName={setRegisterName}
                    role={registerRole}
                    setRole={setRegisterRole}
                    handleCredentialsRegister={handleCredentialsRegister}
                    isLoggingIn={isLoggingIn}
                  />
                </motion.div>
              ) : (
                <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Login
                    onSwitchToRegister={() => {
                      setIsRegisterMode(true);
                      setAuthView('register');
                    }}
                    onSwitchToForgotPassword={() => setAuthView('forgot')}
                    isDarkMode={isDarkMode}
                    email={loginEmail}
                    setEmail={setLoginEmail}
                    password={loginPassword}
                    setPassword={setLoginPassword}
                    handleCredentialsLogin={handleCredentialsLogin}
                    handleGoogleSignIn={handleGoogleSignIn}
                    isLoggingIn={isLoggingIn}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        <div className="lg:col-span-7 hidden lg:flex flex-col space-y-6 pl-4">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#EAF7EF] text-[#163C32] border border-[#E2EAE4]">
              <GraduationCap className="w-4 h-4 text-[#218C65]" />
              Campus Scheduling & Approvals
            </span>
            <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight text-[#163C32] dark:text-[#EAF7EF]">
              Campus Room <br />
              <span className="bg-gradient-to-r from-[#218C65] to-[#48B987] bg-clip-text text-transparent">
                Booking System
              </span>
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-xl leading-relaxed">
              Browse verified room availability across campus buildings, request reservations with
              server-enforced conflict protection, and track administrative approvals in real time.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              {
                icon: Calendar,
                title: 'Real-Time Availability Engine',
                desc: 'Checks operational hours, holidays, maintenance windows, and half-open [start, end) overlaps before confirming.'
              },
              {
                icon: ShieldCheck,
                title: 'Atomic Conflict Prevention',
                desc: 'Backend locks and database exclusion constraints reject double bookings even under concurrent requests.'
              },
              {
                icon: Clock,
                title: 'Approval & Lifecycle Tracking',
                desc: 'Supports Pending, Approved, Rejected, Cancelled, and Completed states with re-validation on admin approval.'
              },
              {
                icon: Sparkles,
                title: 'Availability-Aware Room Allocator',
                desc: 'Ranks open rooms by capacity utilization, equipment match, room type, and building preference.'
              }
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={i}
                  className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-4 shadow-xs space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-bold text-[#163C32] dark:text-[#EAF7EF]">{item.title}</h3>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#163C32] dark:text-[#EAF7EF] font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[#218C65]" />
              <span>Active Directory Spaces Loaded: {roomCount}</span>
            </div>
            <span className="text-[11px] text-[#64748B]">Independent / Configurable Campus Deployment</span>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-[#64748B] border-t border-[#E2EAE4] dark:border-[#1D453B] py-4 px-6">
        <p className="text-[11px] text-[#64748B]">
          Smart Room Scheduler — Built for academic room reservation workflows (sample inventory configurable by Admin; not an official IIT BHU portal)
        </p>
      </footer>
    </div>
  );
};

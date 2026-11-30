import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, 
  Users, 
  Calendar, 
  ShieldCheck, 
  Activity,
  ArrowRight,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  Clock,
  Video
} from 'lucide-react';
import { Login } from '../auth/Login';
import { Register } from '../auth/Register';
import { ForgotPassword } from '../auth/ForgotPassword';

interface LoginViewProps {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  currentTime: string;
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
  registerRole: 'user' | 'admin';
  setRegisterRole: (val: 'user' | 'admin') => void;
  isLoggingIn: boolean;
  fillPredefinedCredentials: (role: 'admin' | 'user') => void;
  handleCredentialsLogin: (e: React.FormEvent) => void;
  handleCredentialsRegister: (e: React.FormEvent) => void;
  handleGoogleSignIn?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  isDarkMode,
  toggleDarkMode,
  currentTime,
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
  fillPredefinedCredentials,
  handleCredentialsLogin,
  handleCredentialsRegister,
  handleGoogleSignIn,
}) => {
  const [authView, setAuthView] = useState<'login' | 'register' | 'forgot'>(isRegisterMode ? 'register' : 'login');

  useEffect(() => {
    setAuthView(isRegisterMode ? 'register' : 'login');
  }, [isRegisterMode]);

  return (
    <div className="min-h-screen bg-[#F3F7F4] dark:bg-[#0C1E19] text-[#1F2937] dark:text-[#F3F7F4] flex flex-col justify-between font-sans transition-colors duration-300">
      
      {/* Top Header Bar */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between border-b border-[#E2EAE4] dark:border-[#1D453B]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#218C65] flex items-center justify-center text-white shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm text-[#163C32] dark:text-[#EAF7EF] tracking-tight leading-tight">Smart Room Scheduler</h1>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Campus Room Reservation System</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span className="w-2 h-2 rounded-full bg-[#48B987] animate-pulse" />
          <span className="font-medium hidden sm:inline">System Operational</span>
        </div>
      </header>

      {/* Main Container with 2-Column Split Screen */}
      <main className="w-full max-w-7xl mx-auto my-auto z-10 relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center p-6 sm:p-10">
        
        {/* Left Column: Clean White Login Card */}
        <div className="lg:col-span-5 w-full flex flex-col justify-center">
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full max-w-[460px] mx-auto bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-3xl p-6 sm:p-8 shadow-sm relative space-y-6 transition-all duration-300"
          >
            {/* Quick Access Profile Helper Card */}
            <div className="p-4 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] bg-[#EAF7EF] dark:bg-[#163C32]/50 space-y-2.5">
              <div className="flex items-center gap-1.5">
                <span className="flex h-2 w-2 rounded-full bg-[#218C65] animate-pulse" />
                <span className="text-[10px] font-bold text-[#163C32] dark:text-[#48B987] uppercase tracking-widest font-mono">
                  Quick Access Profiles
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillPredefinedCredentials('admin')}
                  className="text-[11px] font-bold py-2 px-2.5 rounded-xl transition-all border border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#132D26] hover:bg-[#F3F7F4] text-[#163C32] dark:text-[#EAF7EF] cursor-pointer text-center shadow-xs"
                >
                  Admin Access
                </button>
                <button
                  type="button"
                  onClick={() => fillPredefinedCredentials('user')}
                  className="text-[11px] font-bold py-2 px-2.5 rounded-xl transition-all border border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#132D26] hover:bg-[#F3F7F4] text-[#218C65] dark:text-[#48B987] cursor-pointer text-center shadow-xs"
                >
                  Student Access
                </button>
              </div>
            </div>

            {/* Custom Interactive Tabs */}
            <div className="flex border-b border-[#E2EAE4] dark:border-[#1D453B]">
              <button
                onClick={() => {
                  setIsRegisterMode(false);
                  setAuthView('login');
                }}
                className={`flex-1 text-center pb-3 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  authView === 'login' || authView === 'forgot'
                    ? 'text-[#218C65] dark:text-[#48B987] border-b-2 border-[#218C65] dark:border-[#48B987] font-extrabold' 
                    : 'text-[#64748B] hover:text-[#1F2937] dark:hover:text-[#F3F7F4]'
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
                    ? 'text-[#218C65] dark:text-[#48B987] border-b-2 border-[#218C65] dark:border-[#48B987] font-extrabold' 
                    : 'text-[#64748B] hover:text-[#1F2937] dark:hover:text-[#F3F7F4]'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Render sub views */}
            <AnimatePresence mode="wait">
              {authView === 'forgot' ? (
                <motion.div
                  key="forgot-view"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="py-1"
                >
                  <ForgotPassword
                    onSwitchToLogin={() => {
                      setIsRegisterMode(false);
                      setAuthView('login');
                    }}
                    isDarkMode={isDarkMode}
                  />
                </motion.div>
              ) : authView === 'register' ? (
                <motion.div
                  key="register-view"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="py-1"
                >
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
                <motion.div
                  key="login-view"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  className="py-1"
                >
                  <Login
                    onSwitchToRegister={() => {
                      setIsRegisterMode(true);
                      setAuthView('register');
                    }}
                    onSwitchToForgotPassword={() => {
                      setAuthView('forgot');
                    }}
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

        {/* Right Column: Premium Hero Panel with Light Mint & Schedule Preview */}
        <div className="lg:col-span-7 hidden lg:flex flex-col space-y-6 pl-4">
          
          {/* Header & Subtitle */}
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#EAF7EF] text-[#163C32] border border-[#E2EAE4]">
              <GraduationCap className="w-4 h-4 text-[#218C65]" />
              Campus Facility Network
            </span>
            <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-tight text-[#163C32] dark:text-[#EAF7EF]">
              Smart Meeting Room <br />
              <span className="bg-gradient-to-r from-[#218C65] to-[#48B987] bg-clip-text text-transparent">
                Booking System
              </span>
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-xl leading-relaxed">
              Discover spaces, check real-time availability, and reserve rooms effortlessly. Equipped with conflict-free scheduling and intelligent room recommendations.
            </p>
          </div>

          {/* Room Schedule Preview Card */}
          <div className="bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-2xl p-5 shadow-sm space-y-3.5 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-[#48B987] animate-pulse" />
                <span className="text-xs font-bold tracking-wide uppercase text-[#163C32] dark:text-[#EAF7EF]">
                  Live Schedule • Seminar Hall A
                </span>
              </div>
              <span className="text-[10px] font-mono bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] px-2.5 py-0.5 rounded-md font-semibold">
                TODAY
              </span>
            </div>

            {/* Schedule Item 1: Active */}
            <div className="p-3.5 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] bg-[#F3F7F4] dark:bg-[#0C1E19] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#EAF7EF] text-[#218C65] flex items-center justify-center font-bold text-xs shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#1F2937] dark:text-[#F3F7F4]">Department Colloquium & Research Defense</h4>
                  <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Prof. Sarah Jenkins • 10:00 AM - 11:30 AM</p>
                </div>
              </div>
              <span className="text-[10px] font-bold text-[#218C65] bg-[#EAF7EF] px-2.5 py-1 rounded-full shrink-0 border border-[#E2EAE4]">
                Active
              </span>
            </div>

            {/* Schedule Item 2: Upcoming */}
            <div className="p-3.5 rounded-xl border border-[#E2EAE4] dark:border-[#1D453B] bg-[#F3F7F4] dark:bg-[#0C1E19] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#EAF7EF] text-[#218C65] flex items-center justify-center font-bold text-xs shrink-0">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#1F2937] dark:text-[#F3F7F4]">Faculty Board Review & Curriculum Meeting</h4>
                  <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Dr. Evans • 12:00 PM - 01:30 PM</p>
                </div>
              </div>
              <span className="text-[10px] font-bold text-[#163C32] bg-[#EAF7EF] px-2.5 py-1 rounded-full shrink-0 border border-[#E2EAE4]">
                Upcoming
              </span>
            </div>

            {/* Available Slot */}
            <div className="p-3.5 rounded-xl border-2 border-dashed border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#132D26] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg border border-dashed border-[#48B987] flex items-center justify-center text-[#218C65] font-bold shrink-0">
                  +
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#163C32] dark:text-[#EAF7EF]">Available Afternoon Slot</h4>
                  <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Open for reservation • 02:00 PM - 03:30 PM</p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#218C65] dark:text-[#48B987] flex items-center gap-1">
                Book Slot <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          {/* Statistics Grid */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Total Rooms', count: '8', desc: 'Spaces Ready', icon: <Building2 className="w-4 h-4 text-[#218C65]" /> },
              { label: 'Campus Users', count: '5k+', desc: 'Active Reservers', icon: <Users className="w-4 h-4 text-[#218C65]" /> },
              { label: 'Conflict Free', count: '100%', desc: 'Guaranteed', icon: <ShieldCheck className="w-4 h-4 text-[#48B987]" /> },
              { label: 'AI Assistant', count: 'Gemini', desc: 'Fast Allocation', icon: <Sparkles className="w-4 h-4 text-[#218C65]" /> },
            ].map((stat, idx) => (
              <div key={idx} className="p-3.5 rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#132D26] shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-1.5 rounded-lg bg-[#EAF7EF] dark:bg-[#163C32]">
                    {stat.icon}
                  </div>
                  <span className="text-base font-bold font-mono text-[#163C32] dark:text-[#EAF7EF]">
                    {stat.count}
                  </span>
                </div>
                <h5 className="text-[10px] font-bold text-[#1F2937] dark:text-[#F3F7F4] uppercase truncate">
                  {stat.label}
                </h5>
                <p className="text-[9px] text-[#64748B] dark:text-[#94A3B8] truncate font-mono">
                  {stat.desc}
                </p>
              </div>
            ))}
          </div>

        </div>
      </main>

      {/* Clean Footer */}
      <footer className="text-center text-xs text-[#64748B] dark:text-[#94A3B8] border-t border-[#E2EAE4] dark:border-[#1D453B] py-4 px-6 z-10">
        <p className="font-semibold uppercase tracking-widest text-[10px] text-[#163C32] dark:text-[#EAF7EF]">
          Smart Meeting Room Booking System
        </p>
      </footer>
    </div>
  );
};

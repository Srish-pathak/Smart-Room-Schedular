import React from 'react';
import { 
  Home, 
  Search, 
  Calendar, 
  Sparkles, 
  ShieldCheck, 
  LogOut, 
  Building2,
  Menu,
  X,
  Sun,
  Moon
} from 'lucide-react';

export type NavTab = 'home' | 'rooms' | 'bookings' | 'ai' | 'admin';

interface SimpleNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: any;
  onLogout: () => void;
  toggleRole?: () => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

export const SimpleNav: React.FC<SimpleNavProps> = ({
  activeTab,
  onSelectTab,
  user,
  onLogout,
  toggleRole,
  isDarkMode,
  toggleDarkMode
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const navItems = [
    { id: 'home' as NavTab, label: 'Home', icon: Home },
    { id: 'rooms' as NavTab, label: 'Find a Room', icon: Search },
    { id: 'bookings' as NavTab, label: 'My Bookings', icon: Calendar },
    { id: 'ai' as NavTab, label: 'AI Assistant', icon: Sparkles },
    ...(user?.role === 'admin' ? [{ id: 'admin' as NavTab, label: 'Admin', icon: ShieldCheck }] : [])
  ];

  return (
    <>
      {/* Desktop Sidebar - Premium White & Mint Theme */}
      <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-[#132D26] border-r border-[#E2EAE4] dark:border-[#1D453B] h-screen sticky top-0 shrink-0 transition-colors">
        {/* Brand / Logo */}
        <div className="p-6 border-b border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#218C65] flex items-center justify-center text-white shadow-xs">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm tracking-tight leading-tight">Smart Room</h1>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">University Scheduler</p>
            </div>
          </div>

          {/* Theme Quick Toggle */}
          <button
            onClick={toggleDarkMode}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#218C65] dark:text-slate-400 dark:hover:text-[#48B987] hover:bg-[#EAF7EF] dark:hover:bg-[#163C32] transition-colors cursor-pointer"
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Minimal Navigation Links */}
        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] font-semibold shadow-xs'
                    : 'text-[#64748B] dark:text-slate-400 hover:text-[#163C32] dark:hover:text-[#F3F7F4] hover:bg-[#F3F7F4] dark:hover:bg-[#163C32]/40'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#218C65] dark:text-[#48B987]' : 'text-[#64748B]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Profile & Footer Section with Thin Divider */}
        <div className="p-4 border-t border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#0C1E19]/60">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] flex items-center justify-center font-bold text-xs shrink-0">
              {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#1F2937] dark:text-[#F3F7F4] truncate">{user?.name || user?.email || 'User'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8] capitalize">{user?.role || 'student'}</span>
                {toggleRole && (
                  <button
                    onClick={toggleRole}
                    className="text-[9px] text-[#218C65] dark:text-[#48B987] hover:underline cursor-pointer"
                    title="Switch role"
                  >
                    (switch)
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#64748B] dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors border border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#132D26] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden bg-white dark:bg-[#132D26] border-b border-[#E2EAE4] dark:border-[#1D453B] px-4 py-3 flex items-center justify-between sticky top-0 z-40 transition-colors">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#218C65] flex items-center justify-center text-white">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm">Smart Room</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={toggleDarkMode}
            className="p-1.5 text-[#64748B] hover:text-[#218C65] dark:text-slate-400 dark:hover:text-[#48B987] rounded-lg hover:bg-[#EAF7EF] dark:hover:bg-[#163C32] transition-colors"
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 text-[#64748B] dark:text-slate-300 hover:text-[#163C32] dark:hover:text-white rounded-lg hover:bg-[#F3F7F4] dark:hover:bg-slate-800"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-13 bg-white dark:bg-[#132D26] border-b border-[#E2EAE4] dark:border-[#1D453B] p-4 shadow-md z-50 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium ${
                  isActive ? 'bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] font-semibold' : 'text-[#64748B] dark:text-slate-300 hover:bg-[#F3F7F4] dark:hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#218C65] dark:text-[#48B987]' : 'text-[#64748B]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="pt-3 mt-2 border-t border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between">
            <div className="text-xs text-[#64748B] dark:text-slate-400">
              <span className="font-semibold text-[#1F2937] dark:text-slate-200">{user?.name || user?.email}</span> ({user?.role})
            </div>
            <button
              onClick={onLogout}
              className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1 font-medium hover:underline"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-[#132D26] border-t border-[#E2EAE4] dark:border-[#1D453B] z-40 flex items-center justify-around py-2 px-1 transition-colors">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-[#218C65] dark:text-[#48B987]' : 'text-[#64748B] dark:text-slate-500 hover:text-[#163C32] dark:hover:text-slate-300'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

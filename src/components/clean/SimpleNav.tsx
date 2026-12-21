import React from 'react';
import {
  LayoutDashboard,
  Search,
  CalendarDays,
  CalendarPlus,
  BookmarkCheck,
  Sparkles,
  ShieldCheck,
  LogOut,
  Building2,
  Menu,
  X,
  Sun,
  Moon
} from 'lucide-react';

export type NavTab = 'home' | 'rooms' | 'schedule' | 'book' | 'bookings' | 'ai' | 'admin';

interface SimpleNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: any;
  onLogout: () => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  pendingCount?: number;
}

export const SimpleNav: React.FC<SimpleNavProps> = ({
  activeTab,
  onSelectTab,
  user,
  onLogout,
  isDarkMode,
  toggleDarkMode,
  pendingCount = 0
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const navItems = [
    { id: 'home' as NavTab, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'rooms' as NavTab, label: 'Rooms', icon: Search },
    { id: 'schedule' as NavTab, label: 'Schedule', icon: CalendarDays },
    { id: 'book' as NavTab, label: 'Book a Room', icon: CalendarPlus },
    { id: 'bookings' as NavTab, label: 'My Bookings', icon: BookmarkCheck },
    { id: 'ai' as NavTab, label: 'AI Allocator', icon: Sparkles },
    ...(user?.role === 'admin'
      ? [{ id: 'admin' as NavTab, label: 'Admin', icon: ShieldCheck, badge: pendingCount }]
      : [])
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-[#132D26] border-r border-[#E2EAE4] dark:border-[#1D453B] h-screen sticky top-0 shrink-0 transition-colors">
        <div className="p-5 border-b border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#218C65] flex items-center justify-center text-white shadow-xs shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm tracking-tight leading-tight truncate">
                Campus Scheduler
              </h1>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">IIT (BHU), Varanasi</p>
            </div>
          </div>

          <button
            onClick={toggleDarkMode}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#218C65] dark:text-slate-400 hover:bg-[#EAF7EF] dark:hover:bg-[#163C32] transition-colors cursor-pointer shrink-0"
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item: any) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] font-semibold shadow-xs'
                    : 'text-[#64748B] dark:text-slate-400 hover:text-[#163C32] dark:hover:text-[#F3F7F4] hover:bg-[#F3F7F4] dark:hover:bg-[#163C32]/40'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#218C65] dark:text-[#48B987]' : 'text-[#64748B]'}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2EAE4] dark:border-[#1D453B] bg-white dark:bg-[#0C1E19]/60">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] flex items-center justify-center font-bold text-xs shrink-0">
              {(user?.fullName || user?.name || user?.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#1F2937] dark:text-[#F3F7F4] truncate">
                {user?.fullName || user?.name || user?.email || 'Campus User'}
              </p>
              <span className="inline-block text-[11px] font-semibold text-[#218C65] dark:text-[#48B987] capitalize">
                {user?.role || 'student'}
              </span>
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
      <header className="md:hidden bg-white dark:bg-[#132D26] border-b border-[#E2EAE4] dark:border-[#1D453B] px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#218C65] flex items-center justify-center text-white">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="font-bold text-[#163C32] dark:text-[#EAF7EF] text-sm">Campus Scheduler</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={toggleDarkMode}
            className="p-1.5 text-[#64748B] rounded-lg hover:bg-[#EAF7EF]"
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 text-[#64748B] rounded-lg hover:bg-[#F3F7F4]"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-13 bg-white dark:bg-[#132D26] border-b border-[#E2EAE4] dark:border-[#1D453B] p-4 shadow-md z-50 space-y-1">
          {navItems.map((item: any) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium ${
                  isActive
                    ? 'bg-[#EAF7EF] dark:bg-[#163C32] text-[#218C65] dark:text-[#48B987] font-semibold'
                    : 'text-[#64748B] dark:text-slate-300'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-3 mt-2 border-t border-[#E2EAE4] dark:border-[#1D453B] flex items-center justify-between">
            <div className="text-xs text-[#64748B]">
              <span className="font-semibold text-[#1F2937] dark:text-slate-200">{user?.fullName || user?.email}</span> ({user?.role})
            </div>
            <button onClick={onLogout} className="text-xs text-red-600 flex items-center gap-1 font-medium">
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-[#132D26] border-t border-[#E2EAE4] dark:border-[#1D453B] z-40 flex items-center justify-around py-1.5 px-1 pb-safe">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 px-1.5 rounded-lg text-[11px] font-medium ${
                isActive ? 'text-[#218C65] dark:text-[#48B987]' : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-[58px]">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

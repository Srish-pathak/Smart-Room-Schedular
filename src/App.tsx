import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from './auth/useAuth';
import { Room, Booking, MaintenanceBlock, InstitutionalConfig } from './types';
import { apiClient } from './lib/apiClient';

import { SimpleNav, NavTab } from './components/clean/SimpleNav';
import { HomeDashboard } from './components/clean/HomeDashboard';
import { FindRoomPage } from './components/clean/FindRoomPage';
import { SchedulePage } from './components/clean/SchedulePage';
import { BookRoomPage } from './components/clean/BookRoomPage';
import { MyBookingsPage } from './components/clean/MyBookingsPage';
import { SimpleAIAssistant } from './components/clean/SimpleAIAssistant';
import { SimpleAdminPanel } from './components/clean/SimpleAdminPanel';
import { SimpleBookingModal } from './components/clean/SimpleBookingModal';
import { RoomDetailsModal } from './components/clean/RoomDetailsModal';
import { LoginView } from './components/LoginView';

export default function App() {
  const { user: authUser, loading: authLoading, signIn, signUp, signInWithGoogle, logout: centralLogout } = useAuth();

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [searchFilters, setSearchFilters] = useState<{
    date?: string;
    startTime?: string;
    endTime?: string;
    capacity?: number;
    building?: string;
  }>({});

  const [preselectedRoom, setPreselectedRoom] = useState<Room | null>(null);
  const [preselectedSlot, setPreselectedSlot] = useState<{ date: string; startTime: string; endTime: string } | undefined>(undefined);

  const [bookingModalRoom, setBookingModalRoom] = useState<Room | null>(null);
  const [bookingModalSlot, setBookingModalSlot] = useState<{ date: string; startTime: string; endTime: string } | undefined>(undefined);
  const [detailsModalRoom, setDetailsModalRoom] = useState<Room | null>(null);

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);

  const [loginEmail, setLoginEmail] = useState(() => localStorage.getItem('rememberedEmail') || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerRole, setRegisterRole] = useState<'student' | 'faculty'>('student');

  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [maintenanceBlocks, setMaintenanceBlocks] = useState<MaintenanceBlock[]>([]);
  const [config, setConfig] = useState<InstitutionalConfig | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [apiLoadError, setApiLoadError] = useState<string | null>(null);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const refreshData = useCallback(async () => {
    setLoadingData(true);
    setApiLoadError(null);
    try {
      const [loadedRooms, loadedConfig] = await Promise.all([
        apiClient.listRooms(),
        apiClient.getConfig().catch(() => null)
      ]);
      setRooms(loadedRooms);
      if (loadedConfig) setConfig(loadedConfig);

      if (authUser) {
        const [scheduleRes, myRes] = await Promise.all([
          apiClient.getSchedule().catch(() => ({ bookings: [], maintenanceBlocks: [] })),
          apiClient.getMyBookings().catch(() => ({ bookings: [] }))
        ]);

        setMaintenanceBlocks(scheduleRes.maintenanceBlocks || []);
        setMyBookings(myRes.bookings || []);

        if (authUser.role === 'admin') {
          const adminAll = await apiClient.adminListBookings({ limit: 100 }).catch(() => null);
          if (adminAll) {
            setBookings(adminAll.bookings);
          } else {
            setBookings(scheduleRes.bookings || []);
          }
        } else {
          // Merge schedule bookings with user's own historical (rejected/cancelled) bookings
          const byId = new Map<string, Booking>();
          for (const b of scheduleRes.bookings || []) byId.set(b.id, b);
          for (const b of myRes.bookings || []) byId.set(b.id, b);
          setBookings(Array.from(byId.values()));
        }
      } else {
        setBookings([]);
        setMyBookings([]);
        setMaintenanceBlocks([]);
      }
    } catch (err: any) {
      setApiLoadError(err?.message || 'Unable to connect to Campus Room Scheduler backend.');
    } finally {
      setLoadingData(false);
    }
  }, [authUser]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Prevent unauthorized URL/tab access to admin view
  useEffect(() => {
    if (activeTab === 'admin' && authUser?.role !== 'admin') {
      setActiveTab('home');
    }
  }, [activeTab, authUser?.role]);

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      await signIn(loginEmail, loginPassword);
      showToast('Signed in successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Sign in failed.', 'error');
      throw err;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCredentialsRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      await signUp(registerEmail, registerPassword, registerName, registerRole);
      showToast('Account created successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Registration failed.', 'error');
      throw err;
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await centralLogout();
    setActiveTab('home');
    showToast('Signed out.', 'info');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F3F7F4] dark:bg-[#0C1E19] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#218C65]/30 border-t-[#218C65] rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#64748B]">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginView
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
        isRegisterMode={isRegisterMode}
        setIsRegisterMode={setIsRegisterMode}
        loginEmail={loginEmail}
        setLoginEmail={setLoginEmail}
        loginPassword={loginPassword}
        setLoginPassword={setLoginPassword}
        registerName={registerName}
        setRegisterName={setRegisterName}
        registerEmail={registerEmail}
        setRegisterEmail={setRegisterEmail}
        registerPassword={registerPassword}
        setRegisterPassword={setRegisterPassword}
        registerRole={registerRole}
        setRegisterRole={setRegisterRole}
        isLoggingIn={isLoggingIn}
        handleCredentialsLogin={handleCredentialsLogin}
        handleCredentialsRegister={handleCredentialsRegister}
        handleGoogleSignIn={signInWithGoogle}
        roomCount={rooms.length}
      />
    );
  }

  const pendingCount = bookings.filter((b) => b.status === 'Pending').length;

  return (
    <div className="min-h-screen bg-[#F3F7F4] dark:bg-[#0C1E19] text-[#1F2937] dark:text-[#F3F7F4] flex flex-col md:flex-row antialiased transition-colors">
      <SimpleNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={authUser}
        onLogout={handleLogout}
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
        pendingCount={pendingCount}
      />

      <main className="flex-1 p-4 md:p-8 overflow-y-auto max-w-6xl mx-auto w-full mb-16 md:mb-0">
        {apiLoadError && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between gap-2">
            <span>{apiLoadError}</span>
            <button onClick={refreshData} className="px-3 py-1 bg-red-600 text-white rounded-lg font-semibold cursor-pointer">
              Retry
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <HomeDashboard
            user={authUser}
            rooms={rooms}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            loading={loadingData}
            onFindRooms={(filters) => {
              setSearchFilters(filters);
              setActiveTab('rooms');
            }}
            onBookRoom={(room) => {
              setBookingModalRoom(room);
              setBookingModalSlot(undefined);
            }}
            onViewRoomDetails={(room) => setDetailsModalRoom(room)}
            onGoToMyBookings={() => setActiveTab('bookings')}
            onGoToSchedule={() => setActiveTab('schedule')}
          />
        )}

        {activeTab === 'rooms' && (
          <FindRoomPage
            rooms={rooms}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            pendingBlocksAvailability={config?.pendingBlocksAvailability ?? false}
            initialFilters={searchFilters}
            onBookRoom={(room, slot) => {
              setBookingModalRoom(room);
              setBookingModalSlot(slot);
            }}
            onViewRoomDetails={(room) => setDetailsModalRoom(room)}
          />
        )}

        {activeTab === 'schedule' && (
          <SchedulePage
            rooms={rooms}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            onQuickBookSlot={(room, slot) => {
              setBookingModalRoom(room);
              setBookingModalSlot(slot);
            }}
          />
        )}

        {activeTab === 'book' && (
          <BookRoomPage
            rooms={rooms}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            pendingBlocksAvailability={config?.pendingBlocksAvailability ?? false}
            preselectedRoom={preselectedRoom}
            preselectedSlot={preselectedSlot}
            onBookingSuccess={() => {
              refreshData();
            }}
            onGoToMyBookings={() => setActiveTab('bookings')}
          />
        )}

        {activeTab === 'bookings' && (
          <MyBookingsPage
            user={authUser}
            bookings={myBookings.length > 0 ? myBookings : bookings}
            rooms={rooms}
            onRefresh={refreshData}
            onFindRooms={() => setActiveTab('rooms')}
            onNotify={showToast}
          />
        )}

        {activeTab === 'ai' && (
          <SimpleAIAssistant
            rooms={rooms}
            onBookRoom={(room, slot) => {
              setPreselectedRoom(room);
              setPreselectedSlot(slot);
              setActiveTab('book');
            }}
          />
        )}

        {activeTab === 'admin' && authUser.role === 'admin' && (
          <SimpleAdminPanel
            rooms={rooms}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            config={config}
            onRefresh={refreshData}
            onNotify={showToast}
          />
        )}
      </main>

      <SimpleBookingModal
        room={bookingModalRoom}
        initialSlot={bookingModalSlot}
        user={authUser}
        isOpen={Boolean(bookingModalRoom)}
        onClose={() => setBookingModalRoom(null)}
        onBookingSuccess={(bk) => {
          refreshData();
          showToast(
            bk.status === 'Pending'
              ? 'Booking request submitted for administrator approval.'
              : 'Room booked successfully!',
            'success'
          );
        }}
        onSelectAlternativeRoom={(altRoom) => {
          setBookingModalRoom(altRoom);
          showToast(`Selected alternative room: ${altRoom.name}`, 'info');
        }}
        allRooms={rooms}
      />

      <RoomDetailsModal
        room={detailsModalRoom}
        bookings={bookings}
        maintenanceBlocks={maintenanceBlocks}
        isOpen={Boolean(detailsModalRoom)}
        onClose={() => setDetailsModalRoom(null)}
        onBookRoom={(room) => {
          setBookingModalRoom(room);
          setBookingModalSlot(undefined);
        }}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-lg border text-xs font-medium ${
              toast.type === 'success'
                ? 'bg-emerald-700 text-white border-emerald-600'
                : toast.type === 'error'
                ? 'bg-red-600 text-white border-red-500'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}

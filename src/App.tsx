import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from './auth/useAuth';
import { Room, Booking } from './types';
import {
  authAPI,
  roomsAPI,
  bookingsAPI,
  setSessionToken,
  getSessionToken,
  defaultIITBHURooms
} from './lib/api';
import { collection, onSnapshot, getDocs, query, limit } from 'firebase/firestore';
import { db } from './firebase/firebase';

// Clean Redesigned Components
import { SimpleNav, NavTab } from './components/clean/SimpleNav';
import { HomeDashboard } from './components/clean/HomeDashboard';
import { FindRoomPage } from './components/clean/FindRoomPage';
import { MyBookingsPage } from './components/clean/MyBookingsPage';
import { SimpleAIAssistant } from './components/clean/SimpleAIAssistant';
import { SimpleAdminPanel } from './components/clean/SimpleAdminPanel';
import { SimpleBookingModal } from './components/clean/SimpleBookingModal';
import { RoomDetailsModal } from './components/clean/RoomDetailsModal';

// Auth Login View
import { LoginView } from './components/LoginView';

export default function App() {
  const { user: authUser, loading: authLoading, signIn, signUp, signInWithGoogle, logout: centralLogout, refreshUser } = useAuth();

  // Navigation tab
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  // Search filter state passed from Home to Find Room
  const [searchFilters, setSearchFilters] = useState<{
    date?: string;
    startTime?: string;
    endTime?: string;
    capacity?: number;
    building?: string;
  }>({});

  // Modal states
  const [bookingModalRoom, setBookingModalRoom] = useState<Room | null>(null);
  const [bookingModalSlot, setBookingModalSlot] = useState<{ date: string; startTime: string; endTime: string } | undefined>(undefined);
  const [detailsModalRoom, setDetailsModalRoom] = useState<Room | null>(null);

  // User state
  const [user, setUser] = useState<any>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  // Theme state supporting system preferences & persistence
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

  const toggleDarkMode = () => setIsDarkMode(prev => !prev);

  // Form states for login/signup
  const [loginEmail, setLoginEmail] = useState(() => localStorage.getItem('rememberedEmail') || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerRole, setRegisterRole] = useState<'user' | 'admin'>('user');

  // Data states
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Sync auth state
  useEffect(() => {
    if (!authLoading) {
      if (authUser) {
        setUser({
          uid: authUser.uid,
          name: authUser.fullName,
          fullName: authUser.fullName,
          email: authUser.email,
          role: authUser.role === 'admin' ? 'admin' : 'student'
        });
        setNeedsAuth(false);
      } else {
        const storedToken = getSessionToken();
        if (storedToken) {
          try {
            const parsed = JSON.parse(atob(storedToken));
            setUser({
              uid: parsed.uid || parsed.id || 'usr-local',
              name: parsed.name || parsed.fullName || 'Campus Member',
              fullName: parsed.fullName || parsed.name || 'Campus Member',
              email: parsed.email || 'user@university.edu',
              role: parsed.role || 'student'
            });
            setNeedsAuth(false);
            return;
          } catch {
            // ignore
          }
        }
        setUser(null);
        setNeedsAuth(true);
      }
    }
  }, [authUser, authLoading]);

  // Load Rooms & Bookings
  const refreshData = async () => {
    try {
      setLoadingRooms(true);
      // Fetch rooms
      let loadedRooms: Room[] = [];
      try {
        const res = await roomsAPI.list();
        if (res && res.length > 0) {
          loadedRooms = res;
        }
      } catch {
        // Fallback to default verified rooms
        loadedRooms = defaultIITBHURooms as any;
      }

      if (loadedRooms.length === 0) {
        loadedRooms = defaultIITBHURooms as any;
      }
      setRooms(loadedRooms);

      // Fetch bookings
      try {
        const bList = await bookingsAPI.list();
        setBookings(bList || []);
      } catch {
        // In-memory / initial empty bookings
      }
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    refreshData();

    // Listen to realtime updates if Firestore is active
    if (db) {
      try {
        const unsub = onSnapshot(collection(db, 'bookings'), (snap) => {
          const list: Booking[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
          setBookings(list);
        });
        return () => unsub();
      } catch (err) {
        console.warn('Realtime firestore listener inactive, using polling API.');
      }
    }
  }, []);

  // Quick Role Toggle for Testing & Exploration
  const toggleRole = () => {
    setUser((prev: any) => {
      if (!prev) return null;
      const nextRole = prev.role === 'admin' ? 'student' : 'admin';
      const updated = { ...prev, role: nextRole };
      setSessionToken(btoa(JSON.stringify(updated)), true);
      showToast(`Switched view to ${nextRole === 'admin' ? 'Platform Admin' : 'Student / Faculty'}`, 'info');
      return updated;
    });
  };

  // Auth Handlers
  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      await signIn(loginEmail, loginPassword);
      showToast('Logged in successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Login failed', 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCredentialsRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      await signUp(registerEmail, registerPassword, registerName, registerRole === 'admin' ? 'admin' : 'student');
      showToast('Account created successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Registration failed', 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await centralLogout();
    setSessionToken(null);
    setUser(null);
    setNeedsAuth(true);
    showToast('Signed out', 'info');
  };

  const fillPredefinedCredentials = (role: 'admin' | 'user') => {
    if (role === 'admin') {
      setLoginEmail('admin@university.edu');
      setLoginPassword('Admin@123456');
    } else {
      setLoginEmail('student@university.edu');
      setLoginPassword('Student@123456');
    }
  };

  // If user is not authenticated, render LoginView
  if (needsAuth) {
    return (
      <LoginView
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
        currentTime={new Date().toLocaleTimeString()}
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
        fillPredefinedCredentials={fillPredefinedCredentials}
        handleCredentialsLogin={handleCredentialsLogin}
        handleCredentialsRegister={handleCredentialsRegister}
        handleGoogleSignIn={signInWithGoogle}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F7F4] dark:bg-slate-950 text-[#1F2937] dark:text-slate-100 flex flex-col md:flex-row antialiased transition-colors">
      {/* Small Sidebar Navigation on Desktop & Mobile Header/Bar */}
      <SimpleNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={user}
        onLogout={handleLogout}
        toggleRole={toggleRole}
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
      />

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-8 md:pl-10 overflow-y-auto max-w-6xl mx-auto w-full mb-16 md:mb-0">
        {activeTab === 'home' && (
          <HomeDashboard
            user={user}
            rooms={rooms}
            bookings={bookings}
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
          />
        )}

        {activeTab === 'rooms' && (
          <FindRoomPage
            rooms={rooms}
            initialFilters={searchFilters}
            onBookRoom={(room, slot) => {
              setBookingModalRoom(room);
              setBookingModalSlot(slot);
            }}
            onViewRoomDetails={(room) => setDetailsModalRoom(room)}
          />
        )}

        {activeTab === 'bookings' && (
          <MyBookingsPage
            user={user}
            bookings={bookings}
            rooms={rooms}
            onRefresh={refreshData}
            onFindRooms={() => setActiveTab('rooms')}
          />
        )}

        {activeTab === 'ai' && (
          <SimpleAIAssistant
            rooms={rooms}
            onBookRoom={(room) => setBookingModalRoom(room)}
          />
        )}

        {activeTab === 'admin' && user?.role === 'admin' && (
          <SimpleAdminPanel
            rooms={rooms}
            bookings={bookings}
            onRefresh={refreshData}
          />
        )}
      </main>

      {/* Booking Modal */}
      <SimpleBookingModal
        room={bookingModalRoom}
        initialSlot={bookingModalSlot}
        user={user}
        isOpen={Boolean(bookingModalRoom)}
        onClose={() => setBookingModalRoom(null)}
        onBookingSuccess={() => {
          refreshData();
          showToast('Room booked successfully!', 'success');
        }}
        onSelectAlternativeRoom={(altRoom) => {
          setBookingModalRoom(altRoom);
          showToast(`Selected sister room: ${altRoom.name}`, 'info');
        }}
        allRooms={rooms}
      />

      {/* Room Details Modal */}
      <RoomDetailsModal
        room={detailsModalRoom}
        isOpen={Boolean(detailsModalRoom)}
        onClose={() => setDetailsModalRoom(null)}
        onBookRoom={(room) => {
          setBookingModalRoom(room);
          setBookingModalSlot(undefined);
        }}
      />

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className={`px-4 py-2.5 rounded-xl shadow-lg border text-xs font-medium flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : toast.type === 'error'
              ? 'bg-red-600 text-white border-red-500'
              : 'bg-slate-900 text-white border-slate-800'
          }`}>
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

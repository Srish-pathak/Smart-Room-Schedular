import { createContext, useState, useEffect, ReactNode } from 'react';
import { onAuthStateChanged, User as FirebaseUser, getRedirectResult } from 'firebase/auth';
import { auth } from '../firebase/firebase';
import { authService } from '../services/authService';

export interface AuthUser {
  uid: string;
  fullName: string;
  email: string;
  role: 'student' | 'faculty' | 'admin';
  profilePhoto: string;
  createdAt?: string;
  lastLogin?: string;
  isVerified: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role?: 'student' | 'faculty') => Promise<any>;
  signIn: (email: string, password: string) => Promise<any>;
  signInWithGoogle: () => Promise<any>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [redirectChecking, setRedirectChecking] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const handleRedirectResult = async () => {
      if (sessionStorage.getItem('auth_redirect_pending') !== 'true') return;
      setRedirectChecking(true);
      setAuthError(null);
      try {
        const result = await getRedirectResult(auth);
        if (result && active) {
          await authService.processGoogleUser(result.user);
        }
      } catch (error: any) {
        if (active) {
          setAuthError(error?.message || 'Google Sign-In failed.');
        }
      } finally {
        sessionStorage.removeItem('auth_redirect_pending');
        if (active) {
          setTimeout(() => {
            if (active && !authError) setRedirectChecking(false);
          }, 800);
        }
      }
    };
    handleRedirectResult();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const profile = await authService.loadAuthoritativeProfile(fbUser);
          setUser({
            uid: fbUser.uid,
            fullName: profile.fullName,
            email: profile.email,
            role: profile.role,
            profilePhoto: profile.profilePhoto,
            isVerified: fbUser.emailVerified
          });
        } catch {
          setUser({
            uid: fbUser.uid,
            fullName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Campus Member',
            email: (fbUser.email || '').toLowerCase(),
            role: 'student',
            profilePhoto: fbUser.photoURL || '',
            isVerified: fbUser.emailVerified
          });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    role: 'student' | 'faculty' = 'student'
  ) => {
    setLoading(true);
    try {
      const result = await authService.signUp(email, password, fullName, role);
      setFirebaseUser(result.firebaseUser);
      setUser({
        uid: result.firebaseUser.uid,
        fullName: result.userProfile.fullName,
        email: result.userProfile.email,
        role: result.userProfile.role,
        profilePhoto: result.userProfile.profilePhoto,
        isVerified: result.firebaseUser.emailVerified
      });
      return result;
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const result = await authService.signIn(email, password);
      setFirebaseUser(result.firebaseUser);
      setUser({
        uid: result.firebaseUser.uid,
        fullName: result.userProfile.fullName,
        email: result.userProfile.email,
        role: result.userProfile.role,
        profilePhoto: result.userProfile.profilePhoto,
        isVerified: result.firebaseUser.emailVerified
      });
      return result;
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await authService.signInWithGoogle();
      if (result && (result as any).isRedirecting) return result;
      setFirebaseUser(result.firebaseUser);
      setUser({
        uid: result.firebaseUser.uid,
        fullName: result.userProfile.fullName,
        email: result.userProfile.email,
        role: result.userProfile.role,
        profilePhoto: result.userProfile.profilePhoto,
        isVerified: result.firebaseUser.emailVerified
      });
      return result;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await authService.logout();
      setFirebaseUser(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email: string) => {
    await authService.resetPassword(email);
  };

  const sendVerificationEmail = async () => {
    await authService.sendEmailVerification();
  };

  const refreshUser = async () => {
    const fbUser = auth.currentUser;
    if (fbUser) {
      await fbUser.reload();
      const profile = await authService.loadAuthoritativeProfile(fbUser);
      setFirebaseUser(fbUser);
      setUser({
        uid: fbUser.uid,
        fullName: profile.fullName,
        email: profile.email,
        role: profile.role,
        profilePhoto: profile.profilePhoto,
        isVerified: fbUser.emailVerified
      });
    }
  };

  if (redirectChecking) {
    return (
      <div className="min-h-screen bg-[#F3F7F4] dark:bg-[#0C1E19] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#132D26] border border-[#E2EAE4] dark:border-[#1D453B] rounded-3xl p-8 shadow-sm text-center space-y-4">
          <h2 className="text-lg font-bold text-[#163C32] dark:text-[#EAF7EF]">
            {authError ? 'Authentication Notice' : 'Verifying Google Sign-In'}
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            {authError || 'Synchronizing your session securely...'}
          </p>
          {authError && (
            <button
              onClick={() => {
                setRedirectChecking(false);
                setAuthError(null);
              }}
              className="px-4 py-2 bg-[#218C65] text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Return to Sign In
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        logout,
        resetPassword,
        sendVerificationEmail,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

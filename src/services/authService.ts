import {
  createUserWithEmailAndPassword as fbCreateUser,
  signInWithEmailAndPassword as fbSignIn,
  signOut as fbSignOut,
  sendPasswordResetEmail as fbSendReset,
  sendEmailVerification as fbSendVerification,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
  updateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/firebase';

export function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: 'student' | 'faculty' | 'admin';
  department?: string;
  profilePhoto: string;
  createdAt: string;
  lastLogin: string;
  isVerified: boolean;
}

async function syncBackendProfile(
  fbUser: FirebaseUser,
  payload: { fullName?: string; requestedRole?: 'student' | 'faculty' }
): Promise<UserProfile['role'] | null> {
  try {
    const idToken = await fbUser.getIdToken();
    const res = await fetch('/api/v1/auth/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`
      },
      body: JSON.stringify(payload)
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const data = await res.json();
      return data.user?.role || null;
    }
  } catch {
    // Non-fatal if backend offline; Firestore profile still queried safely
  }
  return null;
}

export const authService = {
  /**
   * Registers a user with Firebase Auth and provisions a non-privileged profile ('student' or 'faculty').
   * Admin roles cannot be self-assigned during signup.
   */
  async signUp(
    email: string,
    password: string,
    fullName: string,
    requestedRole: 'student' | 'faculty' = 'student'
  ) {
    const lowerEmail = email.toLowerCase();
    const safeRequestedRole: 'student' | 'faculty' = requestedRole === 'faculty' ? 'faculty' : 'student';

    let userCredential;
    try {
      userCredential = await fbCreateUser(auth, email, password);
      await updateProfile(userCredential.user, { displayName: fullName });
    } catch (fbError: any) {
      if (fbError.code === 'auth/email-already-in-use') {
        throw new Error('An account already exists with this email address.');
      } else if (fbError.code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters long.');
      } else if (fbError.code === 'auth/network-request-failed') {
        throw new Error('Network error: Unable to reach authentication server.');
      }
      throw fbError;
    }

    const user = userCredential.user;
    const serverRole = await syncBackendProfile(user, { fullName, requestedRole: safeRequestedRole });
    const finalRole: UserProfile['role'] = serverRole || safeRequestedRole;

    const userProfile: UserProfile = {
      uid: user.uid,
      fullName,
      email: lowerEmail,
      role: finalRole,
      profilePhoto: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(fullName)}`,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      isVerified: user.emailVerified
    };

    try {
      await setDoc(doc(db, 'users', user.uid), userProfile, { merge: true });
    } catch (err) {
      console.warn('Firestore user profile write deferred:', err);
    }

    try {
      await fbSendVerification(user);
    } catch {
      // optional email verification
    }

    return {
      firebaseUser: user,
      userProfile
    };
  },

  async signIn(email: string, password: string) {
    let userCredential;
    try {
      userCredential = await fbSignIn(auth, email, password);
    } catch (fbError: any) {
      if (fbError.code === 'auth/network-request-failed') {
        throw new Error('Network error: Unable to reach authentication server.');
      } else if (
        fbError.code === 'auth/user-not-found' ||
        fbError.code === 'auth/wrong-password' ||
        fbError.code === 'auth/invalid-credential'
      ) {
        throw new Error('Invalid email or password.');
      } else if (fbError.code === 'auth/too-many-requests') {
        throw new Error('Too many failed attempts. Please try again later.');
      }
      throw fbError;
    }

    const user = userCredential.user;
    const userProfile = await this.loadAuthoritativeProfile(user);
    return {
      firebaseUser: user,
      userProfile
    };
  },

  async loadAuthoritativeProfile(fbUser: FirebaseUser): Promise<UserProfile> {
    let role: UserProfile['role'] = 'student';
    let fullName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Campus Member';

    try {
      const userDoc = await getDoc(doc(db, 'users', fbUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data() as UserProfile;
        role = data.role || 'student';
        fullName = data.fullName || fullName;
        await updateDoc(doc(db, 'users', fbUser.uid), {
          lastLogin: new Date().toISOString(),
          isVerified: fbUser.emailVerified
        }).catch(() => {});
      } else {
        const profile: UserProfile = {
          uid: fbUser.uid,
          fullName,
          email: (fbUser.email || '').toLowerCase(),
          role: 'student',
          profilePhoto: fbUser.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(fullName)}`,
          createdAt: new Date().toISOString(),
          lastLogin: new Date().toISOString(),
          isVerified: fbUser.emailVerified
        };
        await setDoc(doc(db, 'users', fbUser.uid), profile, { merge: true }).catch(() => {});
      }
    } catch {
      // fallback safely to student if Firestore offline
    }

    // Authoritative server sync (may grant admin if ADMIN_EMAILS configured on server)
    const serverRole = await syncBackendProfile(fbUser, { fullName });
    if (serverRole) {
      role = serverRole;
    }

    return {
      uid: fbUser.uid,
      fullName,
      email: (fbUser.email || '').toLowerCase(),
      role,
      profilePhoto: fbUser.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(fullName)}`,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      isVerified: fbUser.emailVerified
    };
  },

  async processGoogleUser(user: FirebaseUser) {
    const userProfile = await this.loadAuthoritativeProfile(user);
    return {
      firebaseUser: user,
      userProfile
    };
  },

  async signInWithGoogle() {
    const provider = new GoogleAuthProvider();
    if (isRunningInIframe()) {
      sessionStorage.setItem('auth_redirect_pending', 'true');
      await signInWithRedirect(auth, provider);
      return { isRedirecting: true } as any;
    }
    const userCredential = await signInWithPopup(auth, provider);
    return this.processGoogleUser(userCredential.user);
  },

  async logout() {
    await fbSignOut(auth);
  },

  async resetPassword(email: string) {
    await fbSendReset(auth, email);
  },

  async sendEmailVerification() {
    const user = auth.currentUser;
    if (!user) throw new Error('No user is currently signed in.');
    await fbSendVerification(user);
  }
};

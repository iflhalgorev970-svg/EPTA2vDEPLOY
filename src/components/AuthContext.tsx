import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile } from '../types';
import { api } from '../lib/api';

interface AuthContextType {
  user: { uid: string; email: string; displayName: string; photoURL: string } | null;
  profile: UserProfile | null;
  loading: boolean;
  isBannedError: boolean;
  clearBanError: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, securityAnswer: string, botTrap: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isBannedError, setIsBannedError] = useState(false);

  const clearBanError = () => setIsBannedError(false);

  useEffect(() => {
    const initAuth = async () => {
      const savedUser = localStorage.getItem('epta_user');
      if (savedUser) {
        try {
          const u = JSON.parse(savedUser);
          const userId = u.id || u.uid || u.userId;
          
          // Verify user exists on server
          try {
            const serverUser = await api.getUser(userId);
            if (serverUser) {
              const profileData: UserProfile = {
                userId: userId,
                name: serverUser.name,
                handle: serverUser.handle,
                avatar: serverUser.avatar,
                bio: serverUser.bio || '',
                role: serverUser.role,
                isVerified: !!serverUser.isVerified,
                isBanned: !!serverUser.isBanned,
                isEmailVerified: !!serverUser.isEmailVerified,
                warnings: serverUser.warnings || 0,
                createdAt: serverUser.createdAt
              };
              setUser(u);
              setProfile(profileData);
            } else {
              await signOut();
            }
          } catch (e: any) {
            const status = e.status;
            const errorMsg = e.message || String(e);
            
            if (errorMsg.includes('забанен')) {
              setIsBannedError(true);
              await signOut();
              setLoading(false);
              return;
            }

            // If it's a 404, 401 or explicitly "User not found" / "not exist"
            if (status === 404 || status === 401 || errorMsg.includes('User not found') || errorMsg.includes('not exist')) {
              console.log("Session expired or user not found, signing out...");
              await signOut();
            } else {
              console.error("Auth initialization error:", e);
              // Only keep local if it's NOT a 4xx error (e.g. 5xx or network)
              setUser(u);
              setProfile({
                userId: userId,
                name: u.name || u.displayName,
                handle: u.handle || u.displayName?.toLowerCase().replace(/\s/g, ''),
                avatar: u.avatar || u.photoURL,
                bio: u.bio || '',
                createdAt: u.createdAt
              });
            }
          }
        } catch (e) {
          console.error("Auth init error:", e);
          signOut();
        }
      }
      setLoading(false);
    };
    
    initAuth();
  }, []);

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const res = await api.login(email, password);
      
      const userId = res.id;
      const userObj = {
        uid: userId,
        id: userId,
        email: res.email,
        displayName: res.name,
        photoURL: res.avatar
      };
      
      setUser(userObj);
      setProfile({
        userId: userId,
        name: res.name,
        handle: res.handle,
        avatar: res.avatar,
        bio: res.bio || '',
        role: res.role,
        isVerified: !!res.isVerified,
        isBanned: !!res.isBanned,
        isEmailVerified: !!res.isEmailVerified,
        warnings: res.warnings || 0,
        createdAt: res.createdAt
      });
      
      localStorage.setItem('epta_user', JSON.stringify({
        ...res,
        ...userObj
      }));
    } catch (e: any) {
      if (e.message?.includes('забанен')) {
        setIsBannedError(true);
      }
      console.error("Login error:", e);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const register = async (email: string, password: string, name: string, securityAnswer: string, botTrap: string) => {
    setLoading(true);
    try {
      const res = await api.register(email, password, name, securityAnswer, botTrap);
      
      const userId = res.id;
      const userObj = {
        uid: userId,
        id: userId,
        email: res.email,
        displayName: res.name,
        photoURL: res.avatar
      };
      
      setUser(userObj);
      setProfile({
        userId: userId,
        name: res.name,
        handle: res.handle,
        avatar: res.avatar,
        bio: res.bio || '',
        role: res.role,
        isVerified: !!res.isVerified,
        isBanned: !!res.isBanned,
        isEmailVerified: !!res.isEmailVerified,
        warnings: res.warnings || 0,
        createdAt: res.createdAt
      });
      
      localStorage.setItem('epta_user', JSON.stringify({
        ...res,
        ...userObj
      }));
    } catch (e) {
      console.error("Registration error:", e);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    localStorage.removeItem('epta_user');
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, isBannedError, clearBanError, signIn, register, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

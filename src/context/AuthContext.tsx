import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AuthUser } from '../../shared/types.ts';
import { api, setInMemoryAuthToken } from '../lib/api.ts';

interface AuthContextValue {
  user: AuthUser | null;
  adminClaimed: boolean;
  requiresEnvPasscode: boolean;
  authModalOpen: boolean;
  openAuthModal: (defaultTab?: 'login' | 'register' | 'admin') => void;
  closeAuthModal: () => void;
  authTab: 'login' | 'register' | 'admin';
  setAuthTab: (tab: 'login' | 'register' | 'admin') => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  claimAdmin: (name: string, email: string, password: string, passcode?: string) => Promise<void>;
  logout: () => void;
  refreshAdminStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [adminClaimed, setAdminClaimed] = useState(false);
  const [requiresEnvPasscode, setRequiresEnvPasscode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'admin'>('login');

  const refreshAdminStatus = async () => {
    try {
      const status = await api.adminStatus();
      setAdminClaimed(status.adminClaimed);
      setRequiresEnvPasscode(status.requiresEnvPasscode);
    } catch {
      // Ignore transient boot checks
    }
  };

  useEffect(() => {
    refreshAdminStatus();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setInMemoryAuthToken(res.token);
    setUser(res.user);
    setAuthModalOpen(false);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await api.register({ name, email, password });
    setInMemoryAuthToken(res.token);
    setUser(res.user);
    setAuthModalOpen(false);
  };

  const claimAdmin = async (name: string, email: string, password: string, passcode?: string) => {
    const res = await api.claimAdmin({ name, email, password, passcode });
    setInMemoryAuthToken(res.token);
    setUser(res.user);
    setAdminClaimed(true);
    setAuthModalOpen(false);
  };

  const logout = () => {
    setInMemoryAuthToken(null);
    setUser(null);
  };

  const openAuthModal = (defaultTab: 'login' | 'register' | 'admin' = 'login') => {
    setAuthTab(defaultTab);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => setAuthModalOpen(false);

  return (
    <AuthContext.Provider
      value={{
        user,
        adminClaimed,
        requiresEnvPasscode,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
        authTab,
        setAuthTab,
        login,
        register,
        claimAdmin,
        logout,
        refreshAdminStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

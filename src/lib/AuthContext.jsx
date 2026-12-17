import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { apiClient } from '@/lib/apiClient';
import { getUserRole, isSuperAdmin } from '@/lib/authRoles';

const AuthContext = createContext();

function formatAuthUser(rawUser) {
  if (!rawUser) return null;
  const admin = isSuperAdmin(rawUser);
  return {
    ...rawUser,
    full_name:
      rawUser.user_metadata?.full_name ||
      rawUser.email?.split('@')[0] ||
      'Member',
    role: admin ? 'admin' : getUserRole(rawUser),
    created_date: rawUser.created_at || null,
  };
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState(null);

  const checkUserAuth = useCallback(async () => {
    if (!supabase) {
      setUser(null);
      setIsAuthenticated(false);
      setIsLoadingAuth(false);
      setAuthChecked(true);
      return;
    }

    setIsLoadingAuth(true);
    setAuthError(null);

    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Supabase auth timeout')), 3000)
      );
      const sessionResult = await Promise.race([
        supabase.auth.getSession(),
        timeoutPromise,
      ]);

      const sessionUser = sessionResult?.data?.session?.user || null;
      if (sessionUser) {
        setUser(formatAuthUser(sessionUser));
        setIsAuthenticated(true);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.warn('Auth session check fallback:', error?.message || error);
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkUserAuth();

    if (!supabase) return undefined;

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user || null;
      if (sessionUser) {
        setUser(formatAuthUser(sessionUser));
        setIsAuthenticated(true);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
      setAuthError(null);
      setIsLoadingAuth(false);
      setAuthChecked(true);
    });

    return () => {
      subscriptionData?.subscription?.unsubscribe?.();
    };
  }, [checkUserAuth]);

  const logout = async (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    if (shouldRedirect) {
      await apiClient.auth.logout(typeof shouldRedirect === 'string' ? shouldRedirect : '/');
    } else {
      await apiClient.auth.logout();
    }
  };

  const navigateToLogin = () => {
    apiClient.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoadingAuth,
        isLoadingPublicSettings,
        authChecked,
        authError,
        appPublicSettings: null,
        logout,
        navigateToLogin,
        checkUserAuth,
        checkAppState: checkUserAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient, { getStoredTokens, setStoredTokens } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrateSession = useCallback(async () => {
    const tokens = getStoredTokens();
    if (!tokens?.accessToken) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await apiClient.get('/auth/me');
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      setStoredTokens(null);
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();

    const handleSessionExpired = () => {
      setUser(null);
      setProfile(null);
    };
    window.addEventListener('ems:session-expired', handleSessionExpired);
    return () => window.removeEventListener('ems:session-expired', handleSessionExpired);
  }, [hydrateSession]);

  const login = async (email, password) => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    setStoredTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    setUser(data.user);
    setProfile(data.profile);
    return data;
  };

  const acceptInvite = async (token, password) => {
    const { data } = await apiClient.post('/auth/accept-invite', { token, password });
    setStoredTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    setUser(data.user);
    setProfile(data.profile);
    return data;
  };

  const logout = async () => {
    const tokens = getStoredTokens();
    try {
      if (tokens?.refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken: tokens.refreshToken });
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      setStoredTokens(null);
      setUser(null);
      setProfile(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthenticated: Boolean(user),
        login,
        acceptInvite,
        logout,
        refreshMe: hydrateSession,
        setProfile,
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

import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('taskflow_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('taskflow_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('taskflow_token')));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    authApi
      .getMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          localStorage.setItem('taskflow_user', JSON.stringify(me));
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem('taskflow_token');
          localStorage.removeItem('taskflow_user');
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const setSession = (nextUser, nextToken) => {
    localStorage.setItem('taskflow_token', nextToken);
    localStorage.setItem('taskflow_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    setSession(data.user, data.token);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    setSession(data.user, data.token);
    return data.user;
  };

  const refreshUser = async () => {
    const me = await authApi.getMe();
    setUser(me);
    localStorage.setItem('taskflow_user', JSON.stringify(me));
    return me;
  };

  const logout = () => {
    localStorage.removeItem('taskflow_token');
    localStorage.removeItem('taskflow_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

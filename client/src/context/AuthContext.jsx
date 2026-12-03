import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';

const AuthContext = createContext(null);

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable - ignore */
  }
};
const readUser = () => {
  try {
    return JSON.parse(read('gearoom_user'));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);

  const saveSession = (u, token) => {
    setUser(u);
    write('gearoom_user', JSON.stringify(u));
    write('gearoom_token', token);
  };

  const logout = () => {
    setUser(null);
    write('gearoom_user', null);
    write('gearoom_token', null);
  };

  // On page load, check the saved token with the server (also picks up role changes)
  useEffect(() => {
    if (!read('gearoom_token')) return;
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        write('gearoom_user', JSON.stringify(res.data.user));
      })
      .catch((err) => {
        if (err.response?.status === 401) logout(); // token expired or account removed
      });
  }, []);

  const value = useMemo(
    () => ({
      user, // { id, name, email, role } or null
      isAdmin: user?.role === 'admin',
      login: async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        saveSession(data.user, data.token);
        return data.user;
      },
      register: async (name, email, password) => {
        const { data } = await api.post('/auth/register', { name, email, password });
        saveSession(data.user, data.token);
        return data.user;
      },
      // after the profile is edited: keep the navbar name and the saved copy in step with the server
      updateUser: (u) => {
        setUser(u);
        write('gearoom_user', JSON.stringify(u));
      },
      logout,
      logout,
    }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedSession = localStorage.getItem('systemSession');
    if (savedSession) {
      const { user } = JSON.parse(savedSession);
      setUser(user);
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    // Frontend-only simulation
    const users = JSON.parse(localStorage.getItem('systemUsers') || '[]');
    const foundUser = users.find(u => u.username === username && u.password === password);

    if (foundUser) {
      const userData = { id: foundUser.id, username: foundUser.username };
      setUser(userData);
      localStorage.setItem('systemSession', JSON.stringify({ user: userData }));
      return { success: true };
    }
    
    return { success: false, message: 'Invalid credentials or user not found' };
  };

  const register = async (username, password) => {
    // Frontend-only simulation
    const users = JSON.parse(localStorage.getItem('systemUsers') || '[]');
    if (users.find(u => u.username === username)) {
      return { success: false, message: 'Username already exists' };
    }

    const newUser = { id: Date.now(), username, password };
    users.push(newUser);
    localStorage.setItem('systemUsers', JSON.stringify(users));

    const userData = { id: newUser.id, username: newUser.username };
    setUser(userData);
    localStorage.setItem('systemSession', JSON.stringify({ user: userData }));
    
    return { success: true };
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('systemSession');
  };

  const getToken = useCallback(() => {
    // No token needed for frontend only, but keeping signature for compatibility
    return 'client-only-session';
  }, []);

  const value = useMemo(() => ({ 
    user, login, register, logout, getToken, loading 
  }), [user, loading, getToken]);

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

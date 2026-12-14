import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { api } from "../services/api";

const AuthContext = createContext(null);
const TOKEN_KEY = "book2today_token";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    () => sessionStorage.getItem(TOKEN_KEY)
  );

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
  }

  useEffect(() => {
    if (!token) return;

    let active = true;

    api("/auth/me", { token })
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (!active) return;

        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  async function authenticate(path, credentials) {
    const data = await api(path, {
      method: "POST",
      body: credentials,
    });

    sessionStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);

    return data.user;
  }

  function login(credentials) {
    return authenticate("/auth/login", credentials);
  }

  function register(credentials) {
    return authenticate("/auth/register", credentials);
  }

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth requires AuthProvider.");
  }

  return context;
}

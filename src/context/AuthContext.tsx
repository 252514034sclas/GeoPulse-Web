import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  apiClient,
  getStoredToken,
  registerUnauthorizedHandler,
  setStoredToken,
} from "../api/client";
import type { AuthTokenResponse, UserProfile } from "../types/api";

export type AppLanguage = "en" | "ta";

interface AuthContextValue {
  token: string | null;
  user: UserProfile | null;
  loadingAuth: boolean;
  selectedFieldId: number | null;
  setSelectedFieldId: (id: number | null) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  isOnline: boolean;
  t: (en: string, ta: string) => string;
  loginWithToken: (payload: AuthTokenResponse) => void;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const FIELD_KEY = "geopulse_selected_field_id";
const LANG_KEY = "geopulse_web_lang";
const THEME_KEY = "geopulse_web_dark";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState<boolean>(Boolean(getStoredToken()));
  const [selectedFieldId, setSelectedFieldIdState] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(FIELD_KEY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  });
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === "ta" ? "ta" : "en";
    } catch {
      return "en";
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem(THEME_KEY, String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSelectedFieldIdState(null);
    try {
      localStorage.removeItem(FIELD_KEY);
      if (typeof sessionStorage !== "undefined") {
        Object.keys(sessionStorage)
          .filter((k) => k.startsWith("geopulse_field_draft_"))
          .forEach((k) => sessionStorage.removeItem(k));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const current = getStoredToken();
    if (!current) {
      setLoadingAuth(false);
      return;
    }
    try {
      const res = await apiClient.get<UserProfile>("/api/v1/auth/me");
      setUser(res.data);
      if (res.data.preferred_language === "ta") {
        setLanguageState("ta");
      }
    } catch {
      clearSession();
    } finally {
      setLoadingAuth(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const loginWithToken = useCallback((payload: AuthTokenResponse) => {
    setStoredToken(payload.access_token);
    setToken(payload.access_token);
    setUser(payload.user);
    setSelectedFieldIdState(null);
    try {
      localStorage.removeItem(FIELD_KEY);
      if (typeof sessionStorage !== "undefined") {
        Object.keys(sessionStorage)
          .filter((k) => k.startsWith("geopulse_field_draft_"))
          .forEach((k) => sessionStorage.removeItem(k));
      }
    } catch {
      // ignore
    }
    if (payload.user.preferred_language === "ta") {
      setLanguageState("ta");
    }
    setLoadingAuth(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.post("/api/v1/auth/logout");
    } catch {
      // Stateless JWT logout; clear locally even if network fails
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const setSelectedFieldId = useCallback((id: number | null) => {
    setSelectedFieldIdState(id);
    try {
      if (id !== null) localStorage.setItem(FIELD_KEY, String(id));
      else localStorage.removeItem(FIELD_KEY);
    } catch {
      // ignore
    }
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, []);

  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const t = useCallback(
    (en: string, ta: string) => (language === "ta" ? ta : en),
    [language]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loadingAuth,
        selectedFieldId,
        setSelectedFieldId,
        language,
        setLanguage,
        darkMode,
        toggleDarkMode,
        isOnline,
        t,
        loginWithToken,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AuthUser, ForgotPasswordDelivery, RegisterResult } from "./cognito";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (email: string, password: string, name?: string) => Promise<RegisterResult>;
  confirmSignUp: (email: string, code: string) => Promise<void>;
  resendConfirmationCode: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<ForgotPasswordDelivery>;
  confirmForgotPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  logout: () => void;
  token: string | undefined;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isEmailMarketer: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Cognito stays out of the first-load bundle. Session restore starts after mount. */
function loadCognito() {
  return import("./cognito");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const sessionEpoch = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const epoch = sessionEpoch.current;
    void loadCognito()
      .then(async (cognito) => {
        try {
          const next = await cognito.restoreSession();
          if (!cancelled && sessionEpoch.current === epoch) setUser(next ?? cognito.loadStoredAuth());
        } catch {
          if (!cancelled && sessionEpoch.current === epoch) {
            cognito.logout();
            setUser(null);
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    const onFocus = () => {
      const focusEpoch = sessionEpoch.current;
      void loadCognito().then(async (cognito) => {
        const next = await cognito.restoreSession();
        if (!cancelled && sessionEpoch.current === focusEpoch) setUser(next);
      });
    };
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(onFocus, 60_000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const cognito = await loadCognito();
    const authUser = await cognito.login(email, password);
    sessionEpoch.current += 1;
    setUser(authUser);
    return authUser;
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    const cognito = await loadCognito();
    return cognito.register(email, password, name);
  }, []);

  const confirmSignUp = useCallback(async (email: string, code: string) => {
    const cognito = await loadCognito();
    await cognito.confirmSignUp(email, code);
  }, []);

  const resendConfirmationCode = useCallback(async (email: string) => {
    const cognito = await loadCognito();
    await cognito.resendConfirmationCode(email);
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    const cognito = await loadCognito();
    return cognito.forgotPassword(email);
  }, []);

  const confirmForgotPassword = useCallback(async (email: string, code: string, newPassword: string) => {
    const cognito = await loadCognito();
    await cognito.confirmForgotPassword(email, code, newPassword);
  }, []);

  const logout = useCallback(() => {
    const epoch = ++sessionEpoch.current;
    setUser(null);
    void loadCognito().then((cognito) => {
      cognito.logout();
      if (sessionEpoch.current === epoch) setUser(null);
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        confirmSignUp,
        resendConfirmationCode,
        forgotPassword,
        confirmForgotPassword,
        logout,
        token: user?.token,
        isAdmin: user?.isAdmin ?? false,
        isSuperAdmin: user?.isSuperAdmin ?? false,
        isEmailMarketer: user?.isEmailMarketer ?? false,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Client-side API helper with auth + session */
export function useApiClient() {
  const { token } = useAuth();
  const sessionId =
    typeof window !== "undefined" ? localStorage.getItem("hr_ecom_session") ?? undefined : undefined;

  return useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      const { api } = await import("./api");
      return api<T>(path, { ...options, token, sessionId });
    },
    [token, sessionId]
  );
}

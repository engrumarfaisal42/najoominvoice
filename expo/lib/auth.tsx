import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { ApiError, signIn as signInCall, signOut as signOutCall } from "./api.gen";
import { readSession, writeSession } from "./session";

type AuthState = {
  /** null while the saved sign-in is being read. */
  signedIn: boolean | null;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Call when the backend answers that the sign-in is no longer valid. */
  expire: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void readSession().then((token) => setSignedIn(Boolean(token)));
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    const result = await signInCall({ username, password });
    await writeSession(result.sessionToken);
    setSignedIn(true);
  }, []);

  const expire = useCallback(() => {
    void writeSession(null);
    setSignedIn(false);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await signOutCall();
    } catch {
      // Signing out on this phone does not wait for the backend.
    }
    expire();
  }, [expire]);

  const value = useMemo(() => ({ signedIn, signIn, signOut, expire }), [signedIn, signIn, signOut, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth needs AuthProvider");
  return value;
}

export function isSignInExpired(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

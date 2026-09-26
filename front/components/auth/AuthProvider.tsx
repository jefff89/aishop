"use client";

import { createContext, useContext, useMemo } from "react";

/**
 * Client-visible slice of the session. The root layout resolves the real
 * session on the server (`authenticated()`) and hands this down, so client
 * components (cart badge, add-to-cart) can adapt without a second round trip.
 */
type AuthState = { isSignedIn: boolean };

const AuthContext = createContext<AuthState>({ isSignedIn: false });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

export default function AuthProvider({
  isSignedIn,
  children,
}: {
  isSignedIn: boolean;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ isSignedIn }), [isSignedIn]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

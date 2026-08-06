import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadAuth, saveAuth, clearAuth, type StoredUser } from './storage';
import { signInWithGoogle, getCurrentUser } from '../api/auth';

interface AuthContextValue {
  user: StoredUser | null;
  isLoading: boolean;
  error: string | null;
  loginWithGoogleCredential: (credential: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StoredUser | null>(() => loadAuth()?.user ?? null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = loadAuth();
    if (!stored) {
      setIsLoading(false);
      return;
    }
    // Validate the stored token is still good and refresh the user's info. A 401/403
    // here is handled by the api client itself (clears storage + reloads).
    getCurrentUser()
      .then((freshUser) => {
        setUser(freshUser);
        saveAuth({ user: freshUser, token: stored.token });
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  async function loginWithGoogleCredential(credential: string) {
    setError(null);
    try {
      const { token, user: signedInUser } = await signInWithGoogle(credential);
      saveAuth({ token, user: signedInUser });
      setUser(signedInUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  }

  function logout() {
    clearAuth();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, error, loginWithGoogleCredential, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

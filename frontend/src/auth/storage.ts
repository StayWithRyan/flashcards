// Plain localStorage persistence for the signed-in user — no state library needed for
// something this small. A single key holds both the user and the token together.

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

interface StoredAuth {
  user: StoredUser;
  token: string;
}

const STORAGE_KEY = 'flashcards-auth';

export function loadAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredAuth) : null;
  } catch {
    return null;
  }
}

export function saveAuth(auth: StoredAuth): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

export function clearAuth(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function getToken(): string | null {
  return loadAuth()?.token ?? null;
}

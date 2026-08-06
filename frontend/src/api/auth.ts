import { api, ApiError } from './client';
import type { StoredUser } from '../auth/storage';

interface GoogleSignInResponse {
  token: string;
  user: StoredUser;
}

/**
 * Deliberately not going through the generic `api` wrapper — a rejected sign-in (bad
 * credential, or an email that isn't allow-listed) needs its own message, not the
 * generic "session expired, reloading" handling that applies once you're already in.
 */
export async function signInWithGoogle(credential: string): Promise<GoogleSignInResponse> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });

  if (res.status === 403) {
    throw new ApiError(403, 'This Google account is not allowed to sign in here.');
  }
  if (!res.ok) {
    throw new ApiError(res.status, 'Sign-in failed — try again.');
  }

  return (await res.json()) as GoogleSignInResponse;
}

export function getCurrentUser(): Promise<StoredUser> {
  return api.get<StoredUser>('/auth/me');
}

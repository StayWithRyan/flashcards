import { GoogleLogin } from '@react-oauth/google';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';

const wrapStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  gap: 20,
  fontFamily: 'Segoe UI, system-ui, sans-serif',
  background: 'linear-gradient(135deg, #fdf2ff 0%, #fff7ed 100%)',
};

export function LoginGate({ children }: { children: ReactNode }) {
  const { user, isLoading, error, loginWithGoogleCredential } = useAuth();

  if (isLoading) {
    return <div style={wrapStyle}>Loading…</div>;
  }

  if (!user) {
    return (
      <div style={wrapStyle}>
        <h1 style={{ margin: 0, color: '#3b0764' }}>🔥 StreakCards</h1>
        <GoogleLogin
          onSuccess={(credential) => {
            if (credential.credential) loginWithGoogleCredential(credential.credential);
          }}
          onError={() => {}}
        />
        {error && <p style={{ color: '#f43f5e', fontWeight: 700 }}>{error}</p>}
      </div>
    );
  }

  return <>{children}</>;
}

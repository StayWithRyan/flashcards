import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './auth/AuthContext';
import { LoginGate } from './auth/LoginGate';
import Dashboard from './Dashboard';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <LoginGate>
          <Dashboard />
        </LoginGate>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

export default App;

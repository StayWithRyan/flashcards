import { GoogleOAuthProvider } from '@react-oauth/google';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthContext';
import { LoginGate } from './auth/LoginGate';
import Dashboard from './Dashboard';
import Practice from './components/Practice';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <BrowserRouter>
        <AuthProvider>
          <LoginGate>
            <Routes>
              {/* Both paths render the same element at the same position, so moving
                  between them keeps the dashboard's loaded pages and expanded branches. */}
              <Route path="/" element={<Dashboard />} />
              <Route path="/page/:pageId" element={<Dashboard />} />
              <Route path="/practice" element={<Practice />} />
              <Route path="/practice/page/:pageId" element={<Practice />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </LoginGate>
        </AuthProvider>
      </BrowserRouter>
    </GoogleOAuthProvider>
  );
}

export default App;

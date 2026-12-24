import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider, SignIn, useAuth, useClerk, useUser } from '@clerk/react';
import { BrandLogo } from '../components/BrandMarks';
import { AdminApp } from './AdminApp';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './admin.css';

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const allowedEmails = (import.meta.env.VITE_ADMIN_EMAILS ?? '')
  .split(',')
  .map((email: string) => email.trim().toLowerCase())
  .filter(Boolean);

function AuthenticationRequired() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user, isLoaded: userLoaded } = useUser();
  const { signOut } = useClerk();

  if (!isLoaded || (isSignedIn && !userLoaded)) {
    return <div className="auth-message">Checking your sign-in…</div>;
  }

  if (!isSignedIn) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <BrandLogo tone="on-dark" className="admin-brand-logo" />
          <p className="kicker">Mpho Editions · Studio</p>
          <h1>Administrator sign in</h1>
          <p>Enter your approved email address. We’ll send you a one-time sign-in code.</p>
          <SignIn routing="hash" fallbackRedirectUrl="/admin" signUpUrl={undefined} />
        </div>
      </main>
    );
  }

  const email = user?.primaryEmailAddress?.emailAddress.toLowerCase();
  if (!email || !allowedEmails.includes(email)) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <BrandLogo tone="on-dark" className="admin-brand-logo" />
          <p className="kicker">Access restricted</p>
          <h1>This account is not authorized.</h1>
          <p>Sign in with the email address that was approved for the admin panel.</p>
          <button type="button" className="btn primary" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return <AdminApp getToken={getToken} onSignOut={signOut} />;
}

function App() {
  if (import.meta.env.DEV) return <AdminApp />;

  if (!publishableKey || allowedEmails.length === 0) {
    return (
      <div className="auth-message">
        Admin sign-in is not configured. Set VITE_CLERK_PUBLISHABLE_KEY and VITE_ADMIN_EMAILS in
        the Vercel project settings.
      </div>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <AuthenticationRequired />
    </ClerkProvider>
  );
}

ReactDOM.createRoot(document.getElementById('admin-root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

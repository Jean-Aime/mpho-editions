import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './index.css';

const LegalRoute = lazy(() => import('./legal/LegalRoute'));
const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
const isLegalPage = pathname === '/legal';
const isHomePage = pathname === '/';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isHomePage ? (
      <App />
    ) : (
      <Suspense fallback={null}>
        <LegalRoute notFound={!isLegalPage} />
      </Suspense>
    )}
  </React.StrictMode>,
);

/**
 * Hosted builds: once Vercel publishes a new build after an admin save, open
 * public pages reload themselves (checked on focus and once a minute).
 * Local development updates open pages live through the dev server instead.
 */
if (import.meta.env.PROD) {
  let lastCheck = 0;
  let checking = false;

  const checkForUpdate = async () => {
    if (document.visibilityState === 'hidden' || checking) return;
    const now = Date.now();
    if (now - lastCheck < 4000) return;
    lastCheck = now;
    checking = true;
    try {
      const response = await fetch('/version.json', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as { version?: unknown } | null;
      if (typeof data?.version === 'string' && data.version !== __SITE_VERSION__) {
        window.location.reload();
      }
    } catch {
      // Offline or static preview: keep the current page.
    } finally {
      checking = false;
    }
  };

  window.addEventListener('focus', () => void checkForUpdate());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate();
  });
  const timer = window.setInterval(() => void checkForUpdate(), 60000);
  window.addEventListener('pagehide', () => window.clearInterval(timer));
}

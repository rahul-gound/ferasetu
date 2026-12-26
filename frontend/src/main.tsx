import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'

import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import './index.css'
import App from './App.tsx'
import './lib/posthog.ts'

// Recover cleanly from stale code-split chunk errors after a deployment
if (typeof window !== 'undefined') {
  const CHUNK_RELOAD_KEY = 'fera_vite_preload_reload_at';
  const RELOAD_COOLDOWN_MS = 15_000;
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
      const now = Date.now();
      if (!lastReload || now - lastReload > RELOAD_COOLDOWN_MS) {
        event.preventDefault();
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
        window.location.reload();
      }
    } catch {
      // sessionStorage unavailable — let the error boundary handle it
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </StrictMode>,
)


if (typeof window !== 'undefined') {
  const initTelemetry = () => {
    import('./services/errorTelemetry').then((m) => m.initGlobalErrorTelemetry?.());
  };
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(initTelemetry, { timeout: 3000 });
  } else {
    setTimeout(initTelemetry, 1500);
  }
}

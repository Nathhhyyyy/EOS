import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker
    .register('/sw.js')
    .then((reg) => reg.update().catch(() => {}))
    .catch(() => {});

  // If a newer Service Worker replaces an older one, reload once so the fresh manifest loads
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    try {
      if (sessionStorage.getItem('eos_sw_reloaded') === '1') return;
      sessionStorage.setItem('eos_sw_reloaded', '1');
    } catch {
      // ignore
    }
    window.location.reload();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

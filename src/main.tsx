import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            // A new worker finished installing while an old one still
            // controls this page: surface the update prompt instead of
            // activating silently mid-session.
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(
                new CustomEvent('nihongo:update-available', { detail: { registration } }),
              );
            }
          });
        });
      })
      .catch(() => {
        // PWA bersifat opsional: kegagalan registrasi tidak memengaruhi aplikasi.
      });
  });
}

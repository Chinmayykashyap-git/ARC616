import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Register offline-first PWA service worker with immediate updates
registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('[ARC 616] App shell cached for offline gym launch.');
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import React from 'react';
import { createRoot } from 'react-dom/client';
import { initTheme } from './utils/theme.js';
import { migrateLegacyKeys } from './utils/storageKeys.js';
import { initRipple } from './utils/ripple.js';
import { App } from './App.jsx';

migrateLegacyKeys();
initTheme();
initRipple();

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(<App />);

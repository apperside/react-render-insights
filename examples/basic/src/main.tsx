import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { init } from '@react-render-insights/core';
import '@react-render-insights/core/dist/styles.css';

init({
  enabled: true,
  showToolbar: true,
  highlightRenders: true,
  logToConsole: true,
  logLevel: 'debug',
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

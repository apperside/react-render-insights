import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { init } from '@react-render-insights/core';
import '@react-render-insights/core/dist/index.css';

init({
  enabled: true,
  showToolbar: true,
  highlightRenders: true,
  logToConsole: true,
  logLevel: 'debug',
});
// Note: The init() function from @react-render-insights/core 
// is not included in this minimal version
// To add full debugging features, add the complete core library files

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

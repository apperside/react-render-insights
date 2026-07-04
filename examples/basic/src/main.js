import { jsx as _jsx } from "react/jsx-runtime";
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { init } from 'react-render-insights';
init({
    enabled: true,
    showToolbar: true,
    highlightRenders: true,
    logToConsole: true,
    logLevel: 'debug',
});
ReactDOM.createRoot(document.getElementById('root')).render(_jsx(React.StrictMode, { children: _jsx(App, {}) }));

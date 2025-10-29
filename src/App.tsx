import { createRouter, RouterProvider, createHashHistory } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import { Suspense, useEffect } from 'react';
import { reportWebVitals, preloadCriticalAssets } from './lib/performance';
import { ErrorBoundary } from './components/ErrorBoundary';

// Create hash history for Figma iframe compatibility
const hashHistory = createHashHistory();

// Loading component for better UX
function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-slate-400 text-sm animate-pulse">Loading React Render Insights...</div>
      </div>
    </div>
  );
}

// Create router instance with hash routing and maximum performance optimizations
const router = createRouter({
  routeTree,
  history: hashHistory,
  defaultPreload: 'intent', // Preload on hover/focus for instant navigation
  defaultPreloadStaleTime: 0, // Always preload fresh data
  defaultPreloadDelay: 50, // Minimal delay before preloading (50ms)
  defaultPendingMs: 1000, // Only show pending UI after 1s (for slow connections)
  defaultPendingMinMs: 500, // Minimum time to show pending UI
  defaultPendingComponent: LoadingScreen,
  defaultErrorComponent: ({ error }) => (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="text-center">
        <h1 className="text-2xl text-white mb-4">Navigation Error</h1>
        <p className="text-slate-400">{error.message}</p>
      </div>
    </div>
  ),
  // Enable scroll restoration for better UX
  defaultScrollRestoration: 'smooth',
});

// Register router for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  useEffect(() => {
    // Ensure hash routing is properly initialized
    // If no hash is present, redirect to #/
    if (!window.location.hash) {
      window.location.hash = '#/';
    }

    // Initialize performance monitoring
    reportWebVitals();

    // Preload critical assets
    preloadCriticalAssets();
  }, []);

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingScreen />}>
        <RouterProvider router={router} />
      </Suspense>
    </ErrorBoundary>
  );
}

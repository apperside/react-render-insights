import { createRouter, RouterProvider } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import { Suspense, useEffect } from 'react';
import { reportWebVitals, preloadCriticalAssets } from './lib/performance';
import { ErrorBoundary } from './components/ErrorBoundary';

/**
 * Loading component shown during route transitions
 * Displayed after defaultPendingMs threshold
 */
function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-slate-400 text-sm animate-pulse">Loading...</div>
      </div>
    </div>
  );
}

/**
 * Error component for route-level errors
 */
function RouteErrorComponent({ error }: { error: Error }) {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="text-center max-w-md">
        <h1 className="text-2xl text-white mb-4">Something went wrong</h1>
        <p className="text-slate-400 mb-6">{error.message}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-lg text-white transition-colors"
        >
          Reload Page
        </button>
      </div>
    </div>
  );
}

/**
 * Router instance with TanStack Router best practices:
 *
 * - Uses browser history (default) for clean URLs and SEO
 * - Intent-based preloading for fast navigation
 * - Optimized pending states to avoid UI flash
 * - Proper cache management with stale time
 * - Smooth scroll restoration
 */
const router = createRouter({
  routeTree,
  // Use browser history (default) - clean URLs, better SEO
  // No need to specify history - browser history is the default

  // Preloading strategy
  defaultPreload: 'intent', // Preload on hover/focus
  defaultPreloadDelay: 50, // 50ms delay before intent preload starts
  defaultPreloadStaleTime: 30000, // Cache preloaded data for 30 seconds

  // Pending state configuration
  defaultPendingMs: 500, // Show pending UI after 500ms (avoids flash for fast loads)
  defaultPendingMinMs: 200, // Minimum time to show pending UI (prevents jarring flash)
  defaultPendingComponent: LoadingScreen,

  // Error handling
  defaultErrorComponent: RouteErrorComponent,

  // Scroll behavior
  defaultScrollRestoration: 'smooth',
});

// Register router for TypeScript type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  useEffect(() => {
    // Initialize performance monitoring in development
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

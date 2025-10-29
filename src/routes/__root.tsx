import { createRootRoute, Outlet, NotFoundRoute } from '@tanstack/react-router';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { DocumentHead } from '../components/layout/DocumentHead';
import { useEffect } from 'react';

export const Route = createRootRoute({
  component: RootComponent,
  // Optimize loader performance
  staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  notFoundComponent: () => {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-4xl text-white mb-4">404 - Page Not Found</h1>
          <p className="text-slate-400 mb-8">The page you're looking for doesn't exist.</p>
          <a
            href="/#/"
            className="inline-block px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-lg hover:from-indigo-600 hover:to-purple-700 transition-colors"
          >
            Go Home
          </a>
        </div>
      </div>
    );
  },
});

function RootComponent() {
  // Preload critical resources on mount
  useEffect(() => {
    // Prefetch below-the-fold sections after initial load
    const timer = setTimeout(() => {
      // Browser will cache these for instant display
      import('../components/sections/Demo');
      import('../components/sections/UseCases');
      import('../components/sections/HowItWorks');
      import('../components/sections/Installation');
      import('../components/sections/SocialProof');
      import('../components/sections/Comparison');
      import('../components/sections/Pricing');
      import('../components/sections/FinalCTA');
    }, 2000); // Start prefetching after 2s
    
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <DocumentHead />
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <Header />
        <main>
          <Outlet />
        </main>
        <Footer />
      </div>
    </>
  );
}

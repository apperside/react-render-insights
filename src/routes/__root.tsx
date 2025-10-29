import { createRootRoute, Outlet } from '@tanstack/react-router';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { DocumentHead } from '../components/layout/DocumentHead';
import { useEffect } from 'react';

export const Route = createRootRoute({
  component: RootComponent,
  // Optimize loader performance
  staleTime: 1000 * 60 * 5, // Cache for 5 minutes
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
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg">
          Skip to main content
        </a>
        <Header />
        <main id="main-content" role="main">
          <Outlet />
        </main>
        <Footer />
      </div>
    </>
  );
}

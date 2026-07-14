import { createRootRoute, Outlet, Link } from '@tanstack/react-router';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { DocumentHead } from '../components/layout/DocumentHead';
import { GRADIENT_BRAND } from '../lib/styles';

export const Route = createRootRoute({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function NotFoundComponent() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
      <div className="text-center px-4">
        <h1 className="text-6xl font-bold mb-4 bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          404
        </h1>
        <p className="text-xl text-slate-400 mb-8">Page not found</p>
        <Link
          to="/"
          className={`inline-block px-6 py-3 ${GRADIENT_BRAND} rounded-lg hover:from-indigo-600 hover:to-purple-700 transition-all`}
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}

function RootComponent() {
  return (
    <>
      <DocumentHead />
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg"
        >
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

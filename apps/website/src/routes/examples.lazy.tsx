import { createLazyFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { DemosOverview } from '../components/sections/DemosOverview';

export const Route = createLazyFileRoute('/examples')({
  component: ExamplesPage,
});

function ExamplesPage() {
  return (
    <div className="min-h-screen bg-slate-950 pt-24 pb-16">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Back link */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <DemosOverview title="Interactive Demos" />
      </div>
    </div>
  );
}

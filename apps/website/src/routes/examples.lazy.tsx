import { createLazyFileRoute, Link } from '@tanstack/react-router';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { SectionHeader } from '../components/ui/section-header';
import { DemosList } from '../components/sections/DemosList';
import { fadeUp } from '@/lib/motion-presets';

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

        <SectionHeader
          title="Interactive Demos"
          description="Experience common React performance issues firsthand. Each demo intentionally includes rendering problems that React Render Insights would help you identify."
        />

        <DemosList />

        <motion.div
          className="text-center mt-12"
          {...fadeUp(0.3)}
        >
          <p className="text-sm text-slate-500">
            All demos include console logs showing re-render patterns. Open DevTools to see what's happening!
          </p>
        </motion.div>
      </div>
    </div>
  );
}

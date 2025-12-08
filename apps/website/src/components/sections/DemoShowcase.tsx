import { motion } from 'motion/react';
import { SectionHeader } from '../ui/section-header';
import { fadeUp } from '@/lib/motion-presets';
import { DemosList } from './DemosList';

export function DemoShowcase() {
  return (
    <section id="interactive-demos" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-7xl">
        <SectionHeader
          title="Try Interactive Demos"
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
    </section>
  );
}

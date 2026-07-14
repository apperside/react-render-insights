import { motion } from 'motion/react';
import { SectionHeader } from '../ui/section-header';
import { fadeUp } from '@/lib/motion-presets';
import { DemosList } from './DemosList';

const DESCRIPTION =
  'Experience common React performance issues firsthand. Each demo intentionally includes rendering problems that React Render Insights would help you identify.';

/**
 * Demos header + grid + console-log note, shared between the homepage
 * DemoShowcase section and the /examples page (previously duplicated).
 */
export function DemosOverview({ title }: { title: string }) {
  return (
    <>
      <SectionHeader title={title} description={DESCRIPTION} />

      <DemosList />

      <motion.div className="text-center mt-12" {...fadeUp(0.3)}>
        <p className="text-sm text-slate-500">
          All demos include console logs showing re-render patterns. Open DevTools to see what's
          happening!
        </p>
      </motion.div>
    </>
  );
}

import { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Link } from '@tanstack/react-router';
import { fadeUpMount } from '@/lib/motion-presets';

interface DemoPageLayoutProps {
  /** Pre-baked class (Tailwind is precompiled): counter/todo use max-w-4xl, complex uses max-w-7xl */
  maxWidthClass: 'max-w-4xl' | 'max-w-7xl';
  children: ReactNode;
}

/**
 * Page chrome shared by the three demo pages: container, back-link, and
 * mount animation. Lives in the ROUTE component (above the demo component),
 * so it renders once and never appears in the render cycles the library
 * highlights while visitors interact with a demo.
 */
export function DemoPageLayout({ maxWidthClass, children }: DemoPageLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-950 py-16 px-4">
      <div className={`container mx-auto ${maxWidthClass}`}>
        <Link
          to="/"
          className="inline-block mb-8 text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          ← Back to Home
        </Link>

        <motion.div {...fadeUpMount()}>{children}</motion.div>
      </div>
    </div>
  );
}

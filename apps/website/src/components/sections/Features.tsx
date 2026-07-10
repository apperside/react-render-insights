import { motion } from 'motion/react';
import { FeatureCard } from './FeatureCard';
import { HookNamesSnippet } from './HookNamesSnippet';
import { SectionHeader } from '../ui/section-header';
import { fadeUpLarge } from '@/lib/motion-presets';
import { FEATURES } from '../../content/features';

export function Features() {
  return (
    <section id="features" className="py-24 px-4 relative">
      <div className="container mx-auto max-w-7xl">
        <SectionHeader
          title="How It Works"
          description="Everything you need to understand and optimize your React application's rendering behavior."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURES.map((feature, index) => (
            <FeatureCard key={feature.title} {...feature} index={index} />
          ))}
        </div>

        {/* Feature highlight banner */}
        <motion.div
          className="mt-16 p-8 bg-gradient-to-r from-indigo-950/50 via-purple-950/50 to-pink-950/50 border border-indigo-900/50 rounded-2xl"
          {...fadeUpLarge(0.4)}
        >
          <div className="text-center">
            <h3 className="text-2xl mb-4">
              <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                The Only Tool
              </span>{' '}
              with Real Variable Names
            </h3>
            <p className="text-slate-400 max-w-3xl mx-auto mb-6">
              While React DevTools shows "Hook 0, Hook 1, Hook 2", React Render Insights shows the
              actual variable names from your code. This single feature alone will save you hours
              every week.
            </p>
            <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
              <div className="p-4 bg-slate-950/50 border border-red-900/30 rounded-lg">
                <div className="text-sm text-red-400 mb-2">❌ React DevTools</div>
                <HookNamesSnippet className="font-mono text-sm text-slate-400" />
              </div>
              <div className="p-4 bg-slate-950/50 border border-green-900/30 rounded-lg">
                <div className="text-sm text-green-400 mb-2">✅ React Render Insights</div>
                <div className="font-mono text-sm">
                  <span className="text-cyan-400">State:</span>{' '}
                  <span className="text-green-400">cartItems</span>{' '}
                  <span className="text-slate-500">(3 → 4)</span>
                  <br />
                  <span className="text-cyan-400">State:</span>{' '}
                  <span className="text-green-400">isLoading</span>{' '}
                  <span className="text-slate-500">(false)</span>
                  <br />
                  <span className="text-cyan-400">State:</span>{' '}
                  <span className="text-green-400">user</span>{' '}
                  <span className="text-slate-500">&#123;...&#125;</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

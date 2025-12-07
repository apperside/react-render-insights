import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { SectionHeader } from '../ui/section-header';
import { fadeUpLarge, fadeUp, fadeInLeft } from '@/lib/motion-presets';
import { Check, X, Minus } from 'lucide-react';

const features = [
  { name: 'Real Hook Names', ours: true, devtools: false, why: false, important: true },
  { name: 'IDE Navigation (Click to Source)', ours: true, devtools: false, why: false, important: true },
  { name: 'Visual Render Highlights', ours: true, devtools: false, why: false, important: true },
  { name: 'Color-Coded Intelligence', ours: true, devtools: false, why: false, important: true },
  { name: 'Before/After Value Diff', ours: true, devtools: false, why: true, important: false },
  { name: 'Props Tracking', ours: true, devtools: true, why: true, important: false },
  { name: 'State Tracking', ours: true, devtools: true, why: true, important: false },
  { name: 'Context Tracking', ours: true, devtools: false, why: true, important: false },
  { name: 'Hook Dependencies', ours: true, devtools: false, why: true, important: false },
  { name: 'Parent Re-render Detection', ours: true, devtools: false, why: true, important: false },
  { name: 'Render Timeline', ours: true, devtools: false, why: false, important: false },
  { name: 'Production Auto-Disable', ours: true, devtools: false, why: false, important: false },
  { name: 'Minimal Configuration', ours: true, devtools: true, why: false, important: false },
  { name: 'Dev-Only (No Prod Impact)', ours: true, devtools: true, why: false, important: false }
];

export function Comparison() {
  return (
    <section className="py-24 px-4">
      <div className="container mx-auto max-w-6xl">
        <SectionHeader
          title="Why React Render Insights?"
          description="See how we compare to other React debugging tools you might be using."
        />

        <motion.div {...fadeUpLarge()}>
          <Card variant="glass" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left p-6 font-semibold text-white min-w-[200px]">Feature</th>
                    <th className="text-center p-6 font-semibold text-white min-w-[160px]">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                          <span className="text-xl">🎯</span>
                        </div>
                        <span className="text-sm bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                          React Render Insights
                        </span>
                      </div>
                    </th>
                    <th className="text-center p-6 text-slate-400 min-w-[140px]">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center">
                          <span className="text-lg">⚛️</span>
                        </div>
                        <span className="text-sm">React DevTools</span>
                      </div>
                    </th>
                    <th className="text-center p-6 text-slate-400 min-w-[140px]">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center">
                          <span className="text-lg">🤔</span>
                        </div>
                        <span className="text-sm">Why Did You Render</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {features.map((feature, index) => (
                    <motion.tr
                      key={feature.name}
                      className={`border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors ${feature.important ? 'bg-indigo-950/10' : ''}`}
                      {...fadeInLeft(index * 0.03)}
                    >
                      <td className={`p-6 ${feature.important ? 'text-white font-semibold' : 'text-slate-300'}`}>
                        {feature.name}
                        {feature.important && (
                          <span className="ml-2 text-xs px-2 py-1 bg-indigo-500/20 text-indigo-300 rounded-full border border-indigo-500/30">
                            Key Feature
                          </span>
                        )}
                      </td>
                      <td className="p-6 text-center">
                        {feature.ours ? (
                          <motion.div
                            initial={{ scale: 0 }}
                            whileInView={{ scale: 1 }}
                            viewport={{ once: true }}
                            transition={{ type: 'spring', stiffness: 500, delay: index * 0.03 + 0.2 }}
                          >
                            <Check className="w-6 h-6 text-green-400 mx-auto" />
                          </motion.div>
                        ) : (
                          <Minus className="w-6 h-6 text-slate-600 mx-auto" />
                        )}
                      </td>
                      <td className="p-6 text-center">
                        {feature.devtools ? (
                          <Check className="w-5 h-5 text-slate-500 mx-auto" />
                        ) : (
                          <X className="w-5 h-5 text-slate-700 mx-auto" />
                        )}
                      </td>
                      <td className="p-6 text-center">
                        {feature.why ? (
                          <Check className="w-5 h-5 text-slate-500 mx-auto" />
                        ) : (
                          <X className="w-5 h-5 text-slate-700 mx-auto" />
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-12 text-center">
            <motion.div {...fadeUp(0.3)}>
              <p className="text-slate-400 mb-6 text-lg">
                The only tool with <span className="text-white font-semibold">real hook names</span> and <span className="text-white font-semibold">visual color-coding</span>
              </p>
              {/* TODO: Restore stats badges when we have verified data */}
            </motion.div>
          </div>

          {/* Unique selling points */}
          <motion.div
            className="mt-12 grid md:grid-cols-3 gap-6"
            {...fadeUp(0.4)}
          >
            {[
              {
                title: 'Real Variable Names',
                description: 'The ONLY tool that shows actual hook names like "cartItems" instead of "Hook 0"',
                color: 'from-indigo-500 to-purple-500'
              },
              {
                title: 'Visual Intelligence',
                description: 'Color-coded highlights guide optimization decisions instantly',
                color: 'from-cyan-500 to-teal-500'
              },
              {
                title: 'Click to Source',
                description: 'IDE integration opens your code at the exact line. Zero friction debugging.',
                color: 'from-pink-500 to-rose-500'
              }
            ].map((usp) => (
              <Card key={usp.title} variant="glassHover" className="p-6">
                <div className={`w-2 h-2 rounded-full bg-gradient-to-r ${usp.color} mb-4`} />
                <h4 className="font-semibold mb-2 text-white">{usp.title}</h4>
                <p className="text-sm text-slate-400">{usp.description}</p>
              </Card>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

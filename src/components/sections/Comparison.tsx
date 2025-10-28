import { motion } from 'motion/react';
import { Card } from '../ui/card';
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
  { name: 'Zero Configuration', ours: true, devtools: true, why: false, important: false },
  { name: 'Performance Impact', ours: false, devtools: true, why: true, important: false }
];

export function Comparison() {
  return (
    <section className="py-24 px-4">
      <div className="container mx-auto max-w-6xl">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl mb-4">
            Why React Render Insights?
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            See how we compare to other React debugging tools you might be using.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <Card className="bg-slate-900/50 border-slate-800 overflow-hidden">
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
                      initial={{ opacity: 0, x: -20 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.3, delay: index * 0.03 }}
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
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <p className="text-slate-400 mb-6 text-lg">
                The only tool with <span className="text-white font-semibold">real hook names</span> and <span className="text-white font-semibold">visual color-coding</span>
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <div className="px-6 py-4 bg-slate-800/50 rounded-xl border border-slate-700 hover:border-indigo-500/50 transition-all">
                  <div className="text-3xl mb-1 bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">50K+</div>
                  <div className="text-sm text-slate-400">Downloads</div>
                </div>
                <div className="px-6 py-4 bg-slate-800/50 rounded-xl border border-slate-700 hover:border-yellow-500/50 transition-all">
                  <div className="text-3xl mb-1 bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">4.9★</div>
                  <div className="text-sm text-slate-400">Rating</div>
                </div>
                <div className="px-6 py-4 bg-slate-800/50 rounded-xl border border-slate-700 hover:border-green-500/50 transition-all">
                  <div className="text-3xl mb-1 bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">2.5K+</div>
                  <div className="text-sm text-slate-400">GitHub Stars</div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Unique selling points */}
          <motion.div
            className="mt-12 grid md:grid-cols-3 gap-6"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.4 }}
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
            ].map((usp, index) => (
              <Card key={usp.title} className="p-6 bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all">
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

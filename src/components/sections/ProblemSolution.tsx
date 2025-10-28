import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { AlertCircle, CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';

export function ProblemSolution() {
  return (
    <section className="py-24 px-4 bg-slate-900/30 relative overflow-hidden">
      {/* Subtle background accent */}
      <div className="absolute inset-0 bg-gradient-to-b from-red-500/5 via-transparent to-green-500/5 pointer-events-none" />
      
      <div className="container mx-auto max-w-7xl relative">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl mb-4">
            The Rendering Mystery
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Every React developer faces the same frustrating question: <span className="text-white italic">"Why did this re-render?"</span>
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8 mb-16">
          {/* Problem Side */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <Card className="p-8 bg-gradient-to-br from-red-950/30 to-slate-900/50 border-red-900/50 h-full">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-lg bg-red-500/20 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-400" />
                </div>
                <h3 className="text-2xl text-red-300">The Problem</h3>
              </div>
              
              <div className="space-y-6">
                <div className="relative pl-6 border-l-2 border-red-500/30">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-red-500/50" />
                  <div className="mb-2 text-slate-300">React DevTools shows meaningless labels</div>
                  <div className="bg-slate-950 border border-red-900/30 rounded p-3 font-mono text-sm text-slate-400">
                    Hook 0: &#123;...&#125;<br />
                    Hook 1: &#123;...&#125;<br />
                    Hook 2: &#123;...&#125;
                  </div>
                  <p className="text-sm text-red-300/70 mt-2 italic">"Which hook is which?!"</p>
                </div>

                <div className="relative pl-6 border-l-2 border-red-500/30">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-red-500/50" />
                  <div className="mb-2 text-slate-300">Hours wasted with console.log</div>
                  <div className="bg-slate-950 border border-red-900/30 rounded p-3 font-mono text-sm text-slate-400">
                    console.log('render');<br />
                    console.log('props:', props);<br />
                    console.log('state:', state);
                  </div>
                  <p className="text-sm text-red-300/70 mt-2 italic">"Still can't find the issue..."</p>
                </div>

                <div className="relative pl-6 border-l-2 border-red-500/30">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-red-500/50" />
                  <div className="mb-2 text-slate-300">Performance problems invisible</div>
                  <p className="text-sm text-red-300/70 italic">30-70% slowdown from unnecessary re-renders</p>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-red-900/30">
                <div className="flex items-center gap-3 text-red-300">
                  <TrendingDown className="w-5 h-5" />
                  <span className="text-sm">Result: <span className="font-semibold">5-10 hours/week wasted</span></span>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Solution Side */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <Card className="p-8 bg-gradient-to-br from-green-950/30 to-slate-900/50 border-green-900/50 h-full">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-400" />
                </div>
                <h3 className="text-2xl text-green-300">The Solution</h3>
              </div>
              
              <div className="space-y-6">
                <div className="relative pl-6 border-l-2 border-green-500/30">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-green-500/50" />
                  <div className="mb-2 text-slate-300">Real variable names, instantly</div>
                  <div className="bg-slate-950 border border-green-900/30 rounded p-3 font-mono text-sm">
                    <span className="text-cyan-400">State:</span> <span className="text-green-400">cartItems</span> <span className="text-slate-500">(3 items → 4 items)</span><br />
                    <span className="text-cyan-400">State:</span> <span className="text-green-400">isLoading</span> <span className="text-slate-500">(false → true)</span><br />
                    <span className="text-cyan-400">Prop:</span> <span className="text-green-400">user.name</span> <span className="text-slate-500">changed</span>
                  </div>
                  <p className="text-sm text-green-300/70 mt-2 italic">"Crystal clear!"</p>
                </div>

                <div className="relative pl-6 border-l-2 border-green-500/30">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-green-500/50" />
                  <div className="mb-2 text-slate-300">Visual color-coded highlights</div>
                  <div className="bg-slate-950 border border-green-900/30 rounded p-3 flex flex-wrap gap-2">
                    <span className="px-3 py-1 rounded bg-red-500/20 text-red-300 text-sm border border-red-500/30">🔴 State</span>
                    <span className="px-3 py-1 rounded bg-cyan-500/20 text-cyan-300 text-sm border border-cyan-500/30">🔵 Props</span>
                    <span className="px-3 py-1 rounded bg-green-500/20 text-green-300 text-sm border border-green-500/30">🟢 Parent</span>
                  </div>
                  <p className="text-sm text-green-300/70 mt-2 italic">"See it happen in real-time!"</p>
                </div>

                <div className="relative pl-6 border-l-2 border-green-500/30">
                  <div className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-green-500/50" />
                  <div className="mb-2 text-slate-300">Click to jump to source code</div>
                  <p className="text-sm text-green-300/70 italic">IDE opens at the exact line. Zero friction.</p>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-green-900/30">
                <div className="flex items-center gap-3 text-green-300">
                  <TrendingUp className="w-5 h-5" />
                  <span className="text-sm">Result: <span className="font-semibold">Find bugs in seconds</span></span>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>

        {/* Stats */}
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.3 }}
        >
          {[
            { stat: '5-10 hrs/week', label: 'Time wasted debugging', color: 'text-red-400' },
            { stat: '30-70%', label: 'App slowdown from re-renders', color: 'text-orange-400' },
            { stat: '2 minutes', label: 'Setup time with React Render Insights', color: 'text-green-400' }
          ].map((item, index) => (
            <motion.div
              key={item.label}
              className="text-center p-6 bg-slate-900/50 border border-slate-800 rounded-lg"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
            >
              <div className={`text-3xl mb-2 ${item.color}`}>
                {item.stat}
              </div>
              <div className="text-sm text-slate-400">{item.label}</div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

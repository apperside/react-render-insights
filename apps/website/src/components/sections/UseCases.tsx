import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { SectionHeader } from '../ui/section-header';
import { staggerChild, fadeUp } from '@/lib/motion-presets';
import { Turtle, RefreshCw, HelpCircle, Zap, Clock } from 'lucide-react';

const useCases = [
  {
    icon: Turtle,
    color: 'from-orange-500 to-red-500',
    title: 'My App Is Slow',
    problem: 'List of 100 items re-renders on every keystroke',
    solution: 'See green highlights → wrap list in React.memo',
    before: 'Hours debugging',
    after: 'Minutes to fix',
    gradient: 'from-orange-950/30 to-slate-900/50',
    border: 'border-orange-900/50'
  },
  {
    icon: RefreshCw,
    color: 'from-purple-500 to-pink-500',
    title: 'Infinite Re-render Loop',
    problem: 'useEffect keeps triggering, browser freezes',
    solution: 'See dependency changes in real-time, identify the culprit hook',
    before: 'Hours searching',
    after: 'Minutes to solve',
    gradient: 'from-purple-950/30 to-slate-900/50',
    border: 'border-purple-900/50'
  },
  {
    icon: HelpCircle,
    color: 'from-cyan-500 to-blue-500',
    title: 'Why Did This Render?',
    problem: 'Component renders but nothing seems to have changed',
    solution: 'Discover parent re-render causing unnecessary child updates',
    before: 'Confused',
    after: 'Understood instantly',
    gradient: 'from-cyan-950/30 to-slate-900/50',
    border: 'border-cyan-900/50'
  },
  {
    icon: Zap,
    color: 'from-yellow-500 to-orange-500',
    title: 'Performance Optimization',
    problem: 'Need to optimize for production but don\'t know where to start',
    solution: 'Visual timeline shows expensive renders, prioritize optimizations',
    before: 'Guessing blindly',
    after: 'Data-driven fixes',
    gradient: 'from-yellow-950/30 to-slate-900/50',
    border: 'border-yellow-900/50'
  }
];

export function UseCases() {
  return (
    <section className="py-24 px-4">
      <div className="container mx-auto max-w-7xl">
        <SectionHeader
          title="Built for Real Debugging Scenarios"
          description="From mysterious slowdowns to infinite loops, React Render Insights has you covered."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {useCases.map((useCase, index) => {
            const Icon = useCase.icon;
            return (
              <motion.div
                key={useCase.title}
                {...staggerChild(index)}
              >
                <Card className={`p-8 bg-gradient-to-br ${useCase.gradient} border ${useCase.border} h-full hover:scale-[1.02] transition-transform group`}>
                  <div className="flex items-start gap-4 mb-6">
                    <motion.div 
                      className={`w-14 h-14 rounded-xl bg-gradient-to-br ${useCase.color} flex items-center justify-center flex-shrink-0`}
                      whileHover={{ rotate: 5, scale: 1.1 }}
                    >
                      <Icon className="w-7 h-7 text-white" />
                    </motion.div>
                    <div>
                      <h3 className="text-2xl mb-2 text-white transition-colors">
                        {useCase.title}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <div className="text-sm text-slate-400 mb-2">❌ Problem:</div>
                      <p className="text-slate-200 italic">"{useCase.problem}"</p>
                    </div>

                    <div>
                      <div className="text-sm text-emerald-400 mb-2">✅ Solution:</div>
                      <p className="text-slate-200">{useCase.solution}</p>
                    </div>

                    <div className="pt-4 border-t border-slate-800/50 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-slate-500" />
                        <span className="text-sm text-slate-400 line-through">{useCase.before}</span>
                      </div>
                      <div className="text-sm text-emerald-400">→ {useCase.after}</div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <motion.div
          className="text-center mt-12"
          {...fadeUp(0.5)}
        >
          <p className="text-slate-400 mb-4">
            Stop wasting time on render debugging
          </p>
          <div className="inline-block px-6 py-3 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-full">
            <span className="text-2xl bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              Debug renders faster than ever
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

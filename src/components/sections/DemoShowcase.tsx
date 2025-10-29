import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { ArrowRight, Activity, CheckSquare, Layers } from 'lucide-react';
import { Link } from '@tanstack/react-router';

const demos = [
  {
    title: 'Counter Demo',
    description: 'Simple counter with unnecessary re-renders, inline functions, and expensive calculations.',
    icon: Activity,
    color: 'from-indigo-500 to-blue-500',
    path: '/examples/counter',
    issues: ['Static components re-rendering', 'Inline function creation', 'No memoization'],
  },
  {
    title: 'Todo List Demo',
    description: 'Todo app with list rendering issues, filter operations, and sibling re-renders.',
    icon: CheckSquare,
    color: 'from-purple-500 to-pink-500',
    path: '/examples/todo',
    issues: ['List items re-rendering', 'Expensive filters', 'Prop drilling'],
  },
  {
    title: 'Complex Dashboard',
    description: 'Analytics dashboard demonstrating React Context performance issues and deep component nesting.',
    icon: Layers,
    color: 'from-orange-500 to-red-500',
    path: '/examples/complex',
    issues: ['React Context re-renders', 'Deep component tree', 'Context value creation'],
  },
];

export function DemoShowcase() {
  return (
    <section id="interactive-demos" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-7xl">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl mb-4 text-white">
            Try Interactive Demos
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Experience common React performance issues firsthand. Each demo intentionally includes
            rendering problems that React Render Insights would help you identify.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6">
          {demos.map((demo, index) => {
            const Icon = demo.icon;
            return (
              <motion.div
                key={demo.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="p-6 bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all h-full flex flex-col group">
                  <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${demo.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <Icon className="w-7 h-7 text-white" />
                  </div>
                  
                  <h3 className="text-xl mb-2 text-white">{demo.title}</h3>
                  
                  <p className="text-slate-400 text-sm mb-4 flex-1">
                    {demo.description}
                  </p>
                  
                  <div className="mb-4">
                    <p className="text-xs text-slate-500 mb-2">Common issues:</p>
                    <ul className="space-y-1">
                      {demo.issues.map((issue) => (
                        <li key={issue} className="text-xs text-slate-400 flex items-start gap-2">
                          <span className="text-red-400 mt-0.5">•</span>
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  <Link to={demo.path} className="mt-auto">
                    <Button className="w-full gap-2 group-hover:bg-gradient-to-r group-hover:from-indigo-500 group-hover:to-purple-600">
                      Try Demo
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  </Link>
                </Card>
              </motion.div>
            );
          })}
        </div>

        <motion.div
          className="text-center mt-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <p className="text-sm text-slate-500">
            All demos include console logs showing re-render patterns. Open DevTools to see what's happening!
          </p>
        </motion.div>
      </div>
    </section>
  );
}

import { motion } from 'motion/react';
import { FeatureCard } from '../features/FeatureCard';
import { 
  Eye, 
  Tag, 
  GitCompare, 
  MousePointerClick, 
  Zap,
  Palette,
  Activity,
  ShieldCheck
} from 'lucide-react';

const features = [
  {
    icon: Eye,
    title: 'Visual Render Highlights',
    description: 'Components flash with color-coded borders when they render. See exactly when and why components update in real-time.',
    color: 'from-indigo-500 to-blue-500',
    demo: '🔴 🔵 🟡 🟢'
  },
  {
    icon: Tag,
    title: 'Real Hook Names',
    description: 'See "cartItems", "isLoading", "user" instead of "Hook 0", "Hook 1", "Hook 2". Finally, meaningful labels that actually help.',
    color: 'from-purple-500 to-pink-500',
    demo: 'cartItems ✓'
  },
  {
    icon: GitCompare,
    title: 'What Changed Tracker',
    description: 'Complete before/after diff for every change. State: score 250 → 260. Prop: user.name changed. Know exactly what triggered the render.',
    color: 'from-cyan-500 to-teal-500',
    demo: '250 → 260'
  },
  {
    icon: MousePointerClick,
    title: 'IDE Integration',
    description: 'Click any component to jump directly to its source code in your IDE. Opens at the exact line. Zero friction debugging.',
    color: 'from-yellow-500 to-orange-500',
    demo: '→ VSCode'
  },
  {
    icon: Zap,
    title: 'Zero Production Impact',
    description: 'Automatically disabled in production builds. Lightweight Babel plugin adds zero runtime overhead. Debug freely without worry.',
    color: 'from-green-500 to-emerald-500',
    demo: 'Auto ✓'
  },
  {
    icon: Palette,
    title: 'Color-Coded Intelligence',
    description: 'Red = State. Teal = Props. Yellow = Internal. Green = Parent. The color tells you the fix. Optimize with confidence.',
    color: 'from-red-500 to-rose-500',
    demo: '🎨 Smart'
  },
  {
    icon: Activity,
    title: 'Render Timeline',
    description: 'See every render cycle with detailed breakdowns. Track performance patterns over time. Perfect for optimization work.',
    color: 'from-violet-500 to-purple-500',
    demo: '📊 Track'
  },
  {
    icon: ShieldCheck,
    title: 'Parent Re-render Detection',
    description: 'Instantly identify unnecessary re-renders caused by parent updates. Wrap in React.memo with confidence knowing it\'ll help.',
    color: 'from-fuchsia-500 to-pink-500',
    demo: '🟢 Detect'
  }
];

export function Features() {
  return (
    <section id="features" className="py-24 px-4 relative">
      <div className="container mx-auto max-w-7xl">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl mb-4">
            How It Works
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Everything you need to understand and optimize your React application's rendering behavior.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <FeatureCard
              key={feature.title}
              {...feature}
              index={index}
            />
          ))}
        </div>

        {/* Feature highlight banner */}
        <motion.div
          className="mt-16 p-8 bg-gradient-to-r from-indigo-950/50 via-purple-950/50 to-pink-950/50 border border-indigo-900/50 rounded-2xl"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.4 }}
        >
          <div className="text-center">
            <h3 className="text-2xl mb-4">
              <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                The Only Tool
              </span>{' '}
              with Real Variable Names
            </h3>
            <p className="text-slate-400 max-w-3xl mx-auto mb-6">
              While React DevTools shows "Hook 0, Hook 1, Hook 2", React Render Insights shows the actual 
              variable names from your code. This single feature alone will save you hours every week.
            </p>
            <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
              <div className="p-4 bg-slate-950/50 border border-red-900/30 rounded-lg">
                <div className="text-sm text-red-400 mb-2">❌ React DevTools</div>
                <div className="font-mono text-sm text-slate-400">
                  Hook 0: &#123;...&#125;<br />
                  Hook 1: &#123;...&#125;<br />
                  Hook 2: &#123;...&#125;
                </div>
              </div>
              <div className="p-4 bg-slate-950/50 border border-green-900/30 rounded-lg">
                <div className="text-sm text-green-400 mb-2">✅ React Render Insights</div>
                <div className="font-mono text-sm">
                  <span className="text-cyan-400">State:</span> <span className="text-green-400">cartItems</span> <span className="text-slate-500">(3 → 4)</span><br />
                  <span className="text-cyan-400">State:</span> <span className="text-green-400">isLoading</span> <span className="text-slate-500">(false)</span><br />
                  <span className="text-cyan-400">State:</span> <span className="text-green-400">user</span> <span className="text-slate-500">&#123;...&#125;</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

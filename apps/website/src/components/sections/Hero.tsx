import { Button } from '../ui/button';
import { ArrowRight, Play, Github, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { Badge } from '../ui/badge';

// Static data extracted outside component to prevent recreation on each render
const HERO_STATS = [
  {
    color: 'from-red-500 to-rose-500',
    label: 'Hook Changes',
    icon: '🔴',
    description: 'useState, useEffect, etc.'
  },
  {
    color: 'from-cyan-500 to-teal-500',
    label: 'Prop Changes',
    icon: '🔵',
    description: 'Component props'
  },
  {
    color: 'from-yellow-400 to-orange-500',
    label: 'Class State',
    icon: '🟡',
    description: 'Class components'
  },
  {
    color: 'from-green-400 to-emerald-500',
    label: 'Parent Updates',
    icon: '🟢',
    description: 'Optimize opportunity'
  }
] as const;

// Animation variants extracted outside component
const containerVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

const badgeVariants = {
  initial: { opacity: 0, scale: 0.9 },
  animate: { opacity: 1, scale: 1 },
};

const statsContainerVariants = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0 },
};

export function Hero() {
  return (
    <section className="relative pt-32 pb-20 px-4 overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/10 via-purple-500/5 to-transparent pointer-events-none" />

      {/* Animated background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:64px_64px] pointer-events-none" />

      {/* Floating orbs - CSS animations for better performance */}
      <div
        className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl animate-pulse"
        style={{ animationDuration: '8s' }}
      />
      <div
        className="absolute top-1/3 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse"
        style={{ animationDuration: '10s', animationDelay: '1s' }}
      />

      <div className="container mx-auto max-w-6xl relative">
        <motion.div
          className="text-center mb-12"
          variants={containerVariants}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6 }}
        >
          <motion.div
            variants={badgeVariants}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.5, delay: 0.1 }}
            className="inline-block mb-6"
          >
            <Badge variant="secondary" className="px-4 py-2 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 text-indigo-300 border-indigo-500/20">
              <Sparkles className="w-4 h-4 inline mr-2" />
              Real hook names • IDE navigation • Zero production impact
            </Badge>
          </motion.div>

          <motion.h1
            className="text-5xl md:text-7xl mb-6"
            variants={containerVariants}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <span className="bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              X-Ray Vision for
            </span>
            <br />
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              React Performance
            </span>
          </motion.h1>

          <motion.p
            className="text-xl md:text-2xl text-slate-300 max-w-3xl mx-auto mb-4"
            variants={containerVariants}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            Stop guessing. Start debugging React renders instantly.
          </motion.p>

          <motion.p
            className="text-lg text-slate-400 max-w-3xl mx-auto mb-10"
            variants={containerVariants}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.6, delay: 0.35 }}
          >
            See real hook names, visual render highlights, and exact change tracking.
            Find performance issues in <span className="text-indigo-400">seconds, not hours</span>.
          </motion.p>

          <motion.div
            className="flex flex-wrap items-center justify-center gap-4"
            variants={containerVariants}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <a href="#interactive-demos">
              <Button size="lg" className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-lg px-8">
                Try Live Demos <Play className="w-5 h-5" />
              </Button>
            </a>
            <a href="#installation">
              <Button size="lg" variant="outline" className="gap-2 border-slate-700 hover:bg-slate-800 text-lg px-8">
                Install Now <ArrowRight className="w-5 h-5" />
              </Button>
            </a>
            <Button size="lg" variant="ghost" className="gap-2 text-lg" asChild>
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" aria-label="View on GitHub">
                <Github className="w-5 h-5" /> GitHub
              </a>
            </Button>
          </motion.div>

          <motion.p
            className="text-sm text-slate-500 mt-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            2-minute setup • Free & Open Source • MIT License
          </motion.p>
        </motion.div>

        {/* Color-coded stats with icons */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-5xl mx-auto mt-20"
          variants={statsContainerVariants}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.8, delay: 0.6 }}
        >
          {HERO_STATS.map((stat, index) => (
            <motion.div
              key={stat.label}
              className="text-center p-6 rounded-xl bg-slate-900/50 border border-slate-800 hover:border-slate-700 transition-all group"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.7 + index * 0.1 }}
              whileHover={{ y: -5 }}
            >
              <div className={`text-4xl mb-3 inline-block px-4 py-2 rounded-lg bg-gradient-to-br ${stat.color} group-hover:scale-110 transition-transform`}>
                {stat.icon}
              </div>
              <div className="font-semibold mb-1 text-white">{stat.label}</div>
              <div className="text-sm text-slate-400">{stat.description}</div>
            </motion.div>
          ))}
        </motion.div>

        {/* Value prop */}
        <motion.div
          className="text-center mt-16"
          variants={containerVariants}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 1.2 }}
        >
          <div className="inline-block px-6 py-3 bg-slate-900/50 border border-slate-800 rounded-full">
            <span className="text-slate-400">Debug React renders </span>
            <span className="text-2xl bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent mx-2">faster than ever</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

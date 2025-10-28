import { motion } from 'motion/react';
import { Button } from '../ui/button';
import { ArrowRight, Github, BookOpen, Play } from 'lucide-react';

export function FinalCTA() {
  return (
    <section className="py-24 px-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/10 via-purple-500/10 to-transparent pointer-events-none" />
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.3, 0.5, 0.3],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />

      <div className="container mx-auto max-w-4xl relative">
        <motion.div
          className="text-center"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <h2 className="text-4xl md:text-6xl mb-6">
            <span className="bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              Start Debugging
            </span>
            <br />
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              Smarter Today
            </span>
          </h2>

          <p className="text-xl text-slate-300 mb-4 max-w-2xl mx-auto">
            Join thousands of React developers who have transformed their debugging workflow
          </p>

          <p className="text-lg text-slate-400 mb-10">
            2-minute setup • Free forever • Zero production impact
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
            <Button size="lg" className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-lg px-8 py-6">
              Install Now <ArrowRight className="w-5 h-5" />
            </Button>
            <Button size="lg" variant="outline" className="gap-2 border-slate-700 hover:bg-slate-800 text-lg px-8 py-6">
              <Play className="w-5 h-5" /> Try Demo
            </Button>
          </div>

          {/* Quick links */}
          <motion.div
            className="flex flex-wrap items-center justify-center gap-6 text-sm"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <a href="#github" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
              <Github className="w-4 h-4" />
              GitHub Repository
            </a>
            <span className="text-slate-700">•</span>
            <a href="#docs" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
              <BookOpen className="w-4 h-4" />
              Documentation
            </a>
            <span className="text-slate-700">•</span>
            <a href="#examples" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
              <Play className="w-4 h-4" />
              Live Examples
            </a>
          </motion.div>

          {/* Terminal preview */}
          <motion.div
            className="mt-12 max-w-2xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-6 text-left">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <div className="w-3 h-3 rounded-full bg-green-500" />
                <span className="text-slate-500 text-sm ml-2">terminal</span>
              </div>
              <div className="font-mono text-sm space-y-2">
                <div>
                  <span className="text-slate-500">$</span>{' '}
                  <span className="text-indigo-400">npm install</span>{' '}
                  <span className="text-slate-300">react-render-insights</span>
                </div>
                <div className="text-slate-500">
                  <motion.span
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: 0.6 }}
                  >
                    ✓ Installed successfully
                  </motion.span>
                </div>
                <div className="pt-2">
                  <span className="text-slate-500">$</span>{' '}
                  <span className="text-green-400">Ready to debug!</span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

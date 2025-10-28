import { motion } from 'motion/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { Badge } from '../ui/badge';
import screenshot1 from 'figma:asset/cd2cd69598f3f568860b2e800981e822dab91d32.png';
import screenshot2 from 'figma:asset/26923a01dfbff33af549880e72cf6e2ef79088e5.png';
import screenshot3 from 'figma:asset/7dc1b6011d4053351013269d6b4f321a61c68777.png';

export function Demo() {
  return (
    <section id="demo" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-7xl">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <Badge variant="secondary" className="mb-4 px-4 py-2 bg-purple-500/10 text-purple-300 border-purple-500/20">
            Interactive Preview
          </Badge>
          <h2 className="text-4xl md:text-5xl mb-4">
            See It In Action
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Real-time insights into your React components with a beautiful, intuitive interface.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full max-w-md mx-auto grid-cols-3 mb-8 bg-slate-900/50">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="cycles">Timeline</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <motion.div 
                className="rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 relative group"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <ImageWithFallback 
                  src={screenshot1} 
                  alt="React Render Insights Overview - Component list with visual highlights"
                  className="w-full"
                />
                {/* Animated pulse indicators */}
                <motion.div
                  className="absolute top-4 right-4 w-3 h-3 bg-green-400 rounded-full"
                  animate={{
                    scale: [1, 1.5, 1],
                    opacity: [1, 0.5, 1],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                />
              </motion.div>
              <div className="text-center">
                <p className="text-slate-300 mb-2">
                  <span className="text-white">Complete overview</span> of all components rendered in your application
                </p>
                <p className="text-sm text-slate-400">
                  Control panel shows render counts, timing, and quick filters
                </p>
              </div>
            </TabsContent>

            <TabsContent value="details" className="space-y-4">
              <motion.div 
                className="rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <ImageWithFallback 
                  src={screenshot2} 
                  alt="React Render Insights Component Details - Props and hook changes with real names"
                  className="w-full"
                />
              </motion.div>
              <div className="text-center">
                <p className="text-slate-300 mb-2">
                  <span className="text-white">Detailed breakdown</span> showing props changes and hook states
                </p>
                <p className="text-sm text-slate-400">
                  Real hook names like "cartItems", "isLoading" - not "Hook 0", "Hook 1"
                </p>
              </div>
            </TabsContent>

            <TabsContent value="cycles" className="space-y-4">
              <motion.div 
                className="rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <ImageWithFallback 
                  src={screenshot3} 
                  alt="React Render Insights Render Timeline - Track render cycles over time"
                  className="w-full"
                />
              </motion.div>
              <div className="text-center">
                <p className="text-slate-300 mb-2">
                  <span className="text-white">Track render cycles</span> and identify parent re-renders
                </p>
                <p className="text-sm text-slate-400">
                  Timeline view helps you optimize performance with precision
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </motion.div>

        {/* Color legend */}
        <motion.div
          className="mt-12 max-w-3xl mx-auto"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <div className="text-center mb-6">
            <h3 className="text-xl mb-2">Color-Coded Intelligence</h3>
            <p className="text-sm text-slate-400">Each color instantly tells you what changed and how to optimize</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { color: 'bg-red-500', label: 'State Changed', description: 'Hook updates (useState, useReducer)', border: 'border-red-500/30' },
              { color: 'bg-cyan-500', label: 'Props Changed', description: 'Component props updated', border: 'border-cyan-500/30' },
              { color: 'bg-yellow-500', label: 'Internal State', description: 'Class component state', border: 'border-yellow-500/30' },
              { color: 'bg-green-500', label: 'Parent Re-render', description: 'Consider React.memo', border: 'border-green-500/30' }
            ].map((item, index) => (
              <motion.div
                key={item.label}
                className={`p-4 bg-slate-900/50 border ${item.border} rounded-lg text-center hover:bg-slate-900/80 transition-all`}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: 0.4 + index * 0.1 }}
                whileHover={{ y: -3 }}
              >
                <div className={`w-4 h-4 ${item.color} rounded-full mx-auto mb-2`} />
                <div className="text-sm font-semibold mb-1 text-white">{item.label}</div>
                <div className="text-xs text-slate-400">{item.description}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div
          className="text-center mt-12"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          <p className="text-slate-400 mb-4">
            Want to try this in your own app?
          </p>
          <a 
            href="#installation"
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 rounded-lg transition-all"
          >
            Install in 2 Minutes →
          </a>
        </motion.div>
      </div>
    </section>
  );
}

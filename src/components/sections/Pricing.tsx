import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Check, Github, Heart, Code, BookOpen } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

export function Pricing() {
  return (
    <section className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-5xl">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <Badge variant="secondary" className="mb-4 px-4 py-2 bg-green-500/10 text-green-300 border-green-500/20">
            100% Free Forever
          </Badge>
          <h2 className="text-4xl md:text-5xl mb-4">
            Free & Open Source
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Built for the community, by developers who understand your pain.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <Card className="p-12 bg-gradient-to-br from-slate-900/80 to-slate-900/50 border-slate-800">
            <div className="text-center mb-8">
              <div className="inline-block p-4 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl mb-4">
                <Code className="w-12 h-12 text-white" />
              </div>
              <h3 className="text-3xl mb-2 text-white">MIT License</h3>
              <p className="text-slate-400">
                Use it anywhere. No restrictions. No hidden costs.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 mb-8">
              <div>
                <h4 className="text-xl mb-4 flex items-center gap-2 text-white">
                  <span className="text-2xl">✨</span> What You Get
                </h4>
                <ul className="space-y-3">
                  {[
                    'Real hook names & IDE navigation',
                    'Visual render highlights',
                    'Complete change tracking',
                    'Production auto-disable',
                    'Zero configuration setup',
                    'All future updates',
                    'Community support',
                    'Commercial use allowed'
                  ].map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xl mb-4 flex items-center gap-2 text-white">
                  <span className="text-2xl">🚀</span> Perfect For
                </h4>
                <ul className="space-y-3">
                  {[
                    'Individual developers',
                    'Startup teams',
                    'Enterprise applications',
                    'Open source projects',
                    'Learning & education',
                    'Commercial products',
                    'Side projects',
                    'Production apps'
                  ].map((useCase) => (
                    <li key={useCase} className="flex items-start gap-3">
                      <Check className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-300">{useCase}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-8">
              <div className="grid md:grid-cols-3 gap-6">
                <Card className="p-6 bg-slate-900/50 border-slate-800 text-center hover:border-indigo-500/50 transition-all group">
                  <Github className="w-8 h-8 mx-auto mb-3 text-slate-400 group-hover:text-white transition-colors" />
                  <h5 className="font-semibold mb-2 text-white">Open Source</h5>
                  <p className="text-sm text-slate-400">
                    Star us on GitHub and contribute
                  </p>
                </Card>

                <Card className="p-6 bg-slate-900/50 border-slate-800 text-center hover:border-purple-500/50 transition-all group">
                  <Heart className="w-8 h-8 mx-auto mb-3 text-slate-400 group-hover:text-red-400 transition-colors" />
                  <h5 className="font-semibold mb-2 text-white">Support Development</h5>
                  <p className="text-sm text-slate-400">
                    Optional sponsorship appreciated
                  </p>
                </Card>

                <Card className="p-6 bg-slate-900/50 border-slate-800 text-center hover:border-cyan-500/50 transition-all group">
                  <BookOpen className="w-8 h-8 mx-auto mb-3 text-slate-400 group-hover:text-cyan-400 transition-colors" />
                  <h5 className="font-semibold mb-2 text-white">Full Documentation</h5>
                  <p className="text-sm text-slate-400">
                    Comprehensive guides & examples
                  </p>
                </Card>
              </div>
            </div>

            <div className="text-center mt-8">
              <Button size="lg" className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700">
                <Github className="w-5 h-5" />
                View on GitHub
              </Button>
            </div>
          </Card>

          <motion.p
            className="text-center text-slate-500 mt-8"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            No credit card. No signup. No tracking. Just install and use.
          </motion.p>
        </motion.div>
      </div>
    </section>
  );
}

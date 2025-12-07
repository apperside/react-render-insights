import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { SectionHeader } from '../ui/section-header';
import { fadeInLeft, fadeInRight } from '@/lib/motion-presets';

const steps = [
  {
    number: '01',
    title: 'Install the Package',
    description: 'Add React Render Insights to your project with a single command. Works with any React setup.',
    code: 'npm install react-render-insights'
  },
  {
    number: '02',
    title: 'Configure Babel Plugin',
    description: 'Our Babel plugin instruments your code at build time, preserving hook names and source locations.',
    code: 'plugins: ["react-render-insights/babel"]'
  },
  {
    number: '03',
    title: 'Wrap Your App',
    description: 'Add the provider component to start tracking renders. That\'s it!',
    code: '<RenderInsights><App /></RenderInsights>'
  },
  {
    number: '04',
    title: 'Debug with Confidence',
    description: 'Open the insights panel and see exactly why every component renders. Click to navigate to source.',
    code: 'Press Ctrl+Shift+D to toggle'
  }
];

export function HowItWorks() {
  return (
    <section className="py-24 px-4">
      <div className="container mx-auto max-w-7xl">
        <SectionHeader
          title="How It Works"
          description="Get up and running in minutes with our simple, powerful workflow."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {steps.map((step, index) => (
            <motion.div
              key={step.number}
              {...(index % 2 === 0 ? fadeInLeft(index * 0.1) : fadeInRight(index * 0.1))}
            >
              <Card variant="glassAccent" className="p-8 h-full group">
                <div className="flex items-start gap-6">
                  <div className="text-5xl bg-gradient-to-br from-indigo-500 to-purple-600 bg-clip-text text-transparent group-hover:scale-110 transition-transform">
                    {step.number}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-2xl mb-3 text-white transition-colors">
                      {step.title}
                    </h3>
                    <p className="text-slate-400 mb-4 leading-relaxed">
                      {step.description}
                    </p>
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-sm text-indigo-300">
                      {step.code}
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

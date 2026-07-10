import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { staggerChild } from '@/lib/motion-presets';
import { ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { DEMOS } from '../../content/demos';

export function DemosList() {
  return (
    <div className="grid md:grid-cols-3 gap-6">
      {DEMOS.map((demo, index) => {
        const Icon = demo.icon;
        return (
          <motion.div key={demo.title} {...staggerChild(index)}>
            <Card variant="glassHover" className="p-6 h-full flex flex-col group">
              <div
                className={`w-14 h-14 rounded-xl bg-gradient-to-br ${demo.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}
              >
                <Icon className="w-7 h-7 text-white" />
              </div>

              <h3 className="text-xl mb-2 text-white">{demo.title}</h3>

              <p className="text-slate-400 text-sm mb-4 flex-1">{demo.description}</p>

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
  );
}

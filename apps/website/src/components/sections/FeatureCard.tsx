import { motion } from 'motion/react';
import { LucideIcon } from 'lucide-react';
import { Card } from '../ui/card';
import { staggerChild } from '@/lib/motion-presets';

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
  index: number;
  demo?: string;
}

const ICON_HOVER_TRANSITION = { type: 'spring', stiffness: 400, damping: 10 } as const;

export function FeatureCard({
  icon: Icon,
  title,
  description,
  color,
  index,
  demo,
}: FeatureCardProps) {
  return (
    <motion.div {...staggerChild(index, 0.1)}>
      <Card className="p-6 bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all duration-300 h-full group hover:bg-slate-900/80 relative overflow-hidden">
        {/* Subtle gradient on hover */}
        <div
          className={`absolute inset-0 bg-gradient-to-br ${color} opacity-0 group-hover:opacity-5 transition-opacity duration-300`}
        />

        <div className="relative">
          <motion.div
            className={`w-12 h-12 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center mb-4`}
            whileHover={{ scale: 1.1, rotate: 5 }}
            transition={ICON_HOVER_TRANSITION}
          >
            <Icon className="w-6 h-6 text-white" />
          </motion.div>

          <h3 className="text-xl mb-2 text-white transition-colors">{title}</h3>

          <p className="text-slate-400 text-sm leading-relaxed mb-4">{description}</p>

          {demo && (
            <div
              className={`inline-block px-3 py-1 rounded-full bg-gradient-to-r ${color} bg-opacity-10 border border-slate-700 text-sm font-mono`}
            >
              {demo}
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

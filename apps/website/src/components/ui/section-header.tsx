import { motion } from 'motion/react';
import { Badge } from './badge';
import { cn } from './utils';
import { fadeUp } from '@/lib/motion-presets';

interface SectionHeaderProps {
  title: string;
  description: string;
  badge?: {
    text: string;
    variant?: 'purple' | 'green' | 'indigo';
  };
  className?: string;
}

const badgeStyles = {
  purple: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
  green: 'bg-green-500/10 text-green-300 border-green-500/20',
  indigo: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
};

export function SectionHeader({ title, description, badge, className }: SectionHeaderProps) {
  return (
    <motion.div
      className={cn('text-center mb-16', className)}
      {...fadeUp()}
    >
      {badge && (
        <Badge
          variant="secondary"
          className={cn('mb-4 px-4 py-2', badgeStyles[badge.variant ?? 'purple'])}
        >
          {badge.text}
        </Badge>
      )}
      <h2 className="text-4xl md:text-5xl mb-4">{title}</h2>
      <p className="text-xl text-slate-400 max-w-2xl mx-auto">{description}</p>
    </motion.div>
  );
}

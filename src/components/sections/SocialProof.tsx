import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Star, Github, Download, Users, Heart } from 'lucide-react';
import { Avatar, AvatarFallback } from '../ui/avatar';

const testimonials = [
  {
    name: 'Alex Chen',
    role: 'Senior React Developer',
    company: 'TechCorp',
    avatar: 'AC',
    quote: 'Game changer! Seeing actual hook names instead of "Hook 0" saved me hours on a critical bug. The IDE navigation is *chef\'s kiss*.',
    color: 'from-indigo-500 to-purple-500'
  },
  {
    name: 'Sarah Williams',
    role: 'Tech Lead',
    company: 'StartupXYZ',
    avatar: 'SW',
    quote: 'We cut our debugging time by 70%. The visual highlights instantly show what\'s causing re-renders. Every React dev needs this.',
    color: 'from-cyan-500 to-blue-500'
  },
  {
    name: 'Marcus Johnson',
    role: 'Full Stack Engineer',
    company: 'ProductLabs',
    avatar: 'MJ',
    quote: 'Finally, a tool that actually helps! Found and fixed a parent re-render issue that was killing our list performance in 5 minutes.',
    color: 'from-green-500 to-emerald-500'
  },
  {
    name: 'Emma Rodriguez',
    role: 'Frontend Architect',
    company: 'Enterprise Inc',
    avatar: 'ER',
    quote: 'The most professional React debugging tool I\'ve used. Clean UI, zero config, and the source map integration is brilliant.',
    color: 'from-pink-500 to-rose-500'
  }
];

const stats = [
  { icon: Download, value: '50K+', label: 'Downloads', color: 'text-indigo-400' },
  { icon: Star, value: '2.5K+', label: 'GitHub Stars', color: 'text-yellow-400' },
  { icon: Users, value: '10K+', label: 'Active Users', color: 'text-green-400' },
  { icon: Heart, value: '4.9★', label: 'Average Rating', color: 'text-red-400' }
];

export function SocialProof() {
  return (
    <section className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-7xl">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl mb-4">
            Loved by React Developers
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Join thousands of developers who have transformed their debugging workflow.
          </p>
        </motion.div>

        {/* Stats Grid */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16 max-w-5xl mx-auto"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                className="text-center p-6 bg-slate-900/50 border border-slate-800 rounded-xl hover:border-slate-700 transition-all"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ y: -5 }}
              >
                <Icon className={`w-8 h-8 ${stat.color} mx-auto mb-3`} />
                <div className="text-3xl mb-1">{stat.value}</div>
                <div className="text-sm text-slate-400">{stat.label}</div>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Testimonials */}
        <div className="grid md:grid-cols-2 gap-6">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={testimonial.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <Card className="p-6 bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all h-full group">
                <div className="flex items-start gap-4 mb-4">
                  <Avatar className={`w-12 h-12 bg-gradient-to-br ${testimonial.color}`}>
                    <AvatarFallback className="text-white">
                      {testimonial.avatar}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="font-semibold text-white transition-colors">
                      {testimonial.name}
                    </div>
                    <div className="text-sm text-slate-400">
                      {testimonial.role} • {testimonial.company}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                </div>
                <p className="text-slate-300 italic leading-relaxed">
                  "{testimonial.quote}"
                </p>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Community CTA */}
        <motion.div
          className="text-center mt-12"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <Card className="inline-block p-8 bg-gradient-to-br from-indigo-950/30 to-purple-950/30 border-indigo-900/50">
            <h3 className="text-2xl mb-4">
              Join the Community
            </h3>
            <p className="text-slate-400 mb-6 max-w-md">
              Get help, share tips, and stay updated with the latest features
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a 
                href="#github" 
                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all inline-flex items-center gap-2"
              >
                <Github className="w-5 h-5" />
                Star on GitHub
              </a>
              <a 
                href="#discord" 
                className="px-6 py-3 bg-indigo-500 hover:bg-indigo-600 rounded-lg transition-all inline-flex items-center gap-2"
              >
                <Users className="w-5 h-5" />
                Join Discord
              </a>
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}

import { Button } from '../ui/button';
import { Github, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const element = document.querySelector(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setMobileMenuOpen(false);
    }
  };

  return (
    <motion.header 
      className="fixed top-0 left-0 right-0 z-50 border-b border-slate-800/50 bg-slate-950/80 backdrop-blur-xl"
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      role="banner"
    >
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <motion.a
          href="#"
          className="flex items-center gap-2"
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', stiffness: 400 }}
          aria-label="React Render Insights - Home"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center" aria-hidden="true">
            <span className="text-white text-lg">🎯</span>
          </div>
          <span className="font-semibold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
            React Render Insights
          </span>
        </motion.a>
        
        <nav className="hidden md:flex items-center gap-8" role="navigation" aria-label="Main navigation">
          <a 
            href="#features" 
            onClick={(e) => scrollToSection(e, '#features')}
            className="text-slate-300 hover:text-white transition-colors relative group"
          >
            Features
            <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 group-hover:w-full transition-all duration-300" aria-hidden="true" />
          </a>
          <a 
            href="#interactive-demos" 
            onClick={(e) => scrollToSection(e, '#interactive-demos')}
            className="text-slate-300 hover:text-white transition-colors relative group"
          >
            Live Demos
            <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 group-hover:w-full transition-all duration-300" aria-hidden="true" />
          </a>
          <a 
            href="#installation" 
            onClick={(e) => scrollToSection(e, '#installation')}
            className="text-slate-300 hover:text-white transition-colors relative group"
          >
            Installation
            <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 group-hover:w-full transition-all duration-300" aria-hidden="true" />
          </a>
          <a 
            href="#docs" 
            className="text-slate-300 hover:text-white transition-colors relative group"
          >
            Docs
            <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 group-hover:w-full transition-all duration-300" aria-hidden="true" />
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="sm" 
            className="gap-2 hidden sm:flex hover:bg-slate-800"
            aria-label="View on GitHub"
            asChild
          >
            <a href="https://github.com" target="_blank" rel="noopener noreferrer">
              <Github className="w-4 h-4" />
              <span>GitHub</span>
            </a>
          </Button>
          <Button 
            size="sm" 
            className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 hidden sm:inline-flex"
            asChild
          >
            <a href="#installation">Get Started</a>
          </Button>

          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="sm"
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-menu"
            className="md:hidden border-t border-slate-800 bg-slate-950/95 backdrop-blur-xl"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <nav className="container mx-auto px-4 py-6 flex flex-col gap-4" role="navigation" aria-label="Mobile navigation">
              <a 
                href="#features" 
                onClick={(e) => scrollToSection(e, '#features')}
                className="text-slate-300 hover:text-white transition-colors py-2"
              >
                Features
              </a>
              <a 
                href="#interactive-demos" 
                onClick={(e) => scrollToSection(e, '#interactive-demos')}
                className="text-slate-300 hover:text-white transition-colors py-2"
              >
                Live Demos
              </a>
              <a 
                href="#installation" 
                onClick={(e) => scrollToSection(e, '#installation')}
                className="text-slate-300 hover:text-white transition-colors py-2"
              >
                Installation
              </a>
              <a 
                href="#docs" 
                className="text-slate-300 hover:text-white transition-colors py-2"
              >
                Docs
              </a>
              <div className="flex flex-col gap-3 pt-4 border-t border-slate-800">
                <Button variant="ghost" size="sm" className="gap-2 justify-start">
                  <Github className="w-4 h-4" />
                  GitHub
                </Button>
                <Button size="sm" className="bg-gradient-to-r from-indigo-500 to-purple-600">
                  Get Started
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

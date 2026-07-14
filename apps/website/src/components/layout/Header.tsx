import { Button } from '../ui/button';
import { Github, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { memo, useCallback, useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';

type NavItem =
  { label: string; to: '/'; hash: string } | { label: string; to: '/examples'; hash?: undefined };

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Features', to: '/', hash: 'features' },
  { label: 'Live Demos', to: '/examples' },
  { label: 'Installation', to: '/', hash: 'installation' },
  { label: 'Docs', to: '/', hash: 'docs' },
];

const DESKTOP_LINK_CLASS = 'text-slate-300 hover:text-white transition-colors relative group';
const MOBILE_LINK_CLASS = 'text-slate-300 hover:text-white transition-colors py-2';

interface NavLinksProps {
  variant: 'desktop' | 'mobile';
  onNavigate: (e: React.MouseEvent<HTMLAnchorElement>, hash?: string) => void;
}

const NavLinks = memo(function NavLinks({ variant, onNavigate }: NavLinksProps) {
  const isDesktop = variant === 'desktop';
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.label}
          to={item.to}
          hash={item.hash}
          onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
            onNavigate(e, item.hash ? `#${item.hash}` : undefined)
          }
          className={isDesktop ? DESKTOP_LINK_CLASS : MOBILE_LINK_CLASS}
        >
          {item.label}
          {isDesktop && (
            <span
              className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 group-hover:w-full transition-all duration-300"
              aria-hidden="true"
            />
          )}
        </Link>
      ))}
    </>
  );
});

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isHomepage = location.pathname === '/';

  const handleNavigate = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, hash?: string) => {
      if (!hash) {
        // Route navigation (e.g. /examples) - just close the mobile menu
        setMobileMenuOpen(false);
        return;
      }
      if (isHomepage) {
        e.preventDefault();
        const element = document.querySelector(hash);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setMobileMenuOpen(false);
        }
      }
      // If not on homepage, let the Link navigate to /#hash
    },
    [isHomepage]
  );

  return (
    <motion.header
      className="fixed top-0 left-0 right-0 z-50 border-b border-slate-800/50 bg-slate-950/80 backdrop-blur-xl"
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      role="banner"
    >
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-2 hover:scale-[1.02] transition-transform"
          aria-label="React Render Insights - Home"
        >
          <div
            className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="text-white text-lg">🎯</span>
          </div>
          <span className="font-semibold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
            React Render Insights
          </span>
        </Link>

        <nav
          className="hidden md:flex items-center gap-8"
          role="navigation"
          aria-label="Main navigation"
        >
          <NavLinks variant="desktop" onNavigate={handleNavigate} />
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
            <Link
              to="/"
              hash="installation"
              onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
                handleNavigate(e, '#installation')
              }
            >
              Get Started
            </Link>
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
            <nav
              className="container mx-auto px-4 py-6 flex flex-col gap-4"
              role="navigation"
              aria-label="Mobile navigation"
            >
              <NavLinks variant="mobile" onNavigate={handleNavigate} />
              <div className="flex flex-col gap-3 pt-4 border-t border-slate-800">
                <Button variant="ghost" size="sm" className="gap-2 justify-start" asChild>
                  <a href="https://github.com" target="_blank" rel="noopener noreferrer">
                    <Github className="w-4 h-4" />
                    GitHub
                  </a>
                </Button>
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-indigo-500 to-purple-600"
                  asChild
                >
                  <Link
                    to="/"
                    hash="installation"
                    onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
                      handleNavigate(e, '#installation')
                    }
                  >
                    Get Started
                  </Link>
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

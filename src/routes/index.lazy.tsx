import { createLazyFileRoute } from '@tanstack/react-router';
import { lazy, Suspense, useEffect, useState, useRef } from 'react';

// Critical above-the-fold content - load immediately
import { Hero } from '../components/sections/Hero';
import { ProblemSolution } from '../components/sections/ProblemSolution';
import { Features } from '../components/sections/Features';
import { DemoShowcase } from '../components/sections/DemoShowcase';

// Below-the-fold content - lazy load for optimal performance
const Demo = lazy(() => import('../components/sections/Demo').then(m => ({ default: m.Demo })));
const UseCases = lazy(() => import('../components/sections/UseCases').then(m => ({ default: m.UseCases })));
const HowItWorks = lazy(() => import('../components/sections/HowItWorks').then(m => ({ default: m.HowItWorks })));
const Installation = lazy(() => import('../components/sections/Installation').then(m => ({ default: m.Installation })));
const SocialProof = lazy(() => import('../components/sections/SocialProof').then(m => ({ default: m.SocialProof })));
const Comparison = lazy(() => import('../components/sections/Comparison').then(m => ({ default: m.Comparison })));
const Pricing = lazy(() => import('../components/sections/Pricing').then(m => ({ default: m.Pricing })));
const FinalCTA = lazy(() => import('../components/sections/FinalCTA').then(m => ({ default: m.FinalCTA })));

export const Route = createLazyFileRoute('/')({
  component: Index,
});

// Loading placeholder for lazy sections - minimal and fast
function SectionLoader() {
  return (
    <div className="py-12 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// Viewport-aware lazy section wrapper
function LazySection({ 
  children, 
  className = '' 
}: { 
  children: React.ReactNode; 
  className?: string;
}) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '100px', // Start loading 100px before entering viewport
        threshold: 0.01,
      }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {isVisible ? (
        <Suspense fallback={<SectionLoader />}>
          {children}
        </Suspense>
      ) : (
        <SectionLoader />
      )}
    </div>
  );
}

function Index() {
  return (
    <>
      {/* Above-the-fold: Load immediately for best FCP & LCP */}
      <Hero />
      <ProblemSolution />
      <Features />
      <DemoShowcase />
      
      {/* Below-the-fold: Viewport-based lazy load for optimal performance */}
      <LazySection>
        <Demo />
      </LazySection>
      
      <LazySection>
        <UseCases />
      </LazySection>
      
      <LazySection>
        <HowItWorks />
      </LazySection>
      
      <LazySection>
        <Installation />
      </LazySection>
      
      <LazySection>
        <SocialProof />
      </LazySection>
      
      <LazySection>
        <Comparison />
      </LazySection>
      
      <LazySection>
        <Pricing />
      </LazySection>
      
      <LazySection>
        <FinalCTA />
      </LazySection>
    </>
  );
}

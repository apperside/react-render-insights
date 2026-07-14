import { createLazyFileRoute } from '@tanstack/react-router';
import { lazy } from 'react';

// Critical above-the-fold content - load immediately
import { Hero } from '../components/sections/Hero';
import { ProblemSolution } from '../components/sections/ProblemSolution';
import { Features } from '../components/sections/Features';
import { DemoShowcase } from '../components/sections/DemoShowcase';
import { LazySection } from '../components/LazySection';

// Below-the-fold content - lazy load for optimal performance
const Demo = lazy(() => import('../components/sections/Demo').then((m) => ({ default: m.Demo })));
const UseCases = lazy(() =>
  import('../components/sections/UseCases').then((m) => ({ default: m.UseCases }))
);
const HowItWorks = lazy(() =>
  import('../components/sections/HowItWorks').then((m) => ({ default: m.HowItWorks }))
);
const Installation = lazy(() =>
  import('../components/sections/Installation').then((m) => ({ default: m.Installation }))
);
const Comparison = lazy(() =>
  import('../components/sections/Comparison').then((m) => ({ default: m.Comparison }))
);
const FinalCTA = lazy(() =>
  import('../components/sections/FinalCTA').then((m) => ({ default: m.FinalCTA }))
);

export const Route = createLazyFileRoute('/')({
  component: Index,
});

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
        <Comparison />
      </LazySection>

      <LazySection>
        <FinalCTA />
      </LazySection>
    </>
  );
}

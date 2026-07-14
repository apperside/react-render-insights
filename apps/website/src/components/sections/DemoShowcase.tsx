import { DemosOverview } from './DemosOverview';

export function DemoShowcase() {
  return (
    <section id="interactive-demos" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-7xl">
        <DemosOverview title="Try Interactive Demos" />
      </div>
    </section>
  );
}

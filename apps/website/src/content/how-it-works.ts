export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  code: string;
}

export const HOW_IT_WORKS_STEPS: readonly HowItWorksStep[] = [
  {
    number: '01',
    title: 'Install the Package',
    description:
      'Add React Render Insights to your project with a single command. Works with any React setup.',
    code: 'npm install react-render-insights',
  },
  {
    number: '02',
    title: 'Configure Babel Plugin',
    description:
      'Our Babel plugin instruments your code at build time, preserving hook names and source locations.',
    code: 'plugins: ["react-render-insights/babel-plugin"]',
  },
  {
    number: '03',
    title: 'Initialize Once',
    description:
      'Call init() in your app entry — or render the <Insights /> component. Styles are injected automatically.',
    code: 'init(); // auto-disables in production',
  },
  {
    number: '04',
    title: 'Debug with Confidence',
    description:
      'Open the insights panel and see exactly why every component renders. Click to navigate to source.',
    code: 'Toggle Highlights & Inspector from the toolbar',
  },
];

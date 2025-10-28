import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Button } from '../ui/button';
import { Copy, Check } from 'lucide-react';
import { useState } from 'react';

export function Installation() {
  const [copiedStep, setCopiedStep] = useState<number | null>(null);

  const copyToClipboard = (text: string, step: number) => {
    navigator.clipboard.writeText(text);
    setCopiedStep(step);
    setTimeout(() => setCopiedStep(null), 2000);
  };

  return (
    <section id="installation" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-5xl">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-4xl md:text-5xl mb-4">
            Quick Installation
          </h2>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto">
            Get started in less than 5 minutes. Works with Create React App, Next.js, Vite, and more.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <Tabs defaultValue="npm" className="w-full">
            <TabsList className="grid w-full max-w-md mx-auto grid-cols-3 mb-8 bg-slate-900/50">
              <TabsTrigger value="npm" className="data-[state=inactive]:text-slate-400">npm</TabsTrigger>
              <TabsTrigger value="yarn" className="data-[state=inactive]:text-slate-400">yarn</TabsTrigger>
              <TabsTrigger value="pnpm" className="data-[state=inactive]:text-slate-400">pnpm</TabsTrigger>
            </TabsList>

            {['npm', 'yarn', 'pnpm'].map(manager => (
              <TabsContent key={manager} value={manager}>
                <Card className="bg-slate-900/50 border-slate-800 p-8">
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-slate-400">1. Install the package</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyToClipboard(
                            manager === 'npm' ? 'npm install react-render-insights' :
                            manager === 'yarn' ? 'yarn add react-render-insights' :
                            'pnpm add react-render-insights',
                            1
                          )}
                        >
                          {copiedStep === 1 ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </Button>
                      </div>
                      <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
                        <code className="text-indigo-300">
                          {manager === 'npm' && 'npm install react-render-insights'}
                          {manager === 'yarn' && 'yarn add react-render-insights'}
                          {manager === 'pnpm' && 'pnpm add react-render-insights'}
                        </code>
                      </pre>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-slate-400">2. Configure Babel</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyToClipboard(
                            `{
  "plugins": ["react-render-insights/babel"]
}`,
                            2
                          )}
                        >
                          {copiedStep === 2 ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </Button>
                      </div>
                      <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
                        <code className="text-indigo-300">
{`{
  "plugins": ["react-render-insights/babel"]
}`}
                        </code>
                      </pre>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-slate-400">3. Wrap your application</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyToClipboard(
                            `import { RenderInsights } from 'react-render-insights';

function App() {
  return (
    <RenderInsights>
      <YourApp />
    </RenderInsights>
  );
}`,
                            3
                          )}
                        >
                          {copiedStep === 3 ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </Button>
                      </div>
                      <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
                        <code className="text-indigo-300">
{`import { RenderInsights } from 'react-render-insights';

function App() {
  return (
    <RenderInsights>
      <YourApp />
    </RenderInsights>
  );
}`}
                        </code>
                      </pre>
                    </div>

                    <div className="pt-4 border-t border-slate-800">
                      <p className="text-slate-400 mb-2">4. Open the insights panel</p>
                      <p className="text-sm text-slate-500">
                        Press <kbd className="px-2 py-1 bg-slate-800 rounded border border-slate-700">Ctrl+Shift+D</kbd> or click the floating button to toggle the insights panel
                      </p>
                    </div>
                  </div>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </motion.div>
      </div>
    </section>
  );
}

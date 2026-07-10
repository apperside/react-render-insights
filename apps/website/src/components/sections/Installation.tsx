import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Button } from '../ui/button';
import { SectionHeader } from '../ui/section-header';
import { fadeUpLarge } from '@/lib/motion-presets';
import { Copy, Check } from 'lucide-react';
import { useState } from 'react';
import {
  BABEL_CONFIG_SNIPPET,
  INIT_SNIPPET,
  INSTALL_COMMANDS,
  PACKAGE_MANAGERS,
} from '../../content/installation';

interface CopyableStepProps {
  label: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}

function CopyableStep({ label, code, copied, onCopy }: CopyableStepProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <span className="text-slate-400">{label}</span>
        <Button size="sm" variant="ghost" onClick={onCopy}>
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        </Button>
      </div>
      <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
        <code className="text-indigo-300">{code}</code>
      </pre>
    </div>
  );
}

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
        <SectionHeader
          title="Quick Installation"
          description="Get started in less than 5 minutes. Works with Create React App, Next.js, Vite, and more."
        />

        <motion.div {...fadeUpLarge()}>
          <Tabs defaultValue="npm" className="w-full">
            <TabsList className="grid w-full max-w-md mx-auto grid-cols-3 mb-8 bg-slate-900/50">
              {PACKAGE_MANAGERS.map((manager) => (
                <TabsTrigger
                  key={manager}
                  value={manager}
                  className="data-[state=inactive]:text-slate-400"
                >
                  {manager}
                </TabsTrigger>
              ))}
            </TabsList>

            <Card variant="glass" className="p-8">
              <div className="space-y-6">
                {PACKAGE_MANAGERS.map((manager) => (
                  <TabsContent key={manager} value={manager}>
                    <CopyableStep
                      label="1. Install the package"
                      code={INSTALL_COMMANDS[manager]}
                      copied={copiedStep === 1}
                      onCopy={() => copyToClipboard(INSTALL_COMMANDS[manager], 1)}
                    />
                  </TabsContent>
                ))}

                <CopyableStep
                  label="2. Configure Babel"
                  code={BABEL_CONFIG_SNIPPET}
                  copied={copiedStep === 2}
                  onCopy={() => copyToClipboard(BABEL_CONFIG_SNIPPET, 2)}
                />

                <CopyableStep
                  label="3. Initialize in your app entry"
                  code={INIT_SNIPPET}
                  copied={copiedStep === 3}
                  onCopy={() => copyToClipboard(INIT_SNIPPET, 3)}
                />

                <div className="pt-4 border-t border-slate-800">
                  <p className="text-slate-400 mb-2">4. Open the insights panel</p>
                  <p className="text-sm text-slate-500">
                    Use the floating toolbar to toggle render highlights and open the inspector
                    panel
                  </p>
                </div>
              </div>
            </Card>
          </Tabs>
        </motion.div>
      </div>
    </section>
  );
}

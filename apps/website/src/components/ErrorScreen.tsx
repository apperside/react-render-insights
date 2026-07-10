import { Button } from './ui/button';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorScreenProps {
  error: Error | null;
  onRetry?: () => void;
  onReload: () => void;
}

/**
 * Full-screen error view shared by the ErrorBoundary and the router's
 * defaultErrorComponent so both failure paths look the same.
 */
export function ErrorScreen({ error, onRetry, onReload }: ErrorScreenProps) {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-900/50 border border-slate-800 rounded-2xl p-8 text-center">
        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-8 h-8 text-red-400" />
        </div>

        <h1 className="text-2xl mb-2 text-white">Oops! Something went wrong</h1>

        <p className="text-slate-400 mb-6">
          We encountered an unexpected error. This has been logged and we'll look into it.
        </p>

        {import.meta.env.DEV && error && (
          <div className="mb-6 p-4 bg-slate-950 border border-red-900/30 rounded-lg text-left">
            <p className="text-xs text-red-400 font-mono break-all">{error.toString()}</p>
          </div>
        )}

        <div className="flex gap-3 justify-center">
          {onRetry && (
            <Button onClick={onRetry} variant="outline" className="gap-2">
              <RefreshCw className="w-4 h-4" />
              Try Again
            </Button>
          )}

          <Button
            onClick={onReload}
            className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700"
          >
            Reload Page
          </Button>
        </div>
      </div>
    </div>
  );
}

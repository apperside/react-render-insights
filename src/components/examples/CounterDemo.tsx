import { useState, useRef } from 'react';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { Plus, Minus, RotateCcw, AlertTriangle } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from '@tanstack/react-router';

/**
 * CounterDemo - Demonstrates common rendering issues
 * 
 * Rendering Issues Demonstrated:
 * 1. Unnecessary re-renders of static components
 * 2. Re-rendering expensive components on every state change
 * 3. Creating new objects/arrays in render
 * 4. Inline function creation causing child re-renders
 */

// ❌ ISSUE: This component re-renders every time parent re-renders
// Even though it receives no props or has no state changes
function StaticHeader() {
  console.log('🔴 StaticHeader rendered');
  
  return (
    <div className="text-center mb-8">
      <Badge variant="destructive" className="mb-4">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Rendering Issues Present
      </Badge>
      <h1 className="text-4xl mb-4">Counter Demo</h1>
      <p className="text-slate-400">
        This counter has intentional performance issues. Watch it re-render unnecessarily!
      </p>
    </div>
  );
}

// ❌ ISSUE: This component re-renders even when count doesn't change
// No memoization, always re-renders with parent
function CountDisplay({ count }: { count: number }) {
  console.log('🔴 CountDisplay rendered');
  
  // ❌ ISSUE: Creating new object on every render
  const displayStyle = {
    fontSize: '4rem',
    fontWeight: 'bold',
  };
  
  return (
    <div className="text-center py-12">
      <div style={displayStyle} className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
        {count}
      </div>
      <p className="text-slate-400 mt-4">Current Count</p>
    </div>
  );
}

// ❌ ISSUE: This "expensive" component re-renders on every parent update
// Even though it doesn't use the count value
function ExpensiveStats() {
  console.log('🔴 ExpensiveStats rendered (expensive calculation)');
  
  // Simulate expensive calculation
  const stats = Array.from({ length: 100 }, (_, i) => i * 2);
  const total = stats.reduce((acc, val) => acc + val, 0);
  
  return (
    <Card className="p-6 bg-slate-900/50 border-slate-800">
      <h3 className="text-lg mb-2">Expensive Stats Component</h3>
      <p className="text-slate-400 text-sm">
        This component performs expensive calculations but re-renders unnecessarily.
      </p>
      <div className="mt-4 text-xs text-slate-500">
        Total calculated: {total}
      </div>
    </Card>
  );
}

// ❌ ISSUE: Re-renders on every parent update
function ActionButtons({ 
  onIncrement, 
  onDecrement, 
  onReset 
}: { 
  onIncrement: () => void;
  onDecrement: () => void;
  onReset: () => void;
}) {
  console.log('🔴 ActionButtons rendered');
  
  return (
    <div className="flex gap-3 justify-center">
      <Button
        onClick={onDecrement}
        variant="outline"
        size="lg"
        className="gap-2"
      >
        <Minus className="w-4 h-4" />
        Decrement
      </Button>
      
      <Button
        onClick={onReset}
        variant="outline"
        size="lg"
        className="gap-2"
      >
        <RotateCcw className="w-4 h-4" />
        Reset
      </Button>
      
      <Button
        onClick={onIncrement}
        size="lg"
        className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600"
      >
        <Plus className="w-4 h-4" />
        Increment
      </Button>
    </div>
  );
}

export function CounterDemo() {
  const [count, setCount] = useState(0);
  const renderCountRef = useRef(0);
  
  // Track renders using ref (doesn't cause re-renders)
  renderCountRef.current += 1;
  console.log(`🔴 CounterDemo rendered (render #${renderCountRef.current})`);
  
  // ❌ ISSUE: Creating new functions on every render
  // These cause child components to re-render
  const handleIncrement = () => setCount(c => c + 1);
  const handleDecrement = () => setCount(c => c - 1);
  const handleReset = () => {
    setCount(0);
    renderCountRef.current = 0;
  };
  
  return (
    <div className="min-h-screen bg-slate-950 py-16 px-4">
      <div className="container mx-auto max-w-4xl">
        <Link 
          to="/"
          className="inline-block mb-8 text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          ← Back to Home
        </Link>
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <StaticHeader />
          
          <Card className="p-8 mb-6 bg-slate-900/50 border-slate-800">
            <CountDisplay count={count} />
            <ActionButtons 
              onIncrement={handleIncrement}
              onDecrement={handleDecrement}
              onReset={handleReset}
            />
          </Card>
          
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <ExpensiveStats />
            
            <Card className="p-6 bg-slate-900/50 border-slate-800">
              <h3 className="text-lg mb-2">Render Statistics</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Renders:</span>
                  <span className="text-white">{renderCountRef.current}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Current Count:</span>
                  <span className="text-white">{count}</span>
                </div>
              </div>
            </Card>
          </div>
          
          <Card className="p-6 bg-red-500/10 border-red-500/20">
            <h3 className="text-lg mb-2 text-red-400">Performance Issues in This Demo</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>• <strong>StaticHeader</strong> re-renders on every count change (should be memoized)</li>
              <li>• <strong>CountDisplay</strong> creates new style object on every render</li>
              <li>• <strong>ExpensiveStats</strong> recalculates on every render (should use useMemo)</li>
              <li>• <strong>ActionButtons</strong> re-renders because of new function references</li>
              <li>• All callbacks created inline without useCallback</li>
            </ul>
            <p className="mt-4 text-sm text-slate-400">
              With React Render Insights, you'd see these components flash with color-coded highlights,
              instantly identifying the performance bottlenecks.
            </p>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

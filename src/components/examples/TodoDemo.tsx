import { useState, useRef } from 'react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { Checkbox } from '../ui/checkbox';
import { Trash2, Plus, AlertTriangle, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from '@tanstack/react-router';

/**
 * TodoDemo - Demonstrates list rendering performance issues
 * 
 * Rendering Issues Demonstrated:
 * 1. List items re-rendering when sibling items change
 * 2. Input field causing entire list to re-render
 * 3. No key optimization
 * 4. Inline functions in list items
 * 5. Filter/sort operations on every render
 */

interface Todo {
  id: number;
  text: string;
  completed: boolean;
  createdAt: number;
}

// ❌ ISSUE: This component re-renders when ANY todo in the list changes
// Even if this specific todo hasn't changed
function TodoItem({ 
  todo, 
  onToggle, 
  onDelete 
}: { 
  todo: Todo;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  console.log(`🔴 TodoItem #${todo.id} rendered`);
  
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      className="flex items-center gap-3 p-4 bg-slate-900/50 border border-slate-800 rounded-lg"
    >
      <Checkbox
        checked={todo.completed}
        onCheckedChange={() => onToggle(todo.id)}
      />
      
      <div className="flex-1">
        <p className={`${todo.completed ? 'line-through text-slate-500' : 'text-white'}`}>
          {todo.text}
        </p>
        <p className="text-xs text-slate-600 mt-1">
          ID: {todo.id} • Created: {new Date(todo.createdAt).toLocaleTimeString()}
        </p>
      </div>
      
      {todo.completed && (
        <Badge variant="secondary" className="gap-1">
          <Check className="w-3 h-3" />
          Done
        </Badge>
      )}
      
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onDelete(todo.id)}
        className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
      >
        <Trash2 className="w-4 h-4" />
      </Button>
    </motion.div>
  );
}

// ❌ ISSUE: Re-renders when todos change, even though it's static
function TodoHeader({ totalCount, completedCount }: { totalCount: number; completedCount: number }) {
  console.log('🔴 TodoHeader rendered');
  
  return (
    <div className="text-center mb-8">
      <Badge variant="destructive" className="mb-4">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Rendering Issues Present
      </Badge>
      <h1 className="text-4xl mb-4">Todo List Demo</h1>
      <p className="text-slate-400 mb-2">
        Add, complete, and delete todos. Watch unnecessary re-renders!
      </p>
      <div className="flex gap-4 justify-center text-sm">
        <span className="text-slate-500">Total: {totalCount}</span>
        <span className="text-slate-500">Completed: {completedCount}</span>
        <span className="text-slate-500">Active: {totalCount - completedCount}</span>
      </div>
    </div>
  );
}

// ❌ ISSUE: Re-renders on every keystroke in the input
function TodoStats({ todos }: { todos: Todo[] }) {
  console.log('🔴 TodoStats rendered (calculating stats)');
  
  // ❌ ISSUE: Expensive calculation on every render
  const stats = {
    total: todos.length,
    completed: todos.filter(t => t.completed).length,
    pending: todos.filter(t => !t.completed).length,
    avgLength: todos.length > 0 
      ? Math.round(todos.reduce((acc, t) => acc + t.text.length, 0) / todos.length)
      : 0,
  };
  
  return (
    <Card className="p-6 bg-slate-900/50 border-slate-800">
      <h3 className="text-lg mb-4">Real-time Statistics</h3>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-slate-400">Total Todos</p>
          <p className="text-2xl text-white">{stats.total}</p>
        </div>
        <div>
          <p className="text-slate-400">Completed</p>
          <p className="text-2xl text-green-400">{stats.completed}</p>
        </div>
        <div>
          <p className="text-slate-400">Pending</p>
          <p className="text-2xl text-yellow-400">{stats.pending}</p>
        </div>
        <div>
          <p className="text-slate-400">Avg Length</p>
          <p className="text-2xl text-indigo-400">{stats.avgLength}</p>
        </div>
      </div>
    </Card>
  );
}

export function TodoDemo() {
  const [todos, setTodos] = useState<Todo[]>([
    { id: 1, text: 'Learn React Render Insights', completed: false, createdAt: Date.now() },
    { id: 2, text: 'Optimize component rendering', completed: false, createdAt: Date.now() },
    { id: 3, text: 'Use React.memo wisely', completed: true, createdAt: Date.now() },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const renderCountRef = useRef(0);
  
  renderCountRef.current += 1;
  console.log(`🔴 TodoDemo rendered (render #${renderCountRef.current})`);
  
  // ❌ ISSUE: Filter runs on EVERY render, not memoized
  const filteredTodos = todos.filter(todo => {
    if (filter === 'active') return !todo.completed;
    if (filter === 'completed') return todo.completed;
    return true;
  });
  
  // ❌ ISSUE: New function created on every render
  const handleAddTodo = () => {
    if (inputValue.trim()) {
      setTodos(prev => [...prev, {
        id: Date.now(),
        text: inputValue,
        completed: false,
        createdAt: Date.now(),
      }]);
      setInputValue('');
    }
  };
  
  // ❌ ISSUE: New functions created on every render, passed to children
  const handleToggle = (id: number) => {
    setTodos(prev => prev.map(todo => 
      todo.id === id ? { ...todo, completed: !todo.completed } : todo
    ));
  };
  
  const handleDelete = (id: number) => {
    setTodos(prev => prev.filter(todo => todo.id !== id));
  };
  
  const completedCount = todos.filter(t => t.completed).length;
  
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
          <TodoHeader totalCount={todos.length} completedCount={completedCount} />
          
          <Card className="p-6 mb-6 bg-slate-900/50 border-slate-800">
            <div className="flex gap-3 mb-6">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
                placeholder="Add a new todo..."
                className="flex-1 bg-slate-950 border-slate-700"
              />
              <Button
                onClick={handleAddTodo}
                className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600"
              >
                <Plus className="w-4 h-4" />
                Add
              </Button>
            </div>
            
            <div className="flex gap-2 mb-6">
              <Button
                variant={filter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('all')}
              >
                All ({todos.length})
              </Button>
              <Button
                variant={filter === 'active' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('active')}
              >
                Active ({todos.length - completedCount})
              </Button>
              <Button
                variant={filter === 'completed' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('completed')}
              >
                Completed ({completedCount})
              </Button>
            </div>
            
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {filteredTodos.map(todo => (
                  <TodoItem
                    key={todo.id}
                    todo={todo}
                    onToggle={handleToggle}
                    onDelete={handleDelete}
                  />
                ))}
              </AnimatePresence>
              
              {filteredTodos.length === 0 && (
                <div className="text-center py-12 text-slate-500">
                  No todos to display
                </div>
              )}
            </div>
          </Card>
          
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <TodoStats todos={todos} />
            
            <Card className="p-6 bg-slate-900/50 border-slate-800">
              <h3 className="text-lg mb-4">Render Count</h3>
              <div className="text-center">
                <div className="text-4xl text-white mb-2">{renderCountRef.current}</div>
                <p className="text-slate-400 text-sm">Total component renders</p>
              </div>
            </Card>
          </div>
          
          <Card className="p-6 bg-red-500/10 border-red-500/20">
            <h3 className="text-lg mb-2 text-red-400">Performance Issues in This Demo</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>• <strong>TodoItem</strong> components re-render when sibling todos change</li>
              <li>• <strong>Input changes</strong> cause entire todo list to re-render</li>
              <li>• <strong>Filter operation</strong> runs on every render (not memoized)</li>
              <li>• <strong>TodoStats</strong> recalculates stats on every keystroke</li>
              <li>• <strong>Inline functions</strong> (handleToggle, handleDelete) cause all items to re-render</li>
              <li>• <strong>TodoHeader</strong> re-renders when todos change</li>
            </ul>
            <p className="mt-4 text-sm text-slate-400">
              React Render Insights would highlight each TodoItem with different colors based on why they're rendering,
              making it obvious which optimizations to apply.
            </p>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

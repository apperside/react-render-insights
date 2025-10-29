import { useState, useEffect, useMemo, useCallback } from 'react';
import './App.css';
import { NestedExample } from './NestedExample';
import { PerformanceStressTest } from './PerformanceStressTest';

function Counter() {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('Counter');

  const doubledCount = useMemo(() => count * 2, [count]);

  const handleIncrement = useCallback(() => {
    setCount(c => c + 1);
  }, []);

  useEffect(() => {
    console.log('Count changed:', count);
  }, [count]);

  return (
    <div className="card">
      <h2>{name}</h2>
      <div className="count-display">
        <div>Count: {count}</div>
        <div>Doubled: {doubledCount}</div>
      </div>
      <div className="button-group">
        <button onClick={handleIncrement}>Increment</button>
        <button onClick={() => setCount(count - 1)}>Decrement</button>
        <button onClick={() => setName('Updated Counter')}>Change Name</button>
      </div>
    </div>
  );
}

function TodoList() {
  const [todos, setTodos] = useState<string[]>(['Learn React', 'Build awesome apps']);
  const [inputValue, setInputValue] = useState('');

  const todoCount = useMemo(() => todos.length, [todos]);

  const addTodo = useCallback(() => {
    if (inputValue.trim()) {
      setTodos([...todos, inputValue]);
      setInputValue('');
    }
  }, [inputValue, todos]);

  return (
    <div className="card">
      <h2>Todo List ({todoCount})</h2>
      <div className="input-group">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && addTodo()}
          placeholder="Add a todo..."
        />
        <button onClick={addTodo}>Add</button>
      </div>
      <ul className="todo-list">
        {todos.map((todo, idx) => (
          <li key={idx}>
            {todo}
            <button onClick={() => setTodos(todos.filter((_, i) => i !== idx))}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function App() {
  // Load checkbox states from localStorage, with defaults
  const [showCounter, setShowCounter] = useState(() => {
    const saved = localStorage.getItem('rri-show-counter');
    return saved !== null ? saved === 'true' : true;
  });
  const [showTodos, setShowTodos] = useState(() => {
    const saved = localStorage.getItem('rri-show-todos');
    return saved !== null ? saved === 'true' : true;
  });
  const [showNested, setShowNested] = useState(() => {
    const saved = localStorage.getItem('rri-show-nested');
    return saved === 'true';
  });
  const [showStressTest, setShowStressTest] = useState(() => {
    const saved = localStorage.getItem('rri-show-stress-test');
    return saved === 'true';
  });

  // Save checkbox states to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('rri-show-counter', String(showCounter));
  }, [showCounter]);

  useEffect(() => {
    localStorage.setItem('rri-show-todos', String(showTodos));
  }, [showTodos]);

  useEffect(() => {
    localStorage.setItem('rri-show-nested', String(showNested));
  }, [showNested]);

  useEffect(() => {
    localStorage.setItem('rri-show-stress-test', String(showStressTest));
  }, [showStressTest]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>🔍 React Render Insights Demo</h1>
        <p>Interact with the components below!</p>
        <div className="toggle-group">
          <label style={{ fontWeight: showNested ? 'bold' : 'normal' }}>
            <input
              type="checkbox"
              checked={showNested}
              onChange={(e) => {
                const checked = e.target.checked;
                setShowNested(checked);
                if (checked) {
                  setShowCounter(false);
                  setShowTodos(false);
                  setShowStressTest(false);
                }
              }}
            />
            Show Nested Example (Advanced)
          </label>
          <label style={{ fontWeight: showStressTest ? 'bold' : 'normal' }}>
            <input
              type="checkbox"
              checked={showStressTest}
              onChange={(e) => {
                const checked = e.target.checked;
                setShowStressTest(checked);
                if (checked) {
                  setShowCounter(false);
                  setShowTodos(false);
                  setShowNested(false);
                }
              }}
            />
            Show Performance Stress Test 🚀
          </label>
          {!showNested && !showStressTest && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={showCounter}
                  onChange={(e) => setShowCounter(e.target.checked)}
                />
                Show Counter
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={showTodos}
                  onChange={(e) => setShowTodos(e.target.checked)}
                />
                Show Todos
              </label>
            </>
          )}
        </div>
      </header>

      <main className="app-main">
        {showStressTest ? (
          <PerformanceStressTest />
        ) : showNested ? (
          <NestedExample />
        ) : (
          <>
            {showCounter && <Counter />}
            {showTodos && <TodoList />}
          </>
        )}
      </main>

      <footer className="app-footer">
        <p>
          {showStressTest ? (
            <>
              🚀 Performance Stress Test - High-frequency renders demo<br/>
              ⚡ Tests 20+ components updating simultaneously<br/>
              🎯 Demonstrates UI batching and render tracking performance
            </>
          ) : showNested ? (
            <>
              🎯 Nested Components Demo - Shows render propagation<br/>
              🔄 Click control panel buttons to trigger specific renders<br/>
              👁️ Watch how renders cascade through the component tree
            </>
          ) : (
            <>
              👁️ Working demo with Counter and TodoList<br/>
              🔬 For full debugging features, add core library files<br/>
              📖 See conversation for complete source code
            </>
          )}
        </p>
      </footer>
    </div>
  );
}

export default App;

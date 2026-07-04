// @vitest-environment node

import { describe, it, expect } from 'vitest';
import * as babel from '@babel/core';
import plugin from '../index';

/**
 * Helper to transform code with the plugin
 */
function transform(code: string, filename = 'test.tsx'): string {
  const result = babel.transformSync(code, {
    plugins: [plugin],
    filename,
    parserOpts: {
      plugins: ['jsx'],
    },
  });
  return result!.code!;
}

/**
 * Helper to check if transformed code contains a specific pattern
 */
function hasPattern(code: string, pattern: string): boolean {
  return code.includes(pattern);
}

describe('react-render-insights babel plugin', () => {
  describe('hook detection', () => {
    it('detects useState hook', () => {
      const code = `
        function Counter() {
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerHook')).toBe(true);
      expect(hasPattern(result, '"count"')).toBe(true);
      expect(hasPattern(result, '"useState"')).toBe(true);
    });

    it('detects useEffect hook (hooks without variable assignment are not tracked)', () => {
      // useEffect without variable assignment - no name to extract
      // The plugin only tracks hooks that are assigned to a variable
      const code = `
        function Component() {
          useEffect(() => {
            console.log('effect');
          }, []);
          return <div>Hello</div>;
        }
      `;
      const result = transform(code);
      // useEffect without assignment is not registered (no variable name to extract)
      // The component is still registered
      expect(hasPattern(result, 'registerComponent')).toBe(true);
    });

    it('detects useLayoutEffect hook', () => {
      const code = `
        function Component() {
          useLayoutEffect(() => {
            console.log('layout effect');
          }, []);
          return <div>Hello</div>;
        }
      `;
      const result = transform(code);
      // Layout effect without assignment - same behavior as useEffect
      expect(hasPattern(result, 'registerComponent')).toBe(true);
    });

    it('detects useMemo hook', () => {
      const code = `
        function Component() {
          const memoized = useMemo(() => expensiveCalc(), [dep]);
          return <div>{memoized}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"memoized"')).toBe(true);
      expect(hasPattern(result, '"useMemo"')).toBe(true);
    });

    it('detects useCallback hook', () => {
      const code = `
        function Component() {
          const handleClick = useCallback(() => {}, []);
          return <button onClick={handleClick}>Click</button>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"handleClick"')).toBe(true);
      expect(hasPattern(result, '"useCallback"')).toBe(true);
    });

    it('detects useRef hook', () => {
      const code = `
        function Component() {
          const inputRef = useRef(null);
          return <input ref={inputRef} />;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"inputRef"')).toBe(true);
      expect(hasPattern(result, '"useRef"')).toBe(true);
    });

    it('detects useContext hook', () => {
      const code = `
        function Component() {
          const { theme } = useContext(ThemeContext);
          return <div className={theme}>Hello</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"theme"')).toBe(true);
      expect(hasPattern(result, '"useContext"')).toBe(true);
    });

    it('detects useReducer hook', () => {
      const code = `
        function Component() {
          const [state, dispatch] = useReducer(reducer, initialState);
          return <div>{state.count}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"state"')).toBe(true);
      expect(hasPattern(result, '"useReducer"')).toBe(true);
    });

    it('detects React.useState syntax', () => {
      const code = `
        function Counter() {
          const [count, setCount] = React.useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerHook')).toBe(true);
      expect(hasPattern(result, '"count"')).toBe(true);
    });
  });

  describe('variable name extraction', () => {
    it('extracts name from array destructuring', () => {
      const code = `
        function Counter() {
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"count"')).toBe(true);
    });

    it('extracts name from simple assignment', () => {
      const code = `
        function Component() {
          const memoValue = useMemo(() => compute(), []);
          return <div>{memoValue}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"memoValue"')).toBe(true);
    });

    it('extracts name from object destructuring', () => {
      const code = `
        function Component() {
          const { value } = useContext(MyContext);
          return <div>{value}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"value"')).toBe(true);
    });

    it('handles multiple hooks in same component', () => {
      const code = `
        function Component() {
          const [count, setCount] = useState(0);
          const [name, setName] = useState('');
          const memoized = useMemo(() => count * 2, [count]);
          return <div>{count} {name} {memoized}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"count"')).toBe(true);
      expect(hasPattern(result, '"name"')).toBe(true);
      expect(hasPattern(result, '"memoized"')).toBe(true);
    });
  });

  describe('component detection', () => {
    it('detects function declaration components', () => {
      const code = `
        function MyComponent() {
          const [value, setValue] = useState(0);
          return <div>{value}</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"MyComponent"')).toBe(true);
    });

    it('detects arrow function components', () => {
      const code = `
        const MyComponent = () => {
          const [value, setValue] = useState(0);
          return <div>{value}</div>;
        };
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"MyComponent"')).toBe(true);
    });

    it('detects function expression components', () => {
      const code = `
        const MyComponent = function() {
          const [value, setValue] = useState(0);
          return <div>{value}</div>;
        };
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"MyComponent"')).toBe(true);
    });

    it('ignores lowercase functions (not components)', () => {
      const code = `
        function helper() {
          return { count: 1 };
        }
      `;
      const result = transform(code);
      // Should not register as component (no JSX return)
      expect(hasPattern(result, 'registerComponent')).toBe(false);
    });

    it('detects implicit arrow return with JSX', () => {
      const code = `
        const Greeting = () => <div>Hello</div>;
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"Greeting"')).toBe(true);
    });

    it('detects conditional JSX returns', () => {
      const code = `
        const Status = () => isLoading ? <span>Loading...</span> : <span>Done</span>;
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"Status"')).toBe(true);
    });

    it('detects logical AND JSX returns', () => {
      const code = `
        const ConditionalContent = () => showContent && <div>Content</div>;
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"ConditionalContent"')).toBe(true);
    });

    it('detects components with conditional returns in block body', () => {
      const code = `
        function Loader({ isLoading }) {
          if (isLoading) return <span>Loading...</span>;
          return <div>Loaded</div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      expect(hasPattern(result, '"Loader"')).toBe(true);
    });
  });

  describe('source location tracking', () => {
    it('includes filename in registration', () => {
      const code = `
        function Counter() {
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code, '/src/components/Counter.tsx');
      expect(hasPattern(result, '/src/components/Counter.tsx')).toBe(true);
    });

    it('includes line number in hook registration', () => {
      const code = `function Counter() {
  const [count, setCount] = useState(0);
  return <div>{count}</div>;
}`;
      const result = transform(code);
      // Line number should be numeric literal in the output
      expect(result).toMatch(/registerHook.*\d+/);
    });
  });

  describe('injection placement', () => {
    it('injects registerHook after hook declaration', () => {
      const code = `
        function Counter() {
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      const lines = result.split('\n');
      const useStateLine = lines.findIndex((l) => l.includes('useState'));
      const registerLine = lines.findIndex((l) => l.includes('registerHook'));
      expect(registerLine).toBeGreaterThan(useStateLine);
    });

    it('injects registerComponent at program start', () => {
      const code = `
        function Counter() {
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      const lines = result.split('\n');
      const registerCompLine = lines.findIndex((l) => l.includes('registerComponent'));
      const functionLine = lines.findIndex((l) => l.includes('function Counter'));
      expect(registerCompLine).toBeLessThan(functionLine);
    });
  });

  describe('edge cases', () => {
    it('handles hooks without variable assignment', () => {
      const code = `
        function Component() {
          useEffect(() => {
            console.log('mounted');
          }, []);
          return <div>Hello</div>;
        }
      `;
      // Should not crash, but may not register name for unassigned hooks
      const result = transform(code);
      expect(result).toBeDefined();
    });

    it('handles components with no hooks', () => {
      const code = `
        function StaticComponent() {
          return <div>Hello World</div>;
        }
      `;
      const result = transform(code);
      // Component should still be registered
      expect(hasPattern(result, 'registerComponent')).toBe(true);
      // But no hook registration
      expect(hasPattern(result, 'registerHook')).toBe(false);
    });

    it('handles nested components', () => {
      const code = `
        function Parent() {
          const [parentState, setParentState] = useState(0);

          function Child() {
            const [childState, setChildState] = useState(1);
            return <span>{childState}</span>;
          }

          return <div><Child /></div>;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"parentState"')).toBe(true);
      expect(hasPattern(result, '"childState"')).toBe(true);
    });
  });

  describe('modern and custom hooks', () => {
    it('tracks React 18 hooks at the correct indices', () => {
      const code = `
        function Counter() {
          const id = useId();
          const [count, setCount] = useState(0);
          return <div id={id}>{count}</div>;
        }
      `;
      const result = transform(code);
      const registerCalls = result.match(/registerHook\([^)]*\)/g);
      expect(registerCalls).toHaveLength(2);
      expect(registerCalls![0]).toContain('"id", "useId", 0,');
      expect(registerCalls![1]).toContain('"count", "useState", 1,');
    });

    it('tracks useTransition (React 18)', () => {
      const code = `
        function App() {
          const [isPending, startTransition] = useTransition();
          return <div />;
        }
      `;
      const result = transform(code);
      expect(hasPattern(result, '"useTransition"')).toBe(true);
    });

    it('tracks custom hooks so built-in hook indices do not drift', () => {
      const code = `
        function MyComponent() {
          const data = useMyCustomHook();
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      const registerCalls = result.match(/registerHook\([^)]*\)/g);
      expect(registerCalls).toHaveLength(2);
      expect(registerCalls![0]).toContain('"data", "useMyCustomHook", 0,');
      expect(registerCalls![1]).toContain('"count", "useState", 1,');
    });
  });

  describe('component attribution', () => {
    it('does not attribute hooks in module-level custom hooks to the previous component', () => {
      const code = `
        function Profile() {
          const [user, setUser] = useState(null);
          return <div>{user}</div>;
        }

        function useWindowSize() {
          const [size, setSize] = useState(0);
          return size;
        }
      `;
      const result = transform(code);
      const registerCalls = result.match(/registerHook\([^)]*\)/g);
      expect(registerCalls).toHaveLength(1);
      expect(registerCalls![0]).toContain('"user", "useState", 0, "Profile"');
    });

    it('attributes hooks to the enclosing component, restoring the parent after nested components', () => {
      const code = `
        function Parent() {
          const [a, setA] = useState(0);

          function Child() {
            const [b, setB] = useState(1);
            return <span>{b}</span>;
          }

          const [c, setC] = useState(2);
          return <div><Child /></div>;
        }
      `;
      const result = transform(code);
      const calls = result.match(/registerHook\([^)]*\)/g);
      expect(calls).toHaveLength(3);
      expect(calls![0]).toContain('"a", "useState", 0, "Parent"');
      expect(calls![1]).toContain('"b", "useState", 0, "Child"');
      expect(calls![2]).toContain('"c", "useState", 1, "Parent"');
    });
  });

  describe('emitted runtime references', () => {
    it('registers a prop once per component/prop pair regardless of JSX usage count', () => {
      const code = `
        function App() {
          return (
            <div>
              <Card title="a" />
              <Card title="b" />
              <Card title="c" />
            </div>
          );
        }
      `;
      const result = transform(code);
      const propCalls = result.match(/registerProp\([^)]*\)/g);
      expect(propCalls).toHaveLength(1);
    });

    it('emits globalThis (not window) so transformed modules are SSR-safe', () => {
      const code = `
        function Counter() {
          const [count, setCount] = useState(0);
          return <div>{count}</div>;
        }
      `;
      const result = transform(code);
      expect(result).toContain('globalThis[Symbol.for("react-render-insights")]');
      expect(result).not.toContain('window[Symbol.for');
    });
  });
});

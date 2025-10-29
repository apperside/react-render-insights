# Demo Pages Documentation

## Overview

Three interactive demo pages showcasing common React rendering performance issues. These demos are intentionally built with anti-patterns to demonstrate what React Render Insights would help you identify and fix.

## Demo Pages

### 1. Counter Demo (`/examples/counter`)

**Route:** `#/examples/counter`

**Purpose:** Demonstrates basic rendering issues in a simple counter application.

**Intentional Performance Issues:**

1. **StaticHeader Component**
   - Re-renders on every count change
   - Should be wrapped in `React.memo()`
   - Shows unnecessary re-renders of static content

2. **CountDisplay Component**
   - Creates new style object on every render
   - Should use static object or CSS classes
   - Demonstrates object creation anti-pattern

3. **ExpensiveStats Component**
   - Performs expensive calculations on every render
   - Should use `useMemo()` to cache calculations
   - Re-renders even though it doesn't use count value

4. **ActionButtons Component**
   - Re-renders when parent updates
   - Receives new function references on every render
   - Should be memoized with callbacks wrapped in `useCallback()`

**What Users Learn:**
- How unnecessary re-renders cascade through components
- Impact of inline function creation
- When to use React.memo and useMemo

**Performance Impact:**
- Every increment/decrement triggers 5+ component renders
- Only 1-2 renders are actually necessary

---

### 2. Todo List Demo (`/examples/todo`)

**Route:** `#/examples/todo`

**Purpose:** Demonstrates list rendering and state management issues.

**Intentional Performance Issues:**

1. **TodoItem Components**
   - All items re-render when ANY todo changes
   - Should be wrapped in `React.memo()` with proper comparison
   - Demonstrates sibling re-render problem

2. **Input Field Changes**
   - Typing in input causes entire todo list to re-render
   - Should separate input state or use debouncing
   - Shows state colocation issue

3. **Filter Operation**
   - Runs on every render, not memoized
   - Should use `useMemo()` to cache filtered results
   - Demonstrates expensive operation anti-pattern

4. **TodoStats Component**
   - Recalculates statistics on every keystroke
   - Should use `useMemo()` with todos dependency
   - Shows unnecessary expensive calculations

5. **Inline Functions**
   - `handleToggle` and `handleDelete` recreated on every render
   - Should use `useCallback()` to stabilize references
   - Prevents child memoization from working

6. **TodoHeader**
   - Re-renders when todos change despite being mostly static
   - Should be memoized
   - Demonstrates prop change cascade

**What Users Learn:**
- List rendering optimization strategies
- When and how to memoize array operations
- Impact of prop drilling and function references

**Performance Impact:**
- Adding one todo can trigger 20+ component renders
- Typing in input field triggers full list re-render
- Should be < 5 renders per interaction

---

### 3. Complex Dashboard Demo (`/examples/complex`)

**Route:** `#/examples/complex`

**Purpose:** Demonstrates complex nested component architecture with multiple performance issues.

**Intentional Performance Issues:**

1. **Deep Component Tree**
   - Changes at top cascade through entire tree
   - No memoization boundaries
   - Shows component hierarchy impact

2. **DashboardHeader**
   - Re-renders on every data update
   - Should be memoized since it rarely changes
   - Demonstrates static component re-renders

3. **MetricCard Components** (4 instances)
   - All re-render when any single metric changes
   - Should be memoized with individual props
   - Expensive number formatting on every render

4. **TrendChart**
   - Performs expensive SVG path calculations on every render
   - Should use `useMemo()` for chart calculations
   - Re-renders on unrelated state changes

5. **UserList**
   - Sorts users on every render (expensive)
   - Should use `useMemo()` to cache sorted array
   - All UserListItem components re-render on selection

6. **UserListItem Components**
   - Re-render when sibling users change
   - Should be wrapped in `React.memo()`
   - Shows list item optimization need

7. **SettingsPanel**
   - Re-renders when dashboard data changes
   - Should be memoized (settings unrelated to data)
   - Demonstrates unrelated state causing renders

8. **useEffect Auto-Refresh**
   - Triggers multiple state updates
   - Dependencies change frequently
   - Can cause render loops

9. **Multiple Inline Functions**
   - New functions created on every render
   - Prevents all child memoization
   - Should use `useCallback()` throughout

**What Users Learn:**
- Managing complex state in large applications
- Strategic placement of memoization boundaries
- Impact of useEffect dependencies
- Separating unrelated state

**Performance Impact:**
- Single metric update triggers 30+ component renders
- Auto-refresh can trigger 50+ renders
- Should be < 10 renders per update

---

## Technical Implementation

### Performance Optimizations

All demo pages use:
- ✅ **Lazy loading** via TanStack Router
- ✅ **Code splitting** - separate bundles per demo
- ✅ **Hash routing** - works in Figma iframe
- ✅ **Motion animations** - smooth transitions
- ✅ **Console logging** - visible render tracking

### Console Logging

Each component logs when it renders:
```typescript
console.log('🔴 ComponentName rendered');
```

Users can open DevTools console to see:
- Which components render
- How often they render
- Render cascades and patterns

### Visual Feedback

Each demo includes:
- **Render counter** - Total component renders
- **Issue callout** - Red card listing problems
- **Statistics** - Real-time metrics
- **Back navigation** - Return to home

## How React Render Insights Would Help

With React Render Insights installed, users would see:

### Color-Coded Highlights

- 🔴 **Red flash** - Component re-rendered due to state change
- 🔵 **Teal flash** - Component re-rendered due to prop change  
- 🟡 **Yellow flash** - Component re-rendered due to internal state
- 🟢 **Green flash** - Component re-rendered because parent re-rendered

### Real Hook Names

Instead of:
```
Hook 0: 5
Hook 1: false
Hook 2: []
```

Users see:
```
count: 5
autoRefresh: false
todos: []
```

### Click-to-IDE

Click any component to:
- Jump to source code in IDE
- See exact file and line number
- Quickly fix the issue

## File Structure

```
/routes/examples/
  counter.lazy.tsx       → Counter demo route
  todo.lazy.tsx          → Todo demo route
  complex.lazy.tsx       → Complex demo route

/components/examples/
  CounterDemo.tsx        → Counter implementation
  TodoDemo.tsx           → Todo implementation
  ComplexDemo.tsx        → Complex implementation

/components/sections/
  DemoShowcase.tsx       → Demo cards on homepage
```

## Navigation

Users can access demos via:
1. **Hero CTA** - "Try Live Demo" button → Counter
2. **Demo Showcase Section** - 3 cards with descriptions
3. **Direct URLs**:
   - `#/examples/counter`
   - `#/examples/todo`
   - `#/examples/complex`

Each demo has "Back to Home" link in top-left.

## Bundle Impact

Each demo is lazy-loaded:
- **CounterDemo.tsx**: ~8KB
- **TodoDemo.tsx**: ~12KB  
- **ComplexDemo.tsx**: ~15KB

Total demos: ~35KB (only loaded when user navigates to them)

## Best Practices Demonstrated

### What NOT to Do ❌

1. Creating objects/arrays in render
2. Defining functions in render without useCallback
3. No memoization on expensive calculations
4. No memoization on list items
5. Poor state colocation
6. Prop drilling without memo boundaries
7. useEffect with frequently changing dependencies

### What TO Do ✅

1. Use React.memo for static/stable components
2. Use useMemo for expensive calculations
3. Use useCallback for function props
4. Separate unrelated state
5. Memoize list items
6. Consider component composition
7. Profile before optimizing

## Educational Value

These demos serve multiple purposes:

1. **Show the Problem** - Users see real performance issues
2. **Explain the Cause** - Red cards list each issue
3. **Demonstrate the Solution** - React Render Insights would highlight these
4. **Provide Learning** - Users understand React rendering

Perfect for:
- Developers learning React performance
- Teams evaluating React Render Insights
- Performance workshops/training
- Bug reproduction

## Future Enhancements

Potential additions:
- [ ] "Fixed" version toggle to compare
- [ ] Performance metrics (actual timing)
- [ ] Flamegraph visualization
- [ ] More complex examples (forms, modals, etc.)
- [ ] Video recordings showing React Render Insights in action
- [ ] Interactive tutorials with hints

---

**Last Updated:** October 28, 2025  
**Status:** ✅ All demos implemented  
**Performance:** Fully optimized with lazy loading

import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
    return (_jsxs("div", { className: "card", children: [_jsx("h2", { children: name }), _jsxs("div", { className: "count-display", children: [_jsxs("div", { children: ["Count: ", count] }), _jsxs("div", { children: ["Doubled: ", doubledCount] })] }), _jsxs("div", { className: "button-group", children: [_jsx("button", { onClick: handleIncrement, children: "Increment" }), _jsx("button", { onClick: () => setCount(count - 1), children: "Decrement" }), _jsx("button", { onClick: () => setName('Updated Counter'), children: "Change Name" })] })] }));
}
function TodoList() {
    const [todos, setTodos] = useState(['Learn React', 'Build awesome apps']);
    const [inputValue, setInputValue] = useState('');
    const todoCount = useMemo(() => todos.length, [todos]);
    const addTodo = useCallback(() => {
        if (inputValue.trim()) {
            setTodos([...todos, inputValue]);
            setInputValue('');
        }
    }, [inputValue, todos]);
    return (_jsxs("div", { className: "card", children: [_jsxs("h2", { children: ["Todo List (", todoCount, ")"] }), _jsxs("div", { className: "input-group", children: [_jsx("input", { type: "text", value: inputValue, onChange: (e) => setInputValue(e.target.value), onKeyPress: (e) => e.key === 'Enter' && addTodo(), placeholder: "Add a todo..." }), _jsx("button", { onClick: addTodo, children: "Add" })] }), _jsx("ul", { className: "todo-list", children: todos.map((todo, idx) => (_jsxs("li", { children: [todo, _jsx("button", { onClick: () => setTodos(todos.filter((_, i) => i !== idx)), children: "\u00D7" })] }, idx))) })] }));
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
    return (_jsxs("div", { className: "app", children: [_jsxs("header", { className: "app-header", children: [_jsx("h1", { children: "\uD83D\uDD0D React Render Insights Demo" }), _jsx("p", { children: "Interact with the components below!" }), _jsxs("div", { className: "toggle-group", children: [_jsxs("label", { style: { fontWeight: showNested ? 'bold' : 'normal' }, children: [_jsx("input", { type: "checkbox", checked: showNested, onChange: (e) => {
                                            const checked = e.target.checked;
                                            setShowNested(checked);
                                            if (checked) {
                                                setShowCounter(false);
                                                setShowTodos(false);
                                                setShowStressTest(false);
                                            }
                                        } }), "Show Nested Example (Advanced)"] }), _jsxs("label", { style: { fontWeight: showStressTest ? 'bold' : 'normal' }, children: [_jsx("input", { type: "checkbox", checked: showStressTest, onChange: (e) => {
                                            const checked = e.target.checked;
                                            setShowStressTest(checked);
                                            if (checked) {
                                                setShowCounter(false);
                                                setShowTodos(false);
                                                setShowNested(false);
                                            }
                                        } }), "Show Performance Stress Test \uD83D\uDE80"] }), !showNested && !showStressTest && (_jsxs(_Fragment, { children: [_jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: showCounter, onChange: (e) => setShowCounter(e.target.checked) }), "Show Counter"] }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: showTodos, onChange: (e) => setShowTodos(e.target.checked) }), "Show Todos"] })] }))] })] }), _jsx("main", { className: "app-main", children: showStressTest ? (_jsx(PerformanceStressTest, {})) : showNested ? (_jsx(NestedExample, {})) : (_jsxs(_Fragment, { children: [showCounter && _jsx(Counter, {}), showTodos && _jsx(TodoList, {})] })) }), _jsx("footer", { className: "app-footer", children: _jsx("p", { children: showStressTest ? (_jsxs(_Fragment, { children: ["\uD83D\uDE80 Performance Stress Test - High-frequency renders demo", _jsx("br", {}), "\u26A1 Tests 20+ components updating simultaneously", _jsx("br", {}), "\uD83C\uDFAF Demonstrates UI batching and render tracking performance"] })) : showNested ? (_jsxs(_Fragment, { children: ["\uD83C\uDFAF Nested Components Demo - Shows render propagation", _jsx("br", {}), "\uD83D\uDD04 Click control panel buttons to trigger specific renders", _jsx("br", {}), "\uD83D\uDC41\uFE0F Watch how renders cascade through the component tree"] })) : (_jsxs(_Fragment, { children: ["\uD83D\uDC41\uFE0F Working demo with Counter and TodoList", _jsx("br", {}), "\uD83D\uDD2C For full debugging features, add core library files", _jsx("br", {}), "\uD83D\uDCD6 See conversation for complete source code"] })) }) })] }));
}
export default App;

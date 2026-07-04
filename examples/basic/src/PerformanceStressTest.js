import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
// Individual Stock Item Component
const StockItem = ({ stock }) => {
    const isPositive = stock.change >= 0;
    return (_jsxs("div", { style: {
            padding: '12px',
            background: isPositive ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${isPositive ? '#86efac' : '#fca5a5'}`,
            borderRadius: '6px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
        }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 'bold', fontSize: '14px' }, children: stock.symbol }), _jsx("div", { style: { fontSize: '11px', color: '#64748b' }, children: stock.lastUpdate.toLocaleTimeString() })] }), _jsxs("div", { style: { textAlign: 'right' }, children: [_jsxs("div", { style: { fontSize: '16px', fontWeight: '600' }, children: ["$", stock.price.toFixed(2)] }), _jsxs("div", { style: {
                            fontSize: '12px',
                            fontWeight: '600',
                            color: isPositive ? '#16a34a' : '#dc2626'
                        }, children: [isPositive ? '+' : '', stock.change.toFixed(2), "%"] })] })] }));
};
// Stock Ticker Component - manages multiple stocks
const StockTicker = ({ isActive }) => {
    const [stocks, setStocks] = useState([
        { symbol: 'AAPL', price: 178.50, change: 0, lastUpdate: new Date() },
        { symbol: 'GOOGL', price: 142.30, change: 0, lastUpdate: new Date() },
        { symbol: 'MSFT', price: 412.20, change: 0, lastUpdate: new Date() },
        { symbol: 'AMZN', price: 178.90, change: 0, lastUpdate: new Date() },
        { symbol: 'TSLA', price: 242.80, change: 0, lastUpdate: new Date() },
        { symbol: 'META', price: 521.40, change: 0, lastUpdate: new Date() },
        { symbol: 'NVDA', price: 875.30, change: 0, lastUpdate: new Date() },
        { symbol: 'AMD', price: 168.70, change: 0, lastUpdate: new Date() },
    ]);
    useEffect(() => {
        if (!isActive)
            return;
        const intervals = stocks.map((_, index) => {
            // Each stock updates at different intervals (100-500ms)
            const interval = 100 + (index * 50);
            return setInterval(() => {
                setStocks(prevStocks => {
                    const newStocks = [...prevStocks];
                    const stock = { ...newStocks[index] };
                    // Random price change between -2% and +2%
                    const changePercent = (Math.random() - 0.5) * 4;
                    const priceChange = stock.price * (changePercent / 100);
                    stock.price = Math.max(1, stock.price + priceChange);
                    stock.change = changePercent;
                    stock.lastUpdate = new Date();
                    newStocks[index] = stock;
                    return newStocks;
                });
            }, interval);
        });
        return () => intervals.forEach(clearInterval);
    }, [isActive, stocks.length]);
    return (_jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsx("h3", { children: "\uD83D\uDCC8 Live Stock Ticker" }), _jsx("span", { style: { fontSize: '12px', color: '#64748b' }, children: isActive ? '🟢 Live' : '🔴 Paused' })] }), _jsx("div", { className: "card-body", children: _jsx("div", { style: {
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                        gap: '12px'
                    }, children: stocks.map(stock => (_jsx(StockItem, { stock: stock }, stock.symbol))) }) })] }));
};
// Live Counter Component
const LiveCounter = ({ label, interval, isActive }) => {
    const [count, setCount] = useState(0);
    const [lastUpdate, setLastUpdate] = useState(new Date());
    useEffect(() => {
        if (!isActive)
            return;
        const timer = setInterval(() => {
            setCount(c => c + 1);
            setLastUpdate(new Date());
        }, interval);
        return () => clearInterval(timer);
    }, [isActive, interval]);
    const updatesPerSecond = useMemo(() => {
        return (1000 / interval).toFixed(2);
    }, [interval]);
    return (_jsxs("div", { style: {
            padding: '16px',
            background: isActive ? '#eff6ff' : '#f8fafc',
            border: `2px solid ${isActive ? '#3b82f6' : '#e2e8f0'}`,
            borderRadius: '8px',
            textAlign: 'center'
        }, children: [_jsx("div", { style: { fontSize: '12px', color: '#64748b', marginBottom: '4px' }, children: label }), _jsx("div", { style: { fontSize: '32px', fontWeight: 'bold', color: '#1e293b' }, children: count }), _jsxs("div", { style: { fontSize: '11px', color: '#64748b', marginTop: '4px' }, children: [updatesPerSecond, " updates/sec"] }), _jsx("div", { style: { fontSize: '10px', color: '#94a3b8', marginTop: '2px' }, children: lastUpdate.toLocaleTimeString() })] }));
};
// Counter Bank Component
const CounterBank = ({ isActive }) => {
    return (_jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsx("h3", { children: "\u23F1\uFE0F Multi-Speed Counters" }), _jsx("span", { style: { fontSize: '12px', color: '#64748b' }, children: isActive ? '🟢 Running' : '🔴 Stopped' })] }), _jsx("div", { className: "card-body", children: _jsxs("div", { style: {
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                        gap: '12px'
                    }, children: [_jsx(LiveCounter, { label: "Ultra Fast", interval: 100, isActive: isActive }), _jsx(LiveCounter, { label: "Fast", interval: 250, isActive: isActive }), _jsx(LiveCounter, { label: "Medium", interval: 500, isActive: isActive }), _jsx(LiveCounter, { label: "Slow", interval: 1000, isActive: isActive }), _jsx(LiveCounter, { label: "Very Slow", interval: 2000, isActive: isActive })] }) })] }));
};
// Chart Bar Component
const ChartBar = ({ label, value, maxValue }) => {
    const percentage = (value / maxValue) * 100;
    // Color based on value
    const getColor = () => {
        if (percentage > 80)
            return '#dc2626';
        if (percentage > 60)
            return '#f59e0b';
        if (percentage > 40)
            return '#3b82f6';
        return '#10b981';
    };
    return (_jsxs("div", { style: { textAlign: 'center' }, children: [_jsxs("div", { style: {
                    height: '120px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center'
                }, children: [_jsx("div", { style: {
                            fontSize: '12px',
                            fontWeight: 'bold',
                            marginBottom: '4px',
                            color: '#1e293b'
                        }, children: value }), _jsx("div", { style: {
                            width: '40px',
                            height: `${percentage}%`,
                            background: getColor(),
                            borderRadius: '4px 4px 0 0',
                            transition: 'height 0.3s ease, background 0.3s ease'
                        } })] }), _jsx("div", { style: { fontSize: '11px', color: '#64748b', marginTop: '8px' }, children: label })] }));
};
// Animated Chart Component
const AnimatedChart = ({ isActive }) => {
    const [metrics, setMetrics] = useState([45, 78, 52, 88, 34, 91, 67, 43]);
    const maxValue = 100;
    useEffect(() => {
        if (!isActive)
            return;
        const interval = setInterval(() => {
            setMetrics(prev => prev.map(() => Math.floor(Math.random() * maxValue)));
        }, 200);
        return () => clearInterval(interval);
    }, [isActive]);
    return (_jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsx("h3", { children: "\uD83D\uDCCA Live Metrics Chart" }), _jsx("span", { style: { fontSize: '12px', color: '#64748b' }, children: isActive ? '🟢 Updating' : '🔴 Frozen' })] }), _jsx("div", { className: "card-body", children: _jsx("div", { style: {
                        display: 'flex',
                        justifyContent: 'space-around',
                        alignItems: 'flex-end',
                        padding: '20px',
                        background: '#f8fafc',
                        borderRadius: '8px'
                    }, children: metrics.map((value, index) => (_jsx(ChartBar, { label: `M${index + 1}`, value: value, maxValue: maxValue }, index))) }) })] }));
};
// Performance Metrics Display
const PerformanceMetrics = ({ isActive, activeTimers }) => {
    const [fps, setFps] = useState(0);
    const frameCount = useRef(0);
    const lastTime = useRef(Date.now());
    useEffect(() => {
        if (!isActive) {
            setFps(0);
            return;
        }
        const measureFps = () => {
            frameCount.current++;
            const now = Date.now();
            const elapsed = now - lastTime.current;
            if (elapsed >= 1000) {
                setFps(Math.round((frameCount.current * 1000) / elapsed));
                frameCount.current = 0;
                lastTime.current = now;
            }
            requestAnimationFrame(measureFps);
        };
        const rafId = requestAnimationFrame(measureFps);
        return () => cancelAnimationFrame(rafId);
    }, [isActive]);
    return (_jsxs("div", { className: "card", children: [_jsx("div", { className: "card-header", children: _jsx("h3", { children: "\uD83D\uDCCA Performance Metrics" }) }), _jsx("div", { className: "card-body", children: _jsxs("div", { style: {
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '16px'
                    }, children: [_jsxs("div", { style: { textAlign: 'center', padding: '12px' }, children: [_jsx("div", { style: { fontSize: '11px', color: '#64748b', marginBottom: '4px' }, children: "Animation FPS" }), _jsx("div", { style: { fontSize: '28px', fontWeight: 'bold', color: '#3b82f6' }, children: fps })] }), _jsxs("div", { style: { textAlign: 'center', padding: '12px' }, children: [_jsx("div", { style: { fontSize: '11px', color: '#64748b', marginBottom: '4px' }, children: "Active Timers" }), _jsx("div", { style: { fontSize: '28px', fontWeight: 'bold', color: '#10b981' }, children: activeTimers })] }), _jsxs("div", { style: { textAlign: 'center', padding: '12px' }, children: [_jsx("div", { style: { fontSize: '11px', color: '#64748b', marginBottom: '4px' }, children: "Status" }), _jsx("div", { style: { fontSize: '16px', fontWeight: 'bold', color: isActive ? '#10b981' : '#64748b' }, children: isActive ? '🟢 ACTIVE' : '🔴 PAUSED' })] })] }) })] }));
};
// Main Performance Stress Test Component
export const PerformanceStressTest = () => {
    const [isActive, setIsActive] = useState(false);
    const [chaosMode, setChaosMode] = useState(false);
    const handleStartAll = useCallback(() => {
        setIsActive(true);
        setChaosMode(false);
    }, []);
    const handleStopAll = useCallback(() => {
        setIsActive(false);
        setChaosMode(false);
    }, []);
    const handleChaosMode = useCallback(() => {
        setChaosMode(true);
        setIsActive(true);
        // In chaos mode, randomly toggle active state
        const interval = setInterval(() => {
            setIsActive(prev => Math.random() > 0.3);
        }, 2000);
        setTimeout(() => {
            clearInterval(interval);
            setChaosMode(false);
            setIsActive(true);
        }, 10000); // Run chaos for 10 seconds
    }, []);
    // Calculate total active timers
    const activeTimers = useMemo(() => {
        if (!isActive)
            return 0;
        return 8 + 5 + 1; // 8 stocks + 5 counters + 1 chart
    }, [isActive]);
    return (_jsxs("div", { style: { padding: '20px' }, children: [_jsxs("div", { className: "card", style: { marginBottom: '20px' }, children: [_jsx("div", { className: "card-header", children: _jsx("h2", { children: "\uD83D\uDE80 Performance Stress Test" }) }), _jsxs("div", { className: "card-body", children: [_jsxs("div", { style: {
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: '12px',
                                    marginBottom: '16px'
                                }, children: [_jsx("button", { className: "btn btn-primary", onClick: handleStartAll, disabled: isActive && !chaosMode, children: "\u25B6\uFE0F Start All" }), _jsx("button", { className: "btn btn-secondary", onClick: handleStopAll, disabled: !isActive, children: "\u23F8\uFE0F Stop All" }), _jsx("button", { className: "btn btn-secondary", onClick: handleChaosMode, disabled: chaosMode, style: {
                                            background: chaosMode ? '#dc2626' : undefined,
                                            color: chaosMode ? 'white' : undefined
                                        }, children: chaosMode ? '🌪️ CHAOS ACTIVE' : '🌪️ Chaos Mode (10s)' })] }), _jsxs("div", { style: {
                                    padding: '12px',
                                    background: '#fef3c7',
                                    border: '1px solid #fbbf24',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    color: '#92400e'
                                }, children: [_jsx("strong", { children: "\u26A0\uFE0F Warning:" }), " This demo creates ", activeTimers, " active timers updating 20+ components simultaneously. Perfect for testing React Render Insights performance! Watch the render highlights and inspector panel."] })] })] }), _jsx(PerformanceMetrics, { isActive: isActive, activeTimers: activeTimers }), _jsxs("div", { style: { display: 'grid', gap: '20px', marginTop: '20px' }, children: [_jsx(StockTicker, { isActive: isActive }), _jsx(CounterBank, { isActive: isActive }), _jsx(AnimatedChart, { isActive: isActive })] }), _jsxs("div", { style: {
                    marginTop: '20px',
                    padding: '16px',
                    background: '#f0f9ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '8px',
                    fontSize: '13px',
                    color: '#1e40af'
                }, children: [_jsx("strong", { children: "\uD83D\uDCA1 What to observe:" }), _jsxs("ul", { style: { marginTop: '8px', paddingLeft: '20px' }, children: [_jsx("li", { children: "Render highlights flashing across multiple components" }), _jsx("li", { children: "Inspector panel showing component updates in real-time" }), _jsx("li", { children: "UI remaining smooth thanks to batched updates" }), _jsx("li", { children: "Hook names showing correct state variable names" }), _jsx("li", { children: "Different render reasons (state changes vs parent re-renders)" })] })] })] }));
};

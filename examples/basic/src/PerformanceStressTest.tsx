import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';

// Stock data type
interface Stock {
  symbol: string;
  price: number;
  change: number;
  lastUpdate: Date;
}

// Individual Stock Item Component
const StockItem = ({ stock }: { stock: Stock }) => {
  const isPositive = stock.change >= 0;

  return (
    <div style={{
      padding: '12px',
      background: isPositive ? '#f0fdf4' : '#fef2f2',
      border: `1px solid ${isPositive ? '#86efac' : '#fca5a5'}`,
      borderRadius: '6px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    }}>
      <div>
        <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{stock.symbol}</div>
        <div style={{ fontSize: '11px', color: '#64748b' }}>
          {stock.lastUpdate.toLocaleTimeString()}
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: '16px', fontWeight: '600' }}>
          ${stock.price.toFixed(2)}
        </div>
        <div style={{
          fontSize: '12px',
          fontWeight: '600',
          color: isPositive ? '#16a34a' : '#dc2626'
        }}>
          {isPositive ? '+' : ''}{stock.change.toFixed(2)}%
        </div>
      </div>
    </div>
  );
};

// Stock Ticker Component - manages multiple stocks
const StockTicker = ({ isActive }: { isActive: boolean }) => {
  const [stocks, setStocks] = useState<Stock[]>([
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
    if (!isActive) return;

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

  return (
    <div className="card">
      <div className="card-header">
        <h3>📈 Live Stock Ticker</h3>
        <span style={{ fontSize: '12px', color: '#64748b' }}>
          {isActive ? '🟢 Live' : '🔴 Paused'}
        </span>
      </div>
      <div className="card-body">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: '12px'
        }}>
          {stocks.map(stock => (
            <StockItem key={stock.symbol} stock={stock} />
          ))}
        </div>
      </div>
    </div>
  );
};

// Live Counter Component
const LiveCounter = ({
  label,
  interval,
  isActive
}: {
  label: string;
  interval: number;
  isActive: boolean;
}) => {
  const [count, setCount] = useState(0);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  useEffect(() => {
    if (!isActive) return;

    const timer = setInterval(() => {
      setCount(c => c + 1);
      setLastUpdate(new Date());
    }, interval);

    return () => clearInterval(timer);
  }, [isActive, interval]);

  const updatesPerSecond = useMemo(() => {
    return (1000 / interval).toFixed(2);
  }, [interval]);

  return (
    <div style={{
      padding: '16px',
      background: isActive ? '#eff6ff' : '#f8fafc',
      border: `2px solid ${isActive ? '#3b82f6' : '#e2e8f0'}`,
      borderRadius: '8px',
      textAlign: 'center'
    }}>
      <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>
        {label}
      </div>
      <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#1e293b' }}>
        {count}
      </div>
      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
        {updatesPerSecond} updates/sec
      </div>
      <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
        {lastUpdate.toLocaleTimeString()}
      </div>
    </div>
  );
};

// Counter Bank Component
const CounterBank = ({ isActive }: { isActive: boolean }) => {
  return (
    <div className="card">
      <div className="card-header">
        <h3>⏱️ Multi-Speed Counters</h3>
        <span style={{ fontSize: '12px', color: '#64748b' }}>
          {isActive ? '🟢 Running' : '🔴 Stopped'}
        </span>
      </div>
      <div className="card-body">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '12px'
        }}>
          <LiveCounter label="Ultra Fast" interval={100} isActive={isActive} />
          <LiveCounter label="Fast" interval={250} isActive={isActive} />
          <LiveCounter label="Medium" interval={500} isActive={isActive} />
          <LiveCounter label="Slow" interval={1000} isActive={isActive} />
          <LiveCounter label="Very Slow" interval={2000} isActive={isActive} />
        </div>
      </div>
    </div>
  );
};

// Chart Bar Component
const ChartBar = ({
  label,
  value,
  maxValue
}: {
  label: string;
  value: number;
  maxValue: number;
}) => {
  const percentage = (value / maxValue) * 100;

  // Color based on value
  const getColor = () => {
    if (percentage > 80) return '#dc2626';
    if (percentage > 60) return '#f59e0b';
    if (percentage > 40) return '#3b82f6';
    return '#10b981';
  };

  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{
        height: '120px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'center'
      }}>
        <div style={{
          fontSize: '12px',
          fontWeight: 'bold',
          marginBottom: '4px',
          color: '#1e293b'
        }}>
          {value}
        </div>
        <div style={{
          width: '40px',
          height: `${percentage}%`,
          background: getColor(),
          borderRadius: '4px 4px 0 0',
          transition: 'height 0.3s ease, background 0.3s ease'
        }} />
      </div>
      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '8px' }}>
        {label}
      </div>
    </div>
  );
};

// Animated Chart Component
const AnimatedChart = ({ isActive }: { isActive: boolean }) => {
  const [metrics, setMetrics] = useState([45, 78, 52, 88, 34, 91, 67, 43]);
  const maxValue = 100;

  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      setMetrics(prev => prev.map(() => Math.floor(Math.random() * maxValue)));
    }, 200);

    return () => clearInterval(interval);
  }, [isActive]);

  return (
    <div className="card">
      <div className="card-header">
        <h3>📊 Live Metrics Chart</h3>
        <span style={{ fontSize: '12px', color: '#64748b' }}>
          {isActive ? '🟢 Updating' : '🔴 Frozen'}
        </span>
      </div>
      <div className="card-body">
        <div style={{
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'flex-end',
          padding: '20px',
          background: '#f8fafc',
          borderRadius: '8px'
        }}>
          {metrics.map((value, index) => (
            <ChartBar
              key={index}
              label={`M${index + 1}`}
              value={value}
              maxValue={maxValue}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

// Performance Metrics Display
const PerformanceMetrics = ({
  isActive,
  activeTimers
}: {
  isActive: boolean;
  activeTimers: number;
}) => {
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

  return (
    <div className="card">
      <div className="card-header">
        <h3>📊 Performance Metrics</h3>
      </div>
      <div className="card-body">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '16px'
        }}>
          <div style={{ textAlign: 'center', padding: '12px' }}>
            <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>
              Animation FPS
            </div>
            <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#3b82f6' }}>
              {fps}
            </div>
          </div>
          <div style={{ textAlign: 'center', padding: '12px' }}>
            <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>
              Active Timers
            </div>
            <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#10b981' }}>
              {activeTimers}
            </div>
          </div>
          <div style={{ textAlign: 'center', padding: '12px' }}>
            <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>
              Status
            </div>
            <div style={{ fontSize: '16px', fontWeight: 'bold', color: isActive ? '#10b981' : '#64748b' }}>
              {isActive ? '🟢 ACTIVE' : '🔴 PAUSED'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Performance Stress Test Component
export const PerformanceStressTest: React.FC = () => {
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
    if (!isActive) return 0;
    return 8 + 5 + 1; // 8 stocks + 5 counters + 1 chart
  }, [isActive]);

  return (
    <div style={{ padding: '20px' }}>
      {/* Control Panel */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <h2>🚀 Performance Stress Test</h2>
        </div>
        <div className="card-body">
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '16px'
          }}>
            <button
              className="btn btn-primary"
              onClick={handleStartAll}
              disabled={isActive && !chaosMode}
            >
              ▶️ Start All
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleStopAll}
              disabled={!isActive}
            >
              ⏸️ Stop All
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleChaosMode}
              disabled={chaosMode}
              style={{
                background: chaosMode ? '#dc2626' : undefined,
                color: chaosMode ? 'white' : undefined
              }}
            >
              {chaosMode ? '🌪️ CHAOS ACTIVE' : '🌪️ Chaos Mode (10s)'}
            </button>
          </div>
          <div style={{
            padding: '12px',
            background: '#fef3c7',
            border: '1px solid #fbbf24',
            borderRadius: '6px',
            fontSize: '12px',
            color: '#92400e'
          }}>
            <strong>⚠️ Warning:</strong> This demo creates {activeTimers} active timers updating 20+ components simultaneously.
            Perfect for testing React Render Insights performance! Watch the render highlights and inspector panel.
          </div>
        </div>
      </div>

      {/* Performance Metrics */}
      <PerformanceMetrics isActive={isActive} activeTimers={activeTimers} />

      {/* Live Components */}
      <div style={{ display: 'grid', gap: '20px', marginTop: '20px' }}>
        <StockTicker isActive={isActive} />
        <CounterBank isActive={isActive} />
        <AnimatedChart isActive={isActive} />
      </div>

      {/* Help Text */}
      <div style={{
        marginTop: '20px',
        padding: '16px',
        background: '#f0f9ff',
        border: '1px solid #bfdbfe',
        borderRadius: '8px',
        fontSize: '13px',
        color: '#1e40af'
      }}>
        <strong>💡 What to observe:</strong>
        <ul style={{ marginTop: '8px', paddingLeft: '20px' }}>
          <li>Render highlights flashing across multiple components</li>
          <li>Inspector panel showing component updates in real-time</li>
          <li>UI remaining smooth thanks to batched updates</li>
          <li>Hook names showing correct state variable names</li>
          <li>Different render reasons (state changes vs parent re-renders)</li>
        </ul>
      </div>
    </div>
  );
};

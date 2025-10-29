import { useState, useEffect, useRef, createContext, useContext } from 'react';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Slider } from '../ui/slider';
import { Switch } from '../ui/switch';
import { AlertTriangle, RefreshCw, Settings, TrendingUp, Users, DollarSign } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from '@tanstack/react-router';

/**
 * ComplexDemo - Demonstrates complex nested component rendering issues with Context
 * 
 * Rendering Issues Demonstrated:
 * 1. Deep component tree with cascading re-renders
 * 2. React Context causing unnecessary re-renders
 * 3. Multiple state updates triggering multiple renders
 * 4. useEffect dependencies causing render loops
 * 5. Expensive calculations in nested components
 * 6. Context consumers re-rendering even when only using part of context
 */

// ❌ ISSUE: Single context with multiple values causes all consumers to re-render
interface DashboardContextType {
  userName: string;
  autoRefresh: boolean;
  refreshInterval: number;
  showTrends: boolean;
  lastUpdated: Date;
  setAutoRefresh: (value: boolean) => void;
  setRefreshInterval: (value: number) => void;
  setShowTrends: (value: boolean) => void;
}

const DashboardContext = createContext<DashboardContextType | null>(null);

function useDashboardContext() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error('useDashboardContext must be used within DashboardProvider');
  return context;
}

interface User {
  id: number;
  name: string;
  email: string;
  avatar: string;
  status: 'online' | 'offline' | 'away';
}

interface DashboardData {
  revenue: number;
  users: number;
  growth: number;
  activeUsers: number;
}

// ❌ ISSUE: Re-renders when ANY context value changes (even unrelated ones)
function DashboardHeader() {
  const { userName, lastUpdated } = useDashboardContext();
  console.log('🔴 DashboardHeader rendered (uses Context - re-renders when settings change!)');
  
  return (
    <div className="mb-8">
      <Badge variant="destructive" className="mb-4">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Complex Rendering Issues + Context
      </Badge>
      <h1 className="text-4xl mb-2">Analytics Dashboard</h1>
      <p className="text-slate-400">
        Welcome back, {userName}
      </p>
      <p className="text-xs text-slate-600 mt-2">
        Last updated: {lastUpdated.toLocaleTimeString()}
      </p>
      <Badge variant="outline" className="mt-2 text-xs">
        Using Context (re-renders on every context change)
      </Badge>
    </div>
  );
}

// ❌ ISSUE: Expensive chart rendering on every update
function MetricCard({ 
  title, 
  value, 
  icon: Icon, 
  color, 
  trend 
}: { 
  title: string;
  value: number;
  icon: any;
  color: string;
  trend: number;
}) {
  console.log(`🔴 MetricCard (${title}) rendered`);
  
  // ❌ ISSUE: Complex calculation on every render
  const formattedValue = new Intl.NumberFormat('en-US', {
    style: title.includes('Revenue') ? 'currency' : 'decimal',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
  
  return (
    <Card className="p-6 bg-slate-900/50 border-slate-800">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-sm text-slate-400 mb-1">{title}</p>
          <p className="text-3xl text-white">{formattedValue}</p>
        </div>
        <div className={`w-12 h-12 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={trend >= 0 ? 'default' : 'destructive'} className="text-xs">
          {trend >= 0 ? '+' : ''}{trend}%
        </Badge>
        <span className="text-xs text-slate-500">vs last month</span>
      </div>
    </Card>
  );
}

// ❌ ISSUE: Renders chart on every parent update AND context changes
function TrendChart({ data }: { data: number[] }) {
  const { showTrends } = useDashboardContext();
  console.log('🔴 TrendChart rendered (expensive chart calculation + Context consumer)');
  
  // Simulate expensive chart calculation
  const chartPoints = data.map((value, index) => ({
    x: index * 10,
    y: 100 - (value / Math.max(...data)) * 100,
  }));
  
  const pathData = chartPoints.map((point, i) => 
    `${i === 0 ? 'M' : 'L'} ${point.x},${point.y}`
  ).join(' ');
  
  return (
    <Card className="p-6 bg-slate-900/50 border-slate-800">
      <h3 className="text-lg mb-4">Revenue Trend</h3>
      <svg width="100%" height="200" className="text-indigo-500">
        <path
          d={pathData}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </Card>
  );
}

// ❌ ISSUE: Re-renders for every user, even when user data hasn't changed
function UserListItem({ user, isSelected, onSelect }: { 
  user: User;
  isSelected: boolean;
  onSelect: (id: number) => void;
}) {
  console.log(`🔴 UserListItem (${user.name}) rendered`);
  
  const statusColors = {
    online: 'bg-green-500',
    offline: 'bg-slate-600',
    away: 'bg-yellow-500',
  };
  
  return (
    <div
      className={`p-3 rounded-lg border transition-colors cursor-pointer ${
        isSelected 
          ? 'bg-indigo-500/20 border-indigo-500' 
          : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
      }`}
      onClick={() => onSelect(user.id)}
    >
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white">
            {user.name.charAt(0)}
          </div>
          <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-slate-950 ${statusColors[user.status]}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white text-sm truncate">{user.name}</p>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>
      </div>
    </div>
  );
}

// ❌ ISSUE: Filters and sorts users on every render
function UserList({ users, selectedUserId, onSelectUser }: {
  users: User[];
  selectedUserId: number | null;
  onSelectUser: (id: number) => void;
}) {
  console.log('🔴 UserList rendered');
  
  // ❌ ISSUE: Expensive sort operation on every render
  const sortedUsers = [...users].sort((a, b) => a.name.localeCompare(b.name));
  
  return (
    <Card className="p-6 bg-slate-900/50 border-slate-800">
      <h3 className="text-lg mb-4">Active Users ({users.length})</h3>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {sortedUsers.map(user => (
          <UserListItem
            key={user.id}
            user={user}
            isSelected={selectedUserId === user.id}
            onSelect={onSelectUser}
          />
        ))}
      </div>
    </Card>
  );
}

// ❌ ISSUE: Uses Context - gets ALL context values even though it only needs settings
function SettingsPanel() {
  const { 
    autoRefresh, 
    refreshInterval, 
    showTrends,
    setAutoRefresh,
    setRefreshInterval,
    setShowTrends,
  } = useDashboardContext();
  
  console.log('🔴 SettingsPanel rendered (uses Context)');
  
  return (
    <Card className="p-6 bg-slate-900/50 border-slate-800">
      <div className="flex items-center gap-2 mb-6">
        <Settings className="w-5 h-5 text-indigo-400" />
        <h3 className="text-lg">Settings</h3>
      </div>
      
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white mb-1">Auto Refresh</p>
            <p className="text-xs text-slate-500">Update data automatically</p>
          </div>
          <Switch
            checked={autoRefresh}
            onCheckedChange={setAutoRefresh}
          />
        </div>
        
        <div>
          <div className="flex justify-between mb-2">
            <p className="text-sm text-white">Refresh Interval</p>
            <p className="text-xs text-slate-400">{refreshInterval}s</p>
          </div>
          <Slider
            value={[refreshInterval]}
            onValueChange={(values) => setRefreshInterval(values[0])}
            min={1}
            max={60}
            step={1}
            disabled={!autoRefresh}
          />
        </div>
        
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white mb-1">Show Trends</p>
            <p className="text-xs text-slate-500">Display trend indicators</p>
          </div>
          <Switch
            checked={showTrends}
            onCheckedChange={setShowTrendsChange}
          />
        </div>
      </div>
      <Badge variant="outline" className="mt-4 text-xs w-full justify-center">
        Context Consumer
      </Badge>
    </Card>
  );
}

// Dashboard Provider Component
function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState(5);
  const [showTrends, setShowTrends] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  
  // ❌ ISSUE: Context value object is recreated on every render
  const value: DashboardContextType = {
    userName: 'Developer',
    autoRefresh,
    refreshInterval,
    showTrends,
    lastUpdated,
    setAutoRefresh,
    setRefreshInterval,
    setShowTrends,
  };
  
  console.log('🔴 DashboardProvider rendered (Context re-created)');
  
  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

// Main Dashboard Component (separated from provider)
function DashboardContent() {
  const { autoRefresh, refreshInterval, showTrends, lastUpdated, setAutoRefresh, setRefreshInterval, setShowTrends } = useDashboardContext();
  
  const [data, setData] = useState<DashboardData>({
    revenue: 125000,
    users: 1234,
    growth: 12.5,
    activeUsers: 456,
  });
  
  const [users, setUsers] = useState<User[]>([
    { id: 1, name: 'Alice Johnson', email: 'alice@example.com', avatar: 'A', status: 'online' },
    { id: 2, name: 'Bob Smith', email: 'bob@example.com', avatar: 'B', status: 'away' },
    { id: 3, name: 'Carol Williams', email: 'carol@example.com', avatar: 'C', status: 'online' },
    { id: 4, name: 'David Brown', email: 'david@example.com', avatar: 'D', status: 'offline' },
    { id: 5, name: 'Eve Davis', email: 'eve@example.com', avatar: 'E', status: 'online' },
  ]);
  
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [trendData, setTrendData] = useState([45, 52, 48, 65, 70, 68, 75, 82, 78, 85]);
  const renderCountRef = useRef(0);
  
  renderCountRef.current += 1;
  console.log(`🔴 DashboardContent rendered (render #${renderCountRef.current})`);
  
  // ❌ ISSUE: useEffect with dependencies that change frequently
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        console.log('🔴 Auto-refresh triggered');
        // Simulate data update
        setData(prev => ({
          revenue: prev.revenue + Math.random() * 1000 - 500,
          users: prev.users + Math.floor(Math.random() * 10 - 5),
          growth: prev.growth + Math.random() * 2 - 1,
          activeUsers: prev.activeUsers + Math.floor(Math.random() * 20 - 10),
        }));
        setTrendData(prev => [...prev.slice(1), prev[prev.length - 1] + Math.random() * 10 - 5]);
      }, refreshInterval * 1000);
      
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval]);
  
  // ❌ ISSUE: New functions created on every render
  const handleRefresh = () => {
    setData({
      revenue: 125000 + Math.random() * 50000,
      users: 1234 + Math.floor(Math.random() * 200),
      growth: 12.5 + Math.random() * 5,
      activeUsers: 456 + Math.floor(Math.random() * 100),
    });
    setTrendData(Array.from({ length: 10 }, () => Math.random() * 100));
  };
  
  return (
    <div className="min-h-screen bg-slate-950 py-16 px-4">
      <div className="container mx-auto max-w-7xl">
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
          <div className="flex justify-between items-start mb-8">
            <DashboardHeader />
            <Button
              onClick={handleRefresh}
              className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh Data
            </Button>
          </div>
          
          <div className="grid lg:grid-cols-4 md:grid-cols-2 gap-6 mb-6">
            <MetricCard
              title="Total Revenue"
              value={data.revenue}
              icon={DollarSign}
              color="bg-gradient-to-br from-green-500 to-emerald-600"
              trend={data.growth}
            />
            <MetricCard
              title="Total Users"
              value={data.users}
              icon={Users}
              color="bg-gradient-to-br from-blue-500 to-indigo-600"
              trend={8.2}
            />
            <MetricCard
              title="Active Users"
              value={data.activeUsers}
              icon={TrendingUp}
              color="bg-gradient-to-br from-purple-500 to-pink-600"
              trend={15.3}
            />
            <MetricCard
              title="Growth Rate"
              value={data.growth}
              icon={TrendingUp}
              color="bg-gradient-to-br from-orange-500 to-red-600"
              trend={data.growth}
            />
          </div>
          
          <div className="grid lg:grid-cols-3 gap-6 mb-6">
            <div className="lg:col-span-2">
              {showTrends && <TrendChart data={trendData} />}
            </div>
            
            <SettingsPanel />
          </div>
          
          <div className="grid lg:grid-cols-2 gap-6 mb-6">
            <UserList
              users={users}
              selectedUserId={selectedUserId}
              onSelectUser={setSelectedUserId}
            />
            
            <Card className="p-6 bg-slate-900/50 border-slate-800">
              <h3 className="text-lg mb-4">Component Render Count</h3>
              <div className="text-center py-8">
                <div className="text-5xl text-white mb-2">{renderCountRef.current}</div>
                <p className="text-slate-400">Total main component renders</p>
              </div>
              <p className="text-xs text-slate-500 mt-4 text-center">
                Check console for individual component render logs
              </p>
            </Card>
          </div>
          
          <Card className="p-6 bg-red-500/10 border-red-500/20">
            <h3 className="text-lg mb-2 text-red-400">Performance Issues in This Demo</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>• <strong>React Context overuse</strong> - Single context with multiple values causes all consumers to re-render</li>
              <li>• <strong>Context value not memoized</strong> - New object created on every provider render</li>
              <li>• <strong>DashboardHeader</strong> re-renders when settings change even though it only needs userName and lastUpdated</li>
              <li>• <strong>TrendChart</strong> re-renders from Context even though it only checks showTrends flag</li>
              <li>• <strong>Deep component tree</strong> causes cascading re-renders down the hierarchy</li>
              <li>• <strong>MetricCard</strong> components all re-render when any single metric changes</li>
              <li>• <strong>TrendChart</strong> performs expensive SVG calculations on every render</li>
              <li>• <strong>UserList</strong> sorts users on every render (not memoized)</li>
              <li>• <strong>UserListItem</strong> components re-render when sibling users change</li>
              <li>• <strong>useEffect auto-refresh</strong> triggers multiple state updates</li>
              <li>• <strong>Inline functions</strong> passed to child components cause unnecessary re-renders</li>
            </ul>
            <p className="mt-4 text-sm text-slate-400">
              React Render Insights would show you exactly which components are re-rendering and why,
              with color-coded highlights for state changes (red), prop changes (teal), and parent re-renders (green).
              You'd immediately see that Context changes are triggering re-renders in components that don't need those values.
              This would make it obvious to split the context or use context selectors.
            </p>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

// Export wrapper with Context Provider
export function ComplexDemo() {
  return (
    <DashboardProvider>
      <DashboardContent />
    </DashboardProvider>
  );
}

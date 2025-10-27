import React, { useState, useCallback, useMemo, useContext, createContext, memo } from 'react';

// Theme Context
interface ThemeContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  toggleTheme: () => {}
});

// Activity type
interface Activity {
  id: number;
  text: string;
  timestamp: Date;
}

// User type
interface User {
  name: string;
  email: string;
  score: number;
}

// Avatar Component - Memoized to prevent unnecessary re-renders
const Avatar = memo(({ name, size = 40 }: { name: string; size?: number }) => {
  const initials = name.split(' ').map(n => n[0]).join('').toUpperCase();

  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontWeight: 'bold',
        fontSize: size / 2.5
      }}
    >
      {initials}
    </div>
  );
});

Avatar.displayName = 'Avatar';

// UserStats Component - Regular component that will re-render with parent
const UserStats = ({ score, email }: { score: number; email: string }) => {
  const level = useMemo(() => {
    if (score < 100) return 'Beginner';
    if (score < 500) return 'Intermediate';
    if (score < 1000) return 'Advanced';
    return 'Expert';
  }, [score]);

  return (
    <div className="user-stats">
      <div style={{ fontSize: '12px', color: '#718096' }}>
        <div>Email: {email}</div>
        <div>Score: {score} points</div>
        <div>Level: {level}</div>
      </div>
    </div>
  );
};

// UserProfile Component - Receives user data as props
const UserProfile = ({ user, onScoreUpdate }: {
  user: User;
  onScoreUpdate: () => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleToggleExpand = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  return (
    <div className="card">
      <div className="card-header">
        <h3>User Profile</h3>
        <button
          className="btn btn-sm"
          onClick={handleToggleExpand}
        >
          {isExpanded ? 'Collapse' : 'Expand'}
        </button>
      </div>
      <div className="card-body" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
        <Avatar name={user.name} size={60} />
        <div style={{ flex: 1 }}>
          <h4>{user.name}</h4>
          {isExpanded && <UserStats score={user.score} email={user.email} />}
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={onScoreUpdate}
        >
          +10 Score
        </button>
      </div>
    </div>
  );
};

// ActivityItem Component - Individual activity renderer
const ActivityItem = ({ activity, onDelete }: {
  activity: Activity;
  onDelete: (id: number) => void;
}) => {
  return (
    <div className="activity-item" style={{
      padding: '8px',
      borderLeft: '3px solid #667eea',
      marginBottom: '8px',
      background: '#f7fafc',
      borderRadius: '4px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    }}>
      <div>
        <div style={{ fontWeight: 500 }}>{activity.text}</div>
        <div style={{ fontSize: '11px', color: '#718096' }}>
          {activity.timestamp.toLocaleTimeString()}
        </div>
      </div>
      <button
        className="btn btn-sm"
        onClick={() => onDelete(activity.id)}
        style={{ padding: '2px 8px', fontSize: '12px' }}
      >
        Remove
      </button>
    </div>
  );
};

// ActivityFeed Component - Manages list of activities
const ActivityFeed = ({ activities, onAddActivity, onDeleteActivity }: {
  activities: Activity[];
  onAddActivity: () => void;
  onDeleteActivity: (id: number) => void;
}) => {
  const [filter, setFilter] = useState('');

  const filteredActivities = useMemo(() => {
    if (!filter) return activities;
    return activities.filter(a =>
      a.text.toLowerCase().includes(filter.toLowerCase())
    );
  }, [activities, filter]);

  return (
    <div className="card">
      <div className="card-header">
        <h3>Activity Feed ({filteredActivities.length})</h3>
        <button
          className="btn btn-primary btn-sm"
          onClick={onAddActivity}
        >
          Add Activity
        </button>
      </div>
      <div className="card-body">
        <input
          type="text"
          placeholder="Filter activities..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ width: '100%', marginBottom: '12px' }}
        />
        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
          {filteredActivities.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#a0aec0', padding: '20px' }}>
              No activities to show
            </div>
          ) : (
            filteredActivities.map(activity => (
              <ActivityItem
                key={activity.id}
                activity={activity}
                onDelete={onDeleteActivity}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ThemeToggle Component - Nested context consumer
const ThemeToggle = () => {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const [clickCount, setClickCount] = useState(0);

  return (
    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
      <button
        className="btn btn-sm"
        onClick={() => {
          toggleTheme();
          setClickCount(c => c + 1);
        }}
      >
        Toggle Theme (clicked {clickCount} times)
      </button>
      <span style={{ fontSize: '12px', color: '#718096' }}>
        Current: {theme}
      </span>
    </div>
  );
};

// Settings Component - Context consumer with nested component
const Settings = ({ debugMode, onDebugToggle }: {
  debugMode: boolean;
  onDebugToggle: () => void;
}) => {
  const { theme } = useContext(ThemeContext);
  const [autoSave, setAutoSave] = useState(true);

  return (
    <div className="card">
      <div className="card-header">
        <h3>Settings</h3>
      </div>
      <div className="card-body">
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          padding: '8px',
          background: theme === 'dark' ? '#2d3748' : '#f7fafc',
          borderRadius: '8px'
        }}>
          <ThemeToggle />
          <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={debugMode}
              onChange={onDebugToggle}
            />
            <span>Debug Mode</span>
          </label>
          <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
            />
            <span>Auto Save</span>
          </label>
        </div>
      </div>
    </div>
  );
};

// Dashboard Component - Parent container
const Dashboard = () => {
  const [user, setUser] = useState<User>({
    name: 'John Doe',
    email: 'john@example.com',
    score: 250
  });

  const [activities, setActivities] = useState<Activity[]>([
    { id: 1, text: 'User logged in', timestamp: new Date() },
    { id: 2, text: 'Updated profile', timestamp: new Date() }
  ]);

  const [debugMode, setDebugMode] = useState(false);
  const [refreshCounter, setRefreshCounter] = useState(0);

  // Callbacks for user actions
  const handleScoreUpdate = useCallback(() => {
    setUser(prev => ({ ...prev, score: prev.score + 10 }));
  }, []);

  const handleNameChange = useCallback(() => {
    const names = ['John Doe', 'Jane Smith', 'Bob Johnson', 'Alice Brown'];
    setUser(prev => ({
      ...prev,
      name: names[Math.floor(Math.random() * names.length)]
    }));
  }, []);

  const handleAddActivity = useCallback(() => {
    const actions = ['Posted comment', 'Liked item', 'Shared content', 'Updated settings'];
    setActivities(prev => [...prev, {
      id: Date.now(),
      text: actions[Math.floor(Math.random() * actions.length)],
      timestamp: new Date()
    }]);
  }, []);

  const handleDeleteActivity = useCallback((id: number) => {
    setActivities(prev => prev.filter(a => a.id !== id));
  }, []);

  const handleDebugToggle = useCallback(() => {
    setDebugMode(prev => !prev);
  }, []);

  // Force parent re-render
  const forceParentRerender = () => {
    setRefreshCounter(prev => prev + 1);
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header">
          <h2>🎯 Render Control Panel</h2>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
            <button
              className="btn btn-primary"
              onClick={forceParentRerender}
              title="Updates parent state causing all children to re-render"
            >
              🔄 Force Parent Re-render
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleNameChange}
              title="Changes user.name prop, affecting UserProfile"
            >
              👤 Change User Name
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleScoreUpdate}
              title="Updates user.score through callback"
            >
              📊 Update Score (+10)
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleAddActivity}
              title="Adds new activity, only ActivityFeed re-renders"
            >
              ➕ Add Activity
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleDebugToggle}
              title="Toggles debug prop for Settings"
            >
              🐛 Toggle Debug Mode
            </button>
          </div>
          <div style={{ marginTop: '12px', fontSize: '12px', color: '#718096' }}>
            Parent refresh counter: {refreshCounter} (tracks forced re-renders)
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        <UserProfile user={user} onScoreUpdate={handleScoreUpdate} />
        <ActivityFeed
          activities={activities}
          onAddActivity={handleAddActivity}
          onDeleteActivity={handleDeleteActivity}
        />
        <Settings debugMode={debugMode} onDebugToggle={handleDebugToggle} />
      </div>
    </div>
  );
};

// Main NestedExample Component with Theme Provider
export const NestedExample: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const toggleTheme = useCallback(() => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  }, []);

  const themeValue = useMemo(() => ({
    theme,
    toggleTheme
  }), [theme, toggleTheme]);

  return (
    <ThemeContext.Provider value={themeValue}>
      <div style={{
        minHeight: '100vh',
        padding: '20px',
        background: theme === 'dark' ? '#1a202c' : '#ffffff',
        color: theme === 'dark' ? '#ffffff' : '#000000',
        transition: 'background 0.3s, color 0.3s'
      }}>
        <Dashboard />
      </div>
    </ThemeContext.Provider>
  );
};
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useCallback, useMemo, useContext, createContext, memo } from 'react';
const ThemeContext = createContext({
    theme: 'light',
    toggleTheme: () => { }
});
// Avatar Component - Memoized to prevent unnecessary re-renders
const Avatar = memo(({ name, size = 40 }) => {
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase();
    return (_jsx("div", { className: "avatar", style: {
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
        }, children: initials }));
});
Avatar.displayName = 'Avatar';
// UserStats Component - Regular component that will re-render with parent
const UserStats = ({ score, email }) => {
    const level = useMemo(() => {
        if (score < 100)
            return 'Beginner';
        if (score < 500)
            return 'Intermediate';
        if (score < 1000)
            return 'Advanced';
        return 'Expert';
    }, [score]);
    return (_jsx("div", { className: "user-stats", children: _jsxs("div", { style: { fontSize: '12px', color: '#718096' }, children: [_jsxs("div", { children: ["Email: ", email] }), _jsxs("div", { children: ["Score: ", score, " points"] }), _jsxs("div", { children: ["Level: ", level] })] }) }));
};
// UserProfile Component - Receives user data as props
const UserProfile = ({ user, onScoreUpdate }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const handleToggleExpand = useCallback(() => {
        setIsExpanded(prev => !prev);
    }, []);
    return (_jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsx("h3", { children: "User Profile" }), _jsx("button", { className: "btn btn-sm", onClick: handleToggleExpand, children: isExpanded ? 'Collapse' : 'Expand' })] }), _jsxs("div", { className: "card-body", style: { display: 'flex', gap: '16px', alignItems: 'center' }, children: [_jsx(Avatar, { name: user.name, size: 60 }), _jsxs("div", { style: { flex: 1 }, children: [_jsx("h4", { children: user.name }), isExpanded && _jsx(UserStats, { score: user.score, email: user.email })] }), _jsx("button", { className: "btn btn-primary btn-sm", onClick: onScoreUpdate, children: "+10 Score" })] })] }));
};
// ActivityItem Component - Individual activity renderer
const ActivityItem = ({ activity, onDelete }) => {
    return (_jsxs("div", { className: "activity-item", style: {
            padding: '8px',
            borderLeft: '3px solid #667eea',
            marginBottom: '8px',
            background: '#f7fafc',
            borderRadius: '4px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
        }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: activity.text }), _jsx("div", { style: { fontSize: '11px', color: '#718096' }, children: activity.timestamp.toLocaleTimeString() })] }), _jsx("button", { className: "btn btn-sm", onClick: () => onDelete(activity.id), style: { padding: '2px 8px', fontSize: '12px' }, children: "Remove" })] }));
};
// ActivityFeed Component - Manages list of activities
const ActivityFeed = ({ activities, onAddActivity, onDeleteActivity }) => {
    const [filter, setFilter] = useState('');
    const filteredActivities = useMemo(() => {
        if (!filter)
            return activities;
        return activities.filter(a => a.text.toLowerCase().includes(filter.toLowerCase()));
    }, [activities, filter]);
    return (_jsxs("div", { className: "card", children: [_jsxs("div", { className: "card-header", children: [_jsxs("h3", { children: ["Activity Feed (", filteredActivities.length, ")"] }), _jsx("button", { className: "btn btn-primary btn-sm", onClick: onAddActivity, children: "Add Activity" })] }), _jsxs("div", { className: "card-body", children: [_jsx("input", { type: "text", placeholder: "Filter activities...", value: filter, onChange: (e) => setFilter(e.target.value), style: { width: '100%', marginBottom: '12px' } }), _jsx("div", { style: { maxHeight: '200px', overflowY: 'auto' }, children: filteredActivities.length === 0 ? (_jsx("div", { style: { textAlign: 'center', color: '#a0aec0', padding: '20px' }, children: "No activities to show" })) : (filteredActivities.map(activity => (_jsx(ActivityItem, { activity: activity, onDelete: onDeleteActivity }, activity.id)))) })] })] }));
};
// ThemeToggle Component - Nested context consumer
const ThemeToggle = () => {
    const { theme, toggleTheme } = useContext(ThemeContext);
    const [clickCount, setClickCount] = useState(0);
    return (_jsxs("div", { style: { display: 'flex', gap: '12px', alignItems: 'center' }, children: [_jsxs("button", { className: "btn btn-sm", onClick: () => {
                    toggleTheme();
                    setClickCount(c => c + 1);
                }, children: ["Toggle Theme (clicked ", clickCount, " times)"] }), _jsxs("span", { style: { fontSize: '12px', color: '#718096' }, children: ["Current: ", theme] })] }));
};
// Settings Component - Context consumer with nested component
const Settings = ({ debugMode, onDebugToggle }) => {
    const { theme } = useContext(ThemeContext);
    const [autoSave, setAutoSave] = useState(true);
    return (_jsxs("div", { className: "card", children: [_jsx("div", { className: "card-header", children: _jsx("h3", { children: "Settings" }) }), _jsx("div", { className: "card-body", children: _jsxs("div", { style: {
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        padding: '8px',
                        background: theme === 'dark' ? '#2d3748' : '#f7fafc',
                        borderRadius: '8px'
                    }, children: [_jsx(ThemeToggle, {}), _jsxs("label", { style: { display: 'flex', gap: '8px', alignItems: 'center' }, children: [_jsx("input", { type: "checkbox", checked: debugMode, onChange: onDebugToggle }), _jsx("span", { children: "Debug Mode" })] }), _jsxs("label", { style: { display: 'flex', gap: '8px', alignItems: 'center' }, children: [_jsx("input", { type: "checkbox", checked: autoSave, onChange: (e) => setAutoSave(e.target.checked) }), _jsx("span", { children: "Auto Save" })] })] }) })] }));
};
// Dashboard Component - Parent container
const Dashboard = () => {
    const [user, setUser] = useState({
        name: 'John Doe',
        email: 'john@example.com',
        score: 250
    });
    const [activities, setActivities] = useState([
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
    const handleDeleteActivity = useCallback((id) => {
        setActivities(prev => prev.filter(a => a.id !== id));
    }, []);
    const handleDebugToggle = useCallback(() => {
        setDebugMode(prev => !prev);
    }, []);
    // Force parent re-render
    const forceParentRerender = () => {
        setRefreshCounter(prev => prev + 1);
    };
    return (_jsxs("div", { children: [_jsxs("div", { className: "card", style: { marginBottom: '20px' }, children: [_jsx("div", { className: "card-header", children: _jsx("h2", { children: "\uD83C\uDFAF Render Control Panel" }) }), _jsxs("div", { className: "card-body", children: [_jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }, children: [_jsx("button", { className: "btn btn-primary", onClick: forceParentRerender, title: "Updates parent state causing all children to re-render", children: "\uD83D\uDD04 Force Parent Re-render" }), _jsx("button", { className: "btn btn-secondary", onClick: handleNameChange, title: "Changes user.name prop, affecting UserProfile", children: "\uD83D\uDC64 Change User Name" }), _jsx("button", { className: "btn btn-secondary", onClick: handleScoreUpdate, title: "Updates user.score through callback", children: "\uD83D\uDCCA Update Score (+10)" }), _jsx("button", { className: "btn btn-secondary", onClick: handleAddActivity, title: "Adds new activity, only ActivityFeed re-renders", children: "\u2795 Add Activity" }), _jsx("button", { className: "btn btn-secondary", onClick: handleDebugToggle, title: "Toggles debug prop for Settings", children: "\uD83D\uDC1B Toggle Debug Mode" })] }), _jsxs("div", { style: { marginTop: '12px', fontSize: '12px', color: '#718096' }, children: ["Parent refresh counter: ", refreshCounter, " (tracks forced re-renders)"] })] })] }), _jsxs("div", { style: { display: 'grid', gap: '20px' }, children: [_jsx(UserProfile, { user: user, onScoreUpdate: handleScoreUpdate }), _jsx(ActivityFeed, { activities: activities, onAddActivity: handleAddActivity, onDeleteActivity: handleDeleteActivity }), _jsx(Settings, { debugMode: debugMode, onDebugToggle: handleDebugToggle })] })] }));
};
// Main NestedExample Component with Theme Provider
export const NestedExample = () => {
    const [theme, setTheme] = useState('light');
    const toggleTheme = useCallback(() => {
        setTheme(prev => prev === 'light' ? 'dark' : 'light');
    }, []);
    const themeValue = useMemo(() => ({
        theme,
        toggleTheme
    }), [theme, toggleTheme]);
    return (_jsx(ThemeContext.Provider, { value: themeValue, children: _jsx("div", { style: {
                minHeight: '100vh',
                padding: '20px',
                background: theme === 'dark' ? '#1a202c' : '#ffffff',
                color: theme === 'dark' ? '#ffffff' : '#000000',
                transition: 'background 0.3s, color 0.3s'
            }, children: _jsx(Dashboard, {}) }) }));
};

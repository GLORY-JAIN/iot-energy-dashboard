import React, { useEffect, useState } from 'react';
import AlertFeed from './components/AlertFeed.jsx';
import MetricCard from './components/MetricCard.jsx';
import SensorCard from './components/SensorCard.jsx';

const sensors = [
  {
    id: 'sensor-01',
    name: 'Main distribution board',
    location: 'Level 1 · Electrical room',
    reading: '42.8',
    unit: 'kW',
    change: '+4.2%',
    trend: [24, 31, 28, 38, 35, 44, 39, 49, 42, 55, 48, 61],
    color: 'mint',
    status: 'Online',
  },
  {
    id: 'sensor-02',
    name: 'HVAC · East wing',
    location: 'Level 3 · Mechanical',
    reading: '18.2',
    unit: 'kW',
    change: '−2.1%',
    trend: [52, 48, 57, 43, 50, 39, 45, 37, 43, 31, 38, 34],
    color: 'blue',
    status: 'Online',
  },
  {
    id: 'sensor-03',
    name: 'Server room',
    location: 'Level 2 · IT suite',
    reading: '12.6',
    unit: 'kW',
    change: '+1.8%',
    trend: [34, 41, 38, 44, 40, 47, 42, 49, 46, 52, 48, 56],
    color: 'amber',
    status: 'Online',
  },
];

const alerts = [
  {
    id: 'alert-01',
    severity: 'critical',
    title: 'Unusual consumption detected',
    detail: 'Main distribution board · 18% above expected',
    time: '2 min ago',
  },
  {
    id: 'alert-02',
    severity: 'warning',
    title: 'Power factor below threshold',
    detail: 'HVAC · East wing · Current reading 0.82',
    time: '14 min ago',
  },
  {
    id: 'alert-03',
    severity: 'info',
    title: 'Sensor connection restored',
    detail: 'Water heater · Level 1 · Back online',
    time: '38 min ago',
  },
];

const demoStates = [
  { id: 'ready', label: 'Live data' },
  { id: 'empty', label: 'Empty' },
  { id: 'error', label: 'Error' },
];

function Header({ onRefresh, refreshing }) {
  return (
    <header className="topbar">
      <a className="brand" href="#" aria-label="Wattwise home">
        <span className="brand-mark" aria-hidden="true">w</span>
        <span>wattwise<span className="brand-period">.</span></span>
      </a>
      <div className="topbar-right">
        <span className="site-label"><span className="site-dot" />Riverside Offices</span>
        <span className="topbar-divider" />
        <button className="icon-button" type="button" aria-label="Refresh dashboard" onClick={onRefresh} disabled={refreshing}>
          <span className={refreshing ? 'refresh-icon is-spinning' : 'refresh-icon'} aria-hidden="true">↻</span>
        </button>
        <span className="avatar" aria-label="Signed in as Alex Morgan">AM</span>
      </div>
    </header>
  );
}

function PageHeading({ onRefresh, refreshing }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">MONDAY, OCTOBER 21, 2024 <span>·</span> BUILDING A</p>
        <h1>Energy overview</h1>
        <p className="page-subtitle">A clear view of your building’s energy, in real time.</p>
      </div>
      <button className="button button-primary" type="button" onClick={onRefresh} disabled={refreshing}>
        <span className={refreshing ? 'refresh-icon is-spinning' : 'refresh-icon'} aria-hidden="true">↻</span>
        {refreshing ? 'Updating…' : 'Refresh data'}
      </button>
    </div>
  );
}

function DashboardContent({ status, onRetry }) {
  if (status === 'loading') {
    return (
      <div className="state-panel loading-state" role="status" aria-live="polite">
        <span className="loading-spinner" aria-hidden="true" />
        <h2>Gathering your readings</h2>
        <p>Connecting to building sensors…</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-panel" role="alert">
        <span className="state-icon error-icon" aria-hidden="true">!</span>
        <h2>We couldn’t load your readings</h2>
        <p>Check your connection and try again. Your sensor data hasn’t been changed.</p>
        <button className="button button-primary" type="button" onClick={onRetry}>Try again</button>
      </div>
    );
  }

  if (status === 'empty') {
    return (
      <div className="state-panel">
        <span className="state-icon empty-icon" aria-hidden="true">⌁</span>
        <h2>No readings yet</h2>
        <p>When your sensors report in, energy usage and anomaly alerts will appear here.</p>
      </div>
    );
  }

  return (
    <>
      <section className="metrics-grid" aria-label="Energy summary">
        <MetricCard label="Energy consumed" value="284.6" unit="kWh" change="+8.2%" note="vs. yesterday" icon="ϟ" tone="mint" />
        <MetricCard label="Estimated cost" value="$42.68" unit="" change="−3.4%" note="vs. yesterday" icon="$" tone="blue" />
        <MetricCard label="Active sensors" value="18" unit="/ 20" change="+2" note="since last week" icon="⌁" tone="amber" />
        <MetricCard label="Anomalies today" value="2" unit="" change="−1" note="vs. yesterday" icon="!" tone="rose" />
      </section>
      <section className="sensor-section" aria-labelledby="sensors-heading">
        <div className="section-heading">
          <div>
            <h2 id="sensors-heading">Live sensor readings</h2>
            <p>Real-time power draw across your building</p>
          </div>
          <button className="select-button" type="button">All locations <span aria-hidden="true">⌄</span></button>
        </div>
        <div className="sensor-grid">{sensors.map((sensor) => <SensorCard key={sensor.id} sensor={sensor} />)}</div>
      </section>
      <AlertFeed alerts={alerts} />
    </>
  );
}

export default function App() {
  const [status, setStatus] = useState('loading');
  const [requestedState, setRequestedState] = useState('ready');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setStatus(requestedState), 650);
    return () => window.clearTimeout(timer);
  }, [requestedState, refreshKey]);

  function chooseState(nextState) {
    setStatus('loading');
    setRequestedState(nextState);
    setRefreshKey((key) => key + 1);
  }

  function refresh() {
    setStatus('loading');
    setRequestedState('ready');
    setRefreshKey((key) => key + 1);
  }

  return (
    <div className="app-shell">
      <Header onRefresh={refresh} refreshing={status === 'loading'} />
      <main className="dashboard">
        <PageHeading onRefresh={refresh} refreshing={status === 'loading'} />
        <div className="demo-toolbar" aria-label="Dashboard state examples">
          <span>Preview state</span>
          <div className="state-switcher">
            {demoStates.map((item) => (
              <button
                className={requestedState === item.id ? 'state-option selected' : 'state-option'}
                key={item.id}
                type="button"
                aria-pressed={requestedState === item.id}
                onClick={() => chooseState(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="demo-hint">Interactive demo</span>
        </div>
        <DashboardContent status={status} onRetry={refresh} />
        <footer className="dashboard-footer">
          <span><span className="footer-live-dot" />All systems operational</span>
          <span>Data refreshes every 30 seconds</span>
        </footer>
      </main>
    </div>
  );
}

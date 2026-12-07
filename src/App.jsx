import React, { useEffect, useState } from 'react';
import AlertFeed from './components/AlertFeed.jsx';
import MetricCard from './components/MetricCard.jsx';
import SensorCard from './components/SensorCard.jsx';
import {
  DEFAULT_OPERATOR_SESSION,
  SITE_DIRECTORY,
  authorizeSiteAccess,
  filterScopedRecords,
  formatOperatorBadge,
} from './security/accessControl.js';
import {
  redactSensitiveError,
  sanitizeAlert,
  sanitizeTelemetrySensor,
} from './security/telemetryGuard.js';

const rawSensors = [
  {
    id: 'sensor-01',
    siteId: 'building-a',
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
    siteId: 'building-a',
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
    siteId: 'building-a',
    name: 'Server room',
    location: 'Level 2 · IT suite',
    reading: '12.6',
    unit: 'kW',
    change: '+1.8%',
    trend: [34, 41, 38, 44, 40, 47, 42, 49, 46, 52, 48, 56],
    color: 'amber',
    status: 'Online',
  },
  {
    id: 'sensor-99',
    siteId: 'building-b',
    name: 'Restricted Transformer B2',
    location: 'Substation Vault',
    reading: '96.4',
    unit: 'kW',
    change: '+12.0%',
    trend: [40, 50, 62, 65, 70, 72],
    color: 'amber',
    status: 'Online',
  },
];

const rawAlerts = [
  {
    id: 'alert-01',
    siteId: 'building-a',
    severity: 'critical',
    title: 'Unusual consumption detected',
    detail: 'Main distribution board · 18% above expected',
    time: '2 min ago',
  },
  {
    id: 'alert-02',
    siteId: 'building-a',
    severity: 'warning',
    title: 'Power factor below threshold',
    detail: 'HVAC · East wing · Current reading 0.82',
    time: '14 min ago',
  },
  {
    id: 'alert-03',
    siteId: 'building-a',
    severity: 'info',
    title: 'Sensor connection restored',
    detail: 'Water heater · Level 1 · Back online',
    time: '38 min ago',
  },
  {
    id: 'alert-99',
    siteId: 'building-b',
    severity: 'critical',
    title: 'Cross-tenant breaker fault',
    detail: 'Substation Vault · Unauthorized to Building A operators',
    time: '1 min ago',
  },
];

const sensors = rawSensors.map(sanitizeTelemetrySensor).filter(Boolean);
const alerts = rawAlerts.map(sanitizeAlert).filter(Boolean);

const LOCATION_OPTIONS = [
  'All locations',
  'Level 1 · Electrical room',
  'Level 2 · IT suite',
  'Level 3 · Mechanical',
];

const demoStates = [
  { id: 'ready', label: 'Live data' },
  { id: 'empty', label: 'Empty' },
  { id: 'error', label: 'Error' },
  { id: 'forbidden', label: 'Denied (403)' },
];

const SIMULATED_RAW_GATEWAY_ERROR =
  'ECONNREFUSED mqtts://10.24.18.9:8883/v1/stream';

function Header({ onRefresh, refreshing, activeSiteName, operatorBadge }) {
  return (
    <header className="topbar">
      <a className="brand" href="#top" aria-label="Wattwise home">
        <span className="brand-mark" aria-hidden="true">w</span>
        <span>wattwise<span className="brand-period">.</span></span>
      </a>
      <div className="topbar-right">
        <span className="site-label"><span className="site-dot" />{activeSiteName}</span>
        <span className="topbar-divider" />
        <button className="icon-button" type="button" aria-label="Refresh dashboard" onClick={onRefresh} disabled={refreshing}>
          <span className={refreshing ? 'refresh-icon is-spinning' : 'refresh-icon'} aria-hidden="true">↻</span>
        </button>
        <span className="avatar" aria-label={operatorBadge.label} title={operatorBadge.label}>{operatorBadge.initials}</span>
      </div>
    </header>
  );
}

function PageHeading({ onRefresh, refreshing, activeSiteId, onSiteChange }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">MONDAY, OCTOBER 21, 2024 <span>·</span> {activeSiteId.toUpperCase()}</p>
        <h1>Energy overview</h1>
        <p className="page-subtitle">A clear view of your building’s energy, in real time.</p>
      </div>
      <div className="heading-actions">
        <label className="sr-only" htmlFor="site-selector">Select building scope</label>
        <select
          id="site-selector"
          className="select-button"
          value={activeSiteId}
          onChange={(event) => onSiteChange(event.target.value)}
        >
          {SITE_DIRECTORY.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
        <button className="button button-primary" type="button" onClick={onRefresh} disabled={refreshing}>
          <span className={refreshing ? 'refresh-icon is-spinning' : 'refresh-icon'} aria-hidden="true">↻</span>
          {refreshing ? 'Updating…' : 'Refresh data'}
        </button>
      </div>
    </div>
  );
}

function DashboardContent({
  status,
  accessResult,
  scopedSensors,
  scopedAlerts,
  locationFilter,
  onLocationChange,
  onRetry,
  onReturnToAuthorized,
}) {
  if (status === 'loading') {
    return (
      <div className="state-panel loading-state" role="status" aria-live="polite">
        <span className="loading-spinner" aria-hidden="true" />
        <h2>Gathering your readings</h2>
        <p>Verifying site scope and connecting to building sensors…</p>
      </div>
    );
  }

  if (status === 'forbidden' || !accessResult.allowed) {
    return (
      <div className="state-panel" role="alert">
        <span className="state-icon error-icon" aria-hidden="true">403</span>
        <h2>Access restricted for this site</h2>
        <p>{accessResult.reason || 'Your operator session is not authorized for the requested building.'}</p>
        <button className="button button-primary" type="button" onClick={onReturnToAuthorized}>
          Return to Building A
        </button>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-panel" role="alert">
        <span className="state-icon error-icon" aria-hidden="true">!</span>
        <h2>We couldn’t load your readings</h2>
        <p>{redactSensitiveError(SIMULATED_RAW_GATEWAY_ERROR, 'ERR-GW-402')}</p>
        <button className="button button-primary" type="button" onClick={onRetry}>Try again</button>
      </div>
    );
  }

  if (status === 'empty' || scopedSensors.length === 0) {
    return (
      <div className="state-panel">
        <span className="state-icon empty-icon" aria-hidden="true">⌁</span>
        <h2>No readings yet</h2>
        <p>When your authorized sensors report in, energy usage and anomaly alerts will appear here.</p>
      </div>
    );
  }

  return (
    <>
      <section className="metrics-grid" aria-label="Energy summary">
        <MetricCard label="Energy consumed" value="284.6" unit="kWh" change="+8.2%" note="vs. yesterday" icon="ϟ" tone="mint" />
        <MetricCard label="Estimated cost" value="$42.68" unit="" change="−3.4%" note="vs. yesterday" icon="$" tone="blue" />
        <MetricCard label="Active sensors" value="18" unit="/ 20" change="+2" note="since last week" icon="⌁" tone="amber" />
        <MetricCard label="Anomalies today" value={String(scopedAlerts.length)} unit="" change="−1" note="vs. yesterday" icon="!" tone="rose" />
      </section>
      <section className="sensor-section" aria-labelledby="sensors-heading">
        <div className="section-heading">
          <div>
            <h2 id="sensors-heading">Live sensor readings</h2>
            <p>Real-time power draw across your authorized building scope</p>
          </div>
          <label className="sr-only" htmlFor="location-filter">Filter by location</label>
          <select
            id="location-filter"
            className="select-button"
            value={locationFilter}
            onChange={(event) => onLocationChange(event.target.value)}
          >
            {LOCATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
        <div className="sensor-grid">{scopedSensors.map((sensor) => <SensorCard key={sensor.id} sensor={sensor} />)}</div>
      </section>
      <AlertFeed alerts={scopedAlerts} />
    </>
  );
}

export default function App() {
  const [status, setStatus] = useState('loading');
  const [requestedState, setRequestedState] = useState('ready');
  const [activeSiteId, setActiveSiteId] = useState('building-a');
  const [locationFilter, setLocationFilter] = useState('All locations');
  const [refreshKey, setRefreshKey] = useState(0);

  const accessResult = authorizeSiteAccess(DEFAULT_OPERATOR_SESSION, activeSiteId);
  const operatorBadge = formatOperatorBadge(DEFAULT_OPERATOR_SESSION);
  const activeSite = SITE_DIRECTORY.find((site) => site.id === activeSiteId) || SITE_DIRECTORY[0];

  const scopedSensors = filterScopedRecords(sensors, DEFAULT_OPERATOR_SESSION, activeSiteId, locationFilter);
  const scopedAlerts = filterScopedRecords(alerts, DEFAULT_OPERATOR_SESSION, activeSiteId);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!accessResult.allowed) {
        setStatus('forbidden');
      } else {
        setStatus(requestedState);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [requestedState, refreshKey, accessResult.allowed]);

  function chooseState(nextState) {
    setStatus('loading');
    if (nextState === 'forbidden') {
      setActiveSiteId('building-b');
    } else if (activeSiteId !== 'building-a') {
      setActiveSiteId('building-a');
    }
    setRequestedState(nextState);
    setRefreshKey((key) => key + 1);
  }

  function handleSiteChange(nextSiteId) {
    setStatus('loading');
    setActiveSiteId(nextSiteId);
    setLocationFilter('All locations');
    setRequestedState(nextSiteId === 'building-a' ? 'ready' : 'forbidden');
    setRefreshKey((key) => key + 1);
  }

  function refresh() {
    setStatus('loading');
    setActiveSiteId('building-a');
    setRequestedState('ready');
    setRefreshKey((key) => key + 1);
  }

  return (
    <div className="app-shell" id="top">
      <Header
        onRefresh={refresh}
        refreshing={status === 'loading'}
        activeSiteName={activeSite.name}
        operatorBadge={operatorBadge}
      />
      <main className="dashboard">
        <PageHeading
          onRefresh={refresh}
          refreshing={status === 'loading'}
          activeSiteId={activeSiteId}
          onSiteChange={handleSiteChange}
        />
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
          <span className="demo-hint">Scope-enforced demo</span>
        </div>
        <DashboardContent
          status={status}
          accessResult={accessResult}
          scopedSensors={scopedSensors}
          scopedAlerts={scopedAlerts}
          locationFilter={locationFilter}
          onLocationChange={setLocationFilter}
          onRetry={refresh}
          onReturnToAuthorized={refresh}
        />
        <footer className="dashboard-footer">
          <span><span className="footer-live-dot" />All systems operational</span>
          <span>Data refreshes every 30 seconds</span>
        </footer>
      </main>
    </div>
  );
}

import React from 'react';
import { sanitizeMetricTone } from '../security/telemetryGuard.js';

export default function MetricCard({ label, value, unit, change, note, icon, tone }) {
  const safeTone = sanitizeMetricTone(tone);

  return (
    <article className="metric-card">
      <div className="metric-card-top">
        <span className="metric-label">{label}</span>
        <span className={`metric-icon ${safeTone}`} aria-hidden="true">{icon}</span>
      </div>
      <div className="metric-value">{value}<span>{unit}</span></div>
      <div className="metric-foot">
        <span className={`change-pill ${change.startsWith('+') ? 'up' : 'down'}`}>{change}</span>
        <span className="metric-note">{note}</span>
      </div>
    </article>
  );
}

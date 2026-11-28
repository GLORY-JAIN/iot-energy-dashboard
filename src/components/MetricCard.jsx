import React from 'react';

export default function MetricCard({ label, value, unit, change, note, icon, tone }) {
  return (
    <article className="metric-card">
      <div className="metric-card-top">
        <span className="metric-label">{label}</span>
        <span className={`metric-icon ${tone}`} aria-hidden="true">{icon}</span>
      </div>
      <div className="metric-value">{value}<span>{unit}</span></div>
      <div className="metric-foot">
        <span className={`change-pill ${change.startsWith('+') ? 'up' : 'down'}`}>{change}</span>
        <span className="metric-note">{note}</span>
      </div>
    </article>
  );
}

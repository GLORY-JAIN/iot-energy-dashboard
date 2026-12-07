import React from 'react';
import { normalizeTrendValues, sanitizeSensorColor } from '../security/telemetryGuard.js';

function MiniChart({ values, color, label }) {
  const safeValues = normalizeTrendValues(values);
  const safeColor = sanitizeSensorColor(color);
  const denominator = Math.max(safeValues.length - 1, 1);
  const points = safeValues
    .map((value, index) => `${(index / denominator) * 100},${72 - value}`)
    .join(' ');

  return (
    <svg className="mini-chart" viewBox="0 0 100 72" preserveAspectRatio="none" role="img" aria-label={label}>
      <polyline className={`chart-line ${safeColor}`} points={points} />
    </svg>
  );
}

export default function SensorCard({ sensor }) {
  const safeColor = sanitizeSensorColor(sensor.color);

  return (
    <article className="sensor-card">
      <div className="sensor-card-heading">
        <div className="sensor-title-wrap">
          <span className={`sensor-icon ${safeColor}`} aria-hidden="true">⌁</span>
          <div>
            <h3>{sensor.name}</h3>
            <p>{sensor.location}</p>
          </div>
        </div>
        <span className="online-badge"><span />{sensor.status}</span>
      </div>
      <div className="sensor-reading-row">
        <div className="sensor-reading">{sensor.reading}<span> {sensor.unit}</span></div>
        <span className={`sensor-change ${sensor.change.startsWith('+') ? 'up' : 'down'}`}>{sensor.change}</span>
      </div>
      <MiniChart values={sensor.trend} color={safeColor} label={`${sensor.name} power trend`} />
      <div className="chart-caption"><span>12:00 AM</span><span>12:00 PM</span><span>NOW</span></div>
    </article>
  );
}

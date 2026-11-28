import React from 'react';

function MiniChart({ values, color, label }) {
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${72 - value}`).join(' ');

  return (
    <svg className="mini-chart" viewBox="0 0 100 72" preserveAspectRatio="none" role="img" aria-label={label}>
      <polyline className={`chart-line ${color}`} points={points} />
    </svg>
  );
}

export default function SensorCard({ sensor }) {
  return (
    <article className="sensor-card">
      <div className="sensor-card-heading">
        <div className="sensor-title-wrap">
          <span className={`sensor-icon ${sensor.color}`} aria-hidden="true">⌁</span>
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
      <MiniChart values={sensor.trend} color={sensor.color} label={`${sensor.name} power trend`} />
      <div className="chart-caption"><span>12:00 AM</span><span>12:00 PM</span><span>NOW</span></div>
    </article>
  );
}

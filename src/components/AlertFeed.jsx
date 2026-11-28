import React from 'react';

export default function AlertFeed({ alerts }) {
  return (
    <section className="panel alert-panel" aria-labelledby="alerts-heading">
      <div className="panel-heading">
        <div>
          <h2 id="alerts-heading">Anomaly alerts</h2>
          <p>Events that may need your attention</p>
        </div>
        <span className="alert-count">{alerts.length.toString().padStart(2, '0')}</span>
      </div>
      <div className="alert-list">
        {alerts.map((alert) => (
          <article className="alert-item" key={alert.id}>
            <span className={`alert-indicator ${alert.severity}`} aria-hidden="true">
              {alert.severity === 'critical' ? '!' : alert.severity === 'warning' ? '△' : 'i'}
            </span>
            <div className="alert-copy">
              <h3>{alert.title}</h3>
              <p>{alert.detail}</p>
            </div>
            <time>{alert.time}</time>
          </article>
        ))}
      </div>
      <button className="text-button" type="button">View all alerts <span aria-hidden="true">→</span></button>
    </section>
  );
}

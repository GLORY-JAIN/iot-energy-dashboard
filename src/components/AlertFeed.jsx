import React from 'react';
import { sanitizeAlertSeverity } from '../security/telemetryGuard.js';

export default function AlertFeed({ alerts, canAcknowledge = true }) {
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
        {alerts.map((alert) => {
          const safeSeverity = sanitizeAlertSeverity(alert.severity);
          return (
            <article className="alert-item" key={alert.id}>
              <span className={`alert-indicator ${safeSeverity}`} aria-hidden="true">
                {safeSeverity === 'critical' ? '!' : safeSeverity === 'warning' ? '△' : 'i'}
              </span>
              <div className="alert-copy">
                <h3>{alert.title}</h3>
                <p>{alert.detail}</p>
              </div>
              <time>{alert.time}</time>
            </article>
          );
        })}
      </div>
      <button
        className="text-button"
        type="button"
        disabled={!canAcknowledge}
        title={canAcknowledge ? 'Review all alerts' : 'Operator role required'}
      >
        View all alerts <span aria-hidden="true">→</span>
      </button>
    </section>
  );
}

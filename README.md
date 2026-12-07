# Wattwise energy overview

A responsive React dashboard concept for an IoT building-energy platform. It brings daily energy and cost summaries, live power readings from representative sensors, and anomaly alerts into one view.

## Run locally

```sh
npm install
npm run dev
```

Run `npm run build` to create the production bundle, `npm test` to execute security unit tests, and `npm run security:check` to verify CSP, unsafe DOM sinks, and secret hygiene across `src/` and `dist/`.

## State and component design

`App` owns the dashboard's request status (`loading`, `ready`, `empty`, `error`, or `forbidden`) and the selected preview scenario. The sensor readings and alert records are currently local demo fixtures sanitized through `src/security/telemetryGuard.js` and scoped through `src/security/accessControl.js`; when an API is connected, this is the boundary for fetching and owning the shared response state.

`MetricCard`, `SensorCard`, and `AlertFeed` are reusable, presentational components. `SensorCard` normalizes inline SVG trend coordinates to prevent malformed telemetry from breaking chart geometry.

Use the **Preview state** buttons or the building scope selector (`Building A` vs `Building B`) to inspect the loading transition, ready, empty, error-redaction, and `403` access-restricted experiences.

## Security review

See [SECURITY_REVIEW.md](./SECURITY_REVIEW.md) for the Day-12 threat model (5 assets, 3 threats, mitigations), audit across injection, broken access control, sensitive-data exposure, and secrets handling, plus the architectural trade-offs.

## Trade-off

The dashboard uses deterministic local fixtures instead of a backend, charting library, or global state package. That keeps this small view easy to run and makes all request and security states reproducible, while leaving backend JWT/RBAC enforcement and real-time transport for the next step.

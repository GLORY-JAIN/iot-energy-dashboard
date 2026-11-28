# Wattwise energy overview

A responsive React dashboard concept for an IoT building-energy platform. It brings daily energy and cost summaries, live power readings from representative sensors, and anomaly alerts into one view.

## Run locally

```sh
npm install
npm run dev
```

Run `npm run build` to create the production bundle.

## State and component design

`App` owns the dashboard's request status (`loading`, `ready`, `empty`, or `error`) and the selected preview scenario. The sensor readings and alert records are currently local demo fixtures; when an API is connected, this is the natural boundary for fetching and owning the shared response state. Keeping it above the content components means the loading, empty, and error views replace the same data region consistently.

`MetricCard`, `SensorCard`, and `AlertFeed` are reusable, presentational components. They receive data through props and don't own copies of shared dashboard state. `SensorCard` also composes a small inline trend chart. `Header` and `PageHeading` receive the refresh action as a callback.

Use the **Preview state** buttons to inspect the loading transition and the ready, empty, and error experiences. Refresh and retry return to the ready fixture.

## Trade-off

The dashboard uses deterministic local fixtures instead of a backend, charting library, or global state package. That keeps this small view easy to run and makes all request states reproducible, while leaving API integration and real-time transport for the next step. The small SVG trends are illustrative, not historical telemetry.

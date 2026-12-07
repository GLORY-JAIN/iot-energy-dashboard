# Day-12 Security Review — Wattwise IoT Energy Dashboard

**Context:** Frontend monitoring dashboard (`iot-energy-dashboard`) displaying building-level power draw (`kW` / `kWh`), inline SVG trend sparklines, and real-time anomaly alerts (`critical`, `warning`, `info`) for facilities operators.

---

## 1. Threat Model

### Five Core Assets
1. **Live & Historical Sensor Telemetry (`sensors`, `trend`, `reading`):** Real-time power draw (`kW`) and time-series arrays from critical infrastructure (Main distribution board, HVAC, Server room). Integrity loss causes false operational decisions or broken UI telemetry.
2. **Anomaly Alert Feed (`alerts`):** Critical, warning, and info events (power factor drops, unusual consumption spikes) that drive incident response. Tampering or suppression could mask electrical faults.
3. **Site & Facility Scope / Operator Session (`building-a`, `building-b`, `DEFAULT_OPERATOR_SESSION`):** Tenant/building boundaries (`Riverside Offices · Building A` vs `North Substation · Building B`) and operator role metadata.
4. **Telemetry Gateway & API Credentials (`.env`, MQTT/HTTPS tokens):** Credentials used to connect to IoT brokers or backend ingestion APIs (must stay server-side and out of `VITE_*` client bundles).
5. **Client DOM & SVG Rendering Surface (`index.html`, `SensorCard.jsx`, `AlertFeed.jsx`):** The browser execution context where untrusted sensor names, locations, or alert details are rendered.

### Three Primary Threats & Mitigations

| # | Threat | Impact on IoT Dashboard | Implemented & Recommended Mitigations |
|---|--------|------------------------|---------------------------------------|
| **T1** | **Telemetry / Alert Payload Injection & DOM/SVG Corruption (Tampering / XSS)** | A compromised IoT sensor or spoofed API payload injects markup (`<script>`, `<img onerror=...>`), control characters, or malformed trend arrays (`[NaN]`, single-point `0/0`) into sensor names, alert details, or `<polyline points="...">`, causing XSS or broken charts. | Added `src/security/telemetryGuard.js` (`sanitizeText`, `normalizeTrendValues`, `sanitizeTelemetrySensor`, `sanitizeAlert`) to strip control chars/angle brackets, enforce unit/severity/status allowlists, and clamp SVG trend points to `[0, 72]` with `>= 2` finite points. Added strict `Content-Security-Policy` meta tag in `index.html`. |
| **T2** | **Broken Access Control / Cross-Tenant IDOR (Elevation of Privilege)** | Unscoped site/location switching or hardcoded operator access lets a Building A operator inspect Building B substation telemetry (`Substation Vault`) or fault alerts without authorization. | Added `src/security/accessControl.js` (`authorizeSiteAccess`, `filterScopedRecords`) enforcing site-level RBAC before rendering sensors/alerts, plus an interactive **Building Scope** selector and **Denied (403)** preview state demonstrating blocked access to `building-b`. *(Production deployment must enforce the same check server-side via signed JWT claims.)* |
| **T3** | **Sensitive-Data Exposure & Client Secret Leakage (Information Disclosure)** | Raw gateway error strings leak internal broker IPs, ports, or credentials (`mqtts://10.24.18.9:8883`), full operator PII leaks into DOM `aria-label` attributes, or `VITE_*` secrets get bundled into `dist/`. | Added `redactSensitiveError` to mask internal IPs, broker URIs, and bearer tokens into correlation-coded messages; replaced full operator name in DOM with `formatOperatorBadge` (role + initials); added `.env.example` secret-boundary guidance and `scripts/security-check.mjs` to fail builds if secrets or unsafe DOM sinks appear in `src/` or `dist/`. |

---

## 2. Security Checklist Audit

| Area | Finding in Baseline | Action Taken |
|------|--------------------|--------------|
| **Injection** | React JSX escaped text, **but** `MiniChart` (`SensorCard.jsx`) divided by `values.length - 1` without checking array length or numeric validity (`NaN` in SVG `points`), incoming sensor/alert fields lacked schema/allowlist validation, and `index.html` had no CSP. | **Fixed:** Added `normalizeTrendValues`, `sanitizeTelemetrySensor`, `sanitizeAlert`, and strict CSP in `index.html`. |
| **Broken Access Control** | `App.jsx` hardcoded an unchecked operator (`Alex Morgan`) and had a non-functional `All locations` button with no site/tenant authorization boundary. | **Fixed & Demonstrated:** Added `authorizeSiteAccess` + `filterScopedRecords` (`building-a` allowed, `building-b` denied with `403` state) and allowlisted location filtering. |
| **Sensitive-Data Exposure** | Hardcoded operator full name in `aria-label` and no redaction layer to prevent internal broker IPs/URIs from reaching error UI states. | **Fixed & Demonstrated:** Added `redactSensitiveError` (demonstrated in the `Error` preview state masking `mqtts://10.24.18.9:8883/v1/stream`) and `formatOperatorBadge`. |
| **Secrets Handling** | `.gitignore` excluded `.env*`, and no secrets were committed, **but** no `.env.example` or automated `dist/` bundle secret scan existed to prevent `VITE_*` secret leakage. | **Fixed:** Added `.env.example` documenting server-only vs `VITE_*` boundaries and `npm run security:check` (`scripts/security-check.mjs`). |

---

## 3. Verification Commands & Test Output

```sh
npm test
npm run security:check
npm run build
```

Observed output:

```text
> iot-energy-dashboard@1.0.0 test
> node --test tests/*.test.mjs

TAP version 13
# Subtest: Injection defense: sanitizeText strips HTML tags, dangerous schemes, control chars, and bounds length
ok 1 - Injection defense: sanitizeText strips HTML tags, dangerous schemes, control chars, and bounds length
# Subtest: Injection defense: normalizeTrendValues prevents SVG NaN and clamps out-of-range telemetry
ok 2 - Injection defense: normalizeTrendValues prevents SVG NaN and clamps out-of-range telemetry
# Subtest: Injection defense: sanitizeTelemetrySensor & sanitizeAlert enforce strict allowlists and prototype safety
ok 3 - Injection defense: sanitizeTelemetrySensor & sanitizeAlert enforce strict allowlists and prototype safety
# Subtest: Broken access control: blocks cross-tenant access to Building B and filters scoped records
ok 4 - Broken access control: blocks cross-tenant access to Building B and filters scoped records
# Subtest: Sensitive-data exposure: redactSensitiveError masks broker credentials, IPs, and tokens
ok 5 - Sensitive-data exposure: redactSensitiveError masks broker credentials, IPs, and tokens
1..5
# tests 5
# pass 5
# fail 0

> iot-energy-dashboard@1.0.0 security:check
> node scripts/security-check.mjs

Security check passed: CSP present, 0 unsafe DOM sinks, 0 leaked secrets in src/ and dist/.
```

---

## 4. Trade-Off Note

1. **Client-side RBAC & fixture demonstration vs. full backend BFF:** Because this repository is currently a static React + Vite frontend without a backend server, `authorizeSiteAccess` and `sanitizeTelemetrySensor` enforce defense-in-depth at the UI boundary and safely demonstrate `403` cross-tenant blocking and error redaction locally. The trade-off is that client-side RBAC is **not** a substitute for server-side authorization: once connected to live telemetry APIs, the backend/BFF must re-verify operator JWT `authorizedSites` claims and keep all MQTT/API secrets off the client.
2. **CSP with Google Fonts vs. self-hosted fonts:** Keeping the existing typography (`DM Sans` and `Manrope`) required allowing `https://fonts.googleapis.com` and `https://fonts.gstatic.com` in `style-src`/`font-src`, rather than a completely air-gapped `'self'`-only CSP. Self-hosting those font files in `public/` is the recommended next step to eliminate external font requests and client IP/referrer exposure.
3. **Zero-dependency `node:test` + static scanner vs. third-party tooling:** Using Node 22's built-in test runner (`node --test`) and a lightweight script (`scripts/security-check.mjs`) avoids expanding `node_modules` attack surface while still guaranteeing regression tests on every build.

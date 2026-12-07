import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeTrendValues,
  redactSensitiveError,
  sanitizeAlert,
  sanitizeAlertSeverity,
  sanitizeMetricTone,
  sanitizeSensorColor,
  sanitizeTelemetrySensor,
  sanitizeText,
} from '../src/security/telemetryGuard.js';
import {
  DEFAULT_OPERATOR_SESSION,
  authorizeSiteAccess,
  filterScopedRecords,
  formatOperatorBadge,
} from '../src/security/accessControl.js';

test('Injection defense: sanitizeText strips HTML tags, dangerous schemes, control chars, and bounds length', () => {
  const malicious = '<script>alert("xss")</script>javascript:doEvil()\u0000\nMain   Board';
  const cleaned = sanitizeText(malicious, 40);
  assert.equal(cleaned.includes('<'), false);
  assert.equal(cleaned.includes('>'), false);
  assert.equal(cleaned.toLowerCase().includes('javascript:'), false);
  assert.equal(cleaned.includes('\u0000'), false);
  assert.equal(cleaned, 'alert("xss")doEvil() Main Board');
});

test('Injection defense: normalizeTrendValues prevents SVG NaN and clamps out-of-range telemetry', () => {
  assert.deepEqual(normalizeTrendValues([42]), [42, 42]);
  assert.deepEqual(normalizeTrendValues(['bad', -15, 25, 999, NaN]), [0, 25, 72]);
  assert.deepEqual(normalizeTrendValues(null), [36, 36]);
});

test('Injection defense: sanitizeTelemetrySensor & sanitizeAlert enforce strict allowlists and prototype safety', () => {
  const sensor = sanitizeTelemetrySensor({
    id: 's-1',
    siteId: 'building-a',
    name: '<b>Meter</b>',
    reading: 'Infinity',
    unit: 'BTC',
    color: 'red',
    status: 'Hacked',
    trend: [10],
  });
  assert.equal(sensor.name, 'Meter');
  assert.equal(sensor.reading, '0.0');
  assert.equal(sensor.unit, 'kW');
  assert.equal(sensor.color, 'mint');
  assert.equal(sensor.status, 'Offline');
  assert.deepEqual(sensor.trend, [10, 10]);
  assert.equal(sanitizeTelemetrySensor(['not-an-object']), null);

  const alert = sanitizeAlert({
    id: 'a-1',
    severity: 'root-shell',
    title: 'Alert <img src=x onerror=alert(1)>',
    detail: 'Line\x07break',
  });
  assert.equal(alert.severity, 'info');
  assert.equal(alert.title, 'Alert');
  assert.equal(alert.detail, 'Line break');

  assert.equal(sanitizeMetricTone('rose'), 'rose');
  assert.equal(sanitizeMetricTone('evil-class'), 'mint');
  assert.equal(sanitizeSensorColor('amber'), 'amber');
  assert.equal(sanitizeSensorColor('x" onclick="alert(1)'), 'mint');
  assert.equal(sanitizeAlertSeverity('critical'), 'critical');
  assert.equal(sanitizeAlertSeverity('injected'), 'info');
});

test('Broken access control: blocks cross-tenant access to Building B and filters scoped records', () => {
  const allowed = authorizeSiteAccess(DEFAULT_OPERATOR_SESSION, 'building-a');
  assert.equal(allowed.allowed, true);

  const denied = authorizeSiteAccess(DEFAULT_OPERATOR_SESSION, 'building-b');
  assert.equal(denied.allowed, false);

  const invalidId = authorizeSiteAccess(DEFAULT_OPERATOR_SESSION, '../etc/passwd');
  assert.equal(invalidId.allowed, false);

  const records = [
    { id: '1', siteId: 'building-a', location: 'Level 1 · Electrical room' },
    { id: '2', siteId: 'building-b', location: 'Substation Vault' },
  ];

  assert.equal(filterScopedRecords(records, DEFAULT_OPERATOR_SESSION, 'building-b').length, 0);
  assert.equal(filterScopedRecords(records, DEFAULT_OPERATOR_SESSION, 'building-a').length, 1);
});

test('Sensitive-data exposure: redactSensitiveError masks broker credentials, IPs, and tokens', () => {
  const raw = 'ECONNREFUSED mqtts://svc-telemetry:testpass@10.24.18.9:8883/v1/stream Bearer eyJhbGciOiJIUzI1NiJ9';
  const safe = redactSensitiveError(raw, 'ERR-GW-402');
  assert.equal(safe.includes('10.24.18.9'), false);
  assert.equal(safe.includes('testpass'), false);
  assert.equal(safe.includes('mqtts://'), false);
  assert.equal(safe.includes('ERR-GW-402'), true);

  const badge = formatOperatorBadge(DEFAULT_OPERATOR_SESSION);
  assert.equal(badge.initials, 'AM');
  assert.equal(badge.label.includes('Alex Morgan'), false);
});

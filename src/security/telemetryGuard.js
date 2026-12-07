const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const HTML_TAG_RE = /<[^>]*>/g;
const DANGEROUS_SCHEME_RE = /\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;

const ALLOWED_UNITS = new Set(['kW', 'kWh', 'W', 'A', 'V', 'Hz']);
const ALLOWED_COLORS = new Set(['mint', 'blue', 'amber']);
const ALLOWED_STATUSES = new Set(['Online', 'Offline', 'Degraded']);
const ALLOWED_SEVERITIES = new Set(['critical', 'warning', 'info']);
const ALLOWED_METRIC_TONES = new Set(['mint', 'blue', 'amber', 'rose']);

const SECRET_OR_HOST_RE =
  /(?:mqtts?|https?):\/\/[^\s]+|(?:bearer\s+[a-z0-9._-]+)|(?:(?:sk|pk|api|token|secret)[_-]?[a-z0-9]{8,})|(?:\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b)/gi;

function isPlainSafeObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
}

export function allowlistValue(value, allowlist, fallback) {
  return typeof value === 'string' && allowlist.has(value) ? value : fallback;
}

/**
 * Strips control characters, HTML markup, and dangerous URI schemes from untrusted telemetry strings.
 */
export function sanitizeText(value, maxLength = 80, fallback = 'Unknown') {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return fallback;
  }

  const cleaned = String(value)
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(HTML_TAG_RE, '')
    .replace(DANGEROUS_SCHEME_RE, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return fallback;
  }

  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}…` : cleaned;
}

/**
 * Normalizes SVG trend points to finite numbers within [0, 72] and at least 2 points.
 */
export function normalizeTrendValues(values, maxPoints = 60) {
  if (!Array.isArray(values)) {
    return [36, 36];
  }

  const valid = [];
  for (const rawPoint of values.slice(0, maxPoints)) {
    const point = Number(rawPoint);
    if (Number.isFinite(point)) {
      valid.push(Math.min(72, Math.max(0, point)));
    }
  }

  if (valid.length === 0) {
    return [36, 36];
  }
  if (valid.length === 1) {
    return [valid[0], valid[0]];
  }
  return valid;
}

export function sanitizeChange(value) {
  if (typeof value !== 'string') {
    return '0.0%';
  }

  const cleaned = value.trim();
  return /^[+\-−]?\d+(?:\.\d+)?%?$/.test(cleaned) ? cleaned : '0.0%';
}

export function sanitizeReading(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100000) {
    return '0.0';
  }
  return numeric.toFixed(1);
}

/**
 * Validates and sanitizes an incoming IoT sensor payload using own-property reads
 * to prevent XSS, invalid CSS classes, SVG NaN math, and prototype pollution.
 */
export function sanitizeTelemetrySensor(raw) {
  if (!isPlainSafeObject(raw)) {
    return null;
  }

  return {
    id: sanitizeText(readOwn(raw, 'id'), 32, 'sensor-unknown'),
    siteId: sanitizeText(readOwn(raw, 'siteId'), 32, 'building-a'),
    name: sanitizeText(readOwn(raw, 'name'), 48, 'Unnamed sensor'),
    location: sanitizeText(readOwn(raw, 'location'), 64, 'Unknown location'),
    reading: sanitizeReading(readOwn(raw, 'reading')),
    unit: allowlistValue(readOwn(raw, 'unit'), ALLOWED_UNITS, 'kW'),
    change: sanitizeChange(readOwn(raw, 'change')),
    trend: normalizeTrendValues(readOwn(raw, 'trend')),
    color: allowlistValue(readOwn(raw, 'color'), ALLOWED_COLORS, 'mint'),
    status: allowlistValue(readOwn(raw, 'status'), ALLOWED_STATUSES, 'Offline'),
  };
}

/**
 * Validates and sanitizes an incoming anomaly alert before rendering.
 */
export function sanitizeAlert(raw) {
  if (!isPlainSafeObject(raw)) {
    return null;
  }

  return {
    id: sanitizeText(readOwn(raw, 'id'), 32, 'alert-unknown'),
    siteId: sanitizeText(readOwn(raw, 'siteId'), 32, 'building-a'),
    severity: allowlistValue(readOwn(raw, 'severity'), ALLOWED_SEVERITIES, 'info'),
    title: sanitizeText(readOwn(raw, 'title'), 72, 'System notice'),
    detail: sanitizeText(readOwn(raw, 'detail'), 120, 'Details unavailable'),
    time: sanitizeText(readOwn(raw, 'time'), 24, 'Just now'),
  };
}

export function sanitizeMetricTone(tone) {
  return allowlistValue(tone, ALLOWED_METRIC_TONES, 'mint');
}

export function sanitizeSensorColor(color) {
  return allowlistValue(color, ALLOWED_COLORS, 'mint');
}

export function sanitizeAlertSeverity(severity) {
  return allowlistValue(severity, ALLOWED_SEVERITIES, 'info');
}

/**
 * Redacts internal hosts, broker URLs, IPs, and tokens from user-visible error text.
 */
export function redactSensitiveError(error, correlationId = 'ERR-TELEMETRY') {
  const rawMessage =
    typeof error === 'string'
      ? error
      : error && typeof error.message === 'string'
        ? error.message
        : '';

  if (!rawMessage) {
    return `Unable to load sensor readings (${correlationId}).`;
  }

  const redacted = rawMessage
    .replace(SECRET_OR_HOST_RE, '[redacted]')
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(HTML_TAG_RE, '')
    .trim();

  if (redacted.includes('[redacted]') || redacted.length > 140) {
    return `Sensor gateway connection failed (${correlationId}). Check network status and retry.`;
  }

  return `${redacted} (${correlationId})`;
}

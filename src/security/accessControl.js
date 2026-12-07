const VALID_SITE_ID_RE = /^[a-z0-9-]+$/;

export const SITE_DIRECTORY = [
  { id: 'building-a', name: 'Riverside Offices · Building A' },
  { id: 'building-b', name: 'North Substation · Building B' },
];

export const DEFAULT_OPERATOR_SESSION = Object.freeze({
  operatorId: 'op-104',
  initials: 'AM',
  role: 'facility-operator',
  authorizedSites: ['building-a'],
});

/**
 * Enforces site-level RBAC before sensor telemetry or anomaly alerts are exposed.
 */
export function authorizeSiteAccess(session, requestedSiteId) {
  if (!session || typeof session !== 'object') {
    return { allowed: false, reason: 'No active operator session.' };
  }

  if (typeof requestedSiteId !== 'string' || !VALID_SITE_ID_RE.test(requestedSiteId)) {
    return { allowed: false, reason: 'Invalid site identifier.' };
  }

  const allowedSites = Array.isArray(session.authorizedSites) ? session.authorizedSites : [];
  if (!allowedSites.includes(requestedSiteId)) {
    return {
      allowed: false,
      reason: 'Your operator role is not scoped to view telemetry for this building.',
    };
  }

  return { allowed: true, reason: '' };
}

/**
 * Filters sensor or alert records strictly to the authorized site and optional location filter.
 */
export function filterScopedRecords(records, session, siteId, locationFilter = 'All locations') {
  const access = authorizeSiteAccess(session, siteId);
  if (!access.allowed || !Array.isArray(records)) {
    return [];
  }

  return records.filter((record) => {
    if (!record || record.siteId !== siteId) {
      return false;
    }
    if (locationFilter && locationFilter !== 'All locations') {
      return record.location === locationFilter;
    }
    return true;
  });
}

/**
 * Returns a minimal operator label without leaking full PII when unauthenticated.
 */
export function formatOperatorBadge(session) {
  if (!session || typeof session.initials !== 'string') {
    return { initials: '??', label: 'Unauthenticated session' };
  }

  const safeInitials = session.initials.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'OP';
  return {
    initials: safeInitials,
    label: `Operator role: ${session.role || 'viewer'}`,
  };
}

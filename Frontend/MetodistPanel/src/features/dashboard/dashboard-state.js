export const DASHBOARD_BLOCKS = ['summary', 'attendance', 'popularRoutes', 'recentActivity', 'feedbackItems'];

export function createInitialDashboardData() {
  return {
    summary: [],
    attendance: {labels: [], values: [], note: ''},
    popularRoutes: [],
    recentActivity: [],
    feedbackItems: [],
  };
}

export function createInitialDashboardStates() {
  return Object.fromEntries(DASHBOARD_BLOCKS.map((key) => [key, {status: 'loading'}]));
}

export function createDashboardRetryHandler({setData, setStates, isCurrent = () => true}) {
  const pending = new Set();
  // `token` may be a factory: it is resolved only after the lock is taken, so
  // a rejected duplicate retry cannot advance the epoch of the accepted one.
  return async (key, request, mapResponse, tokenOrFactory) => {
    if (pending.has(key)) return false;
    pending.add(key);
    const token = typeof tokenOrFactory === 'function' ? tokenOrFactory() : tokenOrFactory;
    if (isCurrent(token)) setStates((current) => ({...current, [key]: {status: 'loading'}}));
    try {
      const value = mapResponse(await request());
      if (!isCurrent(token)) return false;
      setData((current) => ({...current, [key]: value}));
      setStates((current) => ({...current, [key]: {status: 'success'}}));
      return true;
    } catch {
      if (isCurrent(token)) setStates((current) => ({...current, [key]: {status: 'error'}}));
      return false;
    } finally {
      pending.delete(key);
    }
  };
}

// Initial results arrive one by one. Each carries the run token it was
// started with; a response from an older run or context is discarded.
export function createDashboardResultApplier({setData, setStates, isCurrent = () => true}) {
  return (key, result, mapResponse, token) => {
    if (!isCurrent(token)) return false;
    const resolved = dashboardResultStatus(result, mapResponse);
    setStates((current) => ({...current, [key]: {status: resolved.status}}));
    if (resolved.status === 'success') setData((current) => ({...current, [key]: resolved.value}));
    return resolved.status === 'success';
  };
}

export function dashboardResultStatus(result, mapResponse) {
  if (result.status === 'rejected') return {status: 'error'};
  try {
    return {status: 'success', value: mapResponse(result.value)};
  } catch {
    return {status: 'error'};
  }
}

export function resolveDashboardResults(results, maps) {
  const states = {};
  const data = {};
  for (const [key, result] of Object.entries(results)) {
    const resolved = dashboardResultStatus(result, maps[key]);
    states[key] = {status: resolved.status};
    if (resolved.status === 'success') data[key] = resolved.value;
  }
  return {states, data};
}

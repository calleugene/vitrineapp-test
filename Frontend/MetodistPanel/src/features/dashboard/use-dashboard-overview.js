import {useMemo, useState} from 'react';
import {dashboardApi} from '../../api';
import {createDashboardResultApplier, createDashboardRetryHandler, createInitialDashboardData, createInitialDashboardStates} from './dashboard-state';
import {mapDashboardActivities, mapDashboardAttendance, mapDashboardFeedbackItems, mapDashboardPopularRoutes, mapDashboardSummary} from './mappers';

const blockMaps = {
  summary: mapDashboardSummary,
  attendance: mapDashboardAttendance,
  popularRoutes: (response) => mapDashboardPopularRoutes(response?.routes),
  recentActivity: (response) => mapDashboardActivities(response?.activities),
  feedbackItems: (response) => mapDashboardFeedbackItems(response?.items),
};

const blockRequests = {
  summary: () => dashboardApi.summary(),
  attendance: () => dashboardApi.attendance('month'),
  popularRoutes: () => dashboardApi.popularRoutes(),
  recentActivity: () => dashboardApi.recentActivity(),
  feedbackItems: () => dashboardApi.feedback(),
};

export function useDashboardOverview({contextEpoch} = {}) {
  const [dashboardData, setDashboardData] = useState(createInitialDashboardData);
  const [dashboardStates, setDashboardStates] = useState(createInitialDashboardStates);
  const epochIdentity = contextEpoch?.identity?.() || 'static';
  const [renderedEpoch, setRenderedEpoch] = useState(epochIdentity);
  // Never expose a previous context's data, not even for the render in which
  // the switch is detected (render-phase setState alone is too late).
  const staleEpoch = renderedEpoch !== epochIdentity;

  if (staleEpoch) {
    setRenderedEpoch(epochIdentity);
    setDashboardData(createInitialDashboardData());
    setDashboardStates(createInitialDashboardStates());
  }

  const isCurrent = useMemo(
    () => (token) => contextEpoch ? contextEpoch.matches(token) : true,
    [contextEpoch],
  );
  const applyDashboardResult = useMemo(
    () => createDashboardResultApplier({setData: setDashboardData, setStates: setDashboardStates, isCurrent}),
    [isCurrent],
  );
  const loadBlock = useMemo(
    () => createDashboardRetryHandler({setData: setDashboardData, setStates: setDashboardStates, isCurrent}),
    [isCurrent],
  );

  const applyBlockResult = (key, result, mapResponse, token) =>
    applyDashboardResult(key, result, mapResponse ?? blockMaps[key], token);

  const applyDashboardResults = (results, tokens = {}) => {
    for (const [key, result] of Object.entries(results)) {
      applyBlockResult(key, result, undefined, tokens[key]);
    }
  };

  const retryDashboardBlock = (key, token) =>
    loadBlock(key, blockRequests[key], blockMaps[key], () => token ?? contextEpoch?.capture?.(key));

  return {
    dashboardData: staleEpoch ? createInitialDashboardData() : dashboardData,
    dashboardStates: staleEpoch ? createInitialDashboardStates() : dashboardStates,
    applyDashboardResult: applyBlockResult,
    applyDashboardResults,
    retryDashboardBlock,
  };
}

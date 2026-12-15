import {useMemo, useState} from 'react';
import {dashboardApi} from '../../api';
import {museumDataScope, readStoredSession} from '../../app/session-storage';
import {createDashboardRetryHandler, createInitialDashboardData, createInitialDashboardStates, resolveDashboardResults} from './dashboard-state';
import {mapDashboardActivities, mapDashboardFeedbackItems, mapDashboardPopularRoutes, mapDashboardSummary} from './mappers';

const blockMaps = {
  summary: mapDashboardSummary,
  popularRoutes: (response) => mapDashboardPopularRoutes(response?.routes),
  recentActivity: (response) => mapDashboardActivities(response?.activities),
  feedbackItems: (response) => mapDashboardFeedbackItems(response?.items),
};

const blockRequests = {
  summary: () => dashboardApi.summary(),
  popularRoutes: () => dashboardApi.popularRoutes(),
  recentActivity: () => dashboardApi.recentActivity(),
  feedbackItems: () => dashboardApi.feedback(),
};

const emptyData = createInitialDashboardData();
const loadingStates = createInitialDashboardStates();

export function useDashboardOverview(museumScope) {
  const [snapshot, setSnapshot] = useState(null);
  const loadBlock = useMemo(() => {
    const updateBlock = (field) => (update) => {
      if (museumDataScope(readStoredSession()) !== museumScope) return;
      setSnapshot((current) => current?.scope === museumScope
        ? {...current, [field]: update(current[field])}
        : current);
    };
    return createDashboardRetryHandler({setData: updateBlock('data'), setStates: updateBlock('states')});
  }, [museumScope]);

  const applyDashboardResults = (scope, {summaryResult, popularRoutesResult, activityResult, feedbackResult}) => {
    const results = {summary: summaryResult, popularRoutes: popularRoutesResult, recentActivity: activityResult, feedbackItems: feedbackResult};
    const resolved = resolveDashboardResults(results, blockMaps);
    setSnapshot((current) => ({
      scope,
      data: {...(current?.scope === scope ? current.data : emptyData), ...resolved.data},
      states: resolved.states,
    }));
  };

  const retryDashboardBlock = (key) => loadBlock(key, blockRequests[key], blockMaps[key]);
  const current = snapshot?.scope === museumScope ? snapshot : null;
  return {
    dashboardData: current?.data ?? emptyData,
    dashboardStates: current?.states ?? loadingStates,
    applyDashboardResults,
    retryDashboardBlock,
  };
}

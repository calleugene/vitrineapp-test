import {useState} from 'react';
import {dashboardApi, feedbackApi, notificationApi, routeApi} from '../api';
import {DASHBOARD_BLOCKS} from '../features/dashboard/dashboard-state';
import {useDashboardOverview} from '../features/dashboard/use-dashboard-overview';
import {mapRouteActivities, mapRouteSummaryData} from '../features/routes/mappers';
import {useRouteListData} from '../features/routes/use-route-list-data';
import {useMuseumProfile} from '../features/museum/use-museum-profile';
import {useFeedbackData} from '../features/feedback/use-feedback-data';
import {useNotificationData} from './use-notification-data';

const settled = (request) => Promise.resolve(request).then(
  (value) => ({status: 'fulfilled', value}),
  (reason) => ({status: 'rejected', reason}),
);

export function useDashboardData({
  selectedFeedbackId,
  setSelectedFeedbackId,
  contextEpoch,
}) {
  const {
    museumProfile,
    setMuseumProfile,
    resetMuseumProfile,
    saveMuseumProfile,
    museumProfileSaving,
    museumProfileError,
    museumProfileLoadState,
    loadMuseumProfile,
  } = useMuseumProfile();
  const {
    dashboardData,
    dashboardStates,
    applyDashboardResult,
    retryDashboardBlock,
  } = useDashboardOverview({contextEpoch});
  const {routeRows, routeSummary, routeActivities, applyRouteResults} = useRouteListData();
  const {feedbackMessages, applyFeedbackResult} = useFeedbackData({selectedFeedbackId, setSelectedFeedbackId});
  const {notificationItems, notificationUnreadCount, applyNotificationResult} = useNotificationData();
  const [applied, setApplied] = useState(() => new Map());
  const epochIdentity = contextEpoch?.identity?.() || 'static';

  const markApplied = (key, token) => {
    if (!contextEpoch?.matches(token)) return;
    // A state update (not a ref write) guarantees a render after the result is
    // published, even if the inner hook already committed in an earlier task.
    setApplied((current) => new Map(current).set(key, epochIdentity));
  };
  const scoped = (key, value, fallback) => applied.get(key) === epochIdentity ? value : fallback;

  // A direct profile retry (from the museum page) must publish too, not only
  // the initial dashboard batch, otherwise the scoped profile stays hidden.
  const loadMuseumProfileWithContext = async () => {
    const token = contextEpoch?.capture?.('museumProfile');
    const result = await loadMuseumProfile(() => !contextEpoch || contextEpoch.matches(token));
    if (result) markApplied('museumProfile', token);
    return result;
  };

  // Everything starts together, but each widget publishes its own result as
  // soon as it settles. Slow list endpoints never gate a ready dashboard card.
  const loadConnectedData = () => {
    const profileRequest = loadMuseumProfileWithContext();
    const jobs = {
      summary: {request: () => dashboardApi.summary()},
      popularRoutes: {request: () => dashboardApi.popularRoutes()},
      recentActivity: {request: () => dashboardApi.recentActivity()},
      feedbackItems: {request: () => dashboardApi.feedback()},
      routes: {request: () => routeApi.list()},
      routeSummary: {request: () => routeApi.summary()},
      routeActivities: {request: () => routeApi.recentActivity()},
      feedbackList: {request: () => feedbackApi.list()},
      notifications: {request: () => notificationApi.list()},
    };

    const tasks = Object.entries(jobs).map(([key, job]) => {
      const token = contextEpoch?.capture?.(key);
      return settled(job.request()).then((result) => {
        if (!contextEpoch?.matches(token)) return result;
        if (result.status === 'fulfilled') markApplied(key, token);

        if (DASHBOARD_BLOCKS.includes(key)) {
          applyDashboardResult(key, result, undefined, token);
        } else if (key === 'routes' || key === 'routeSummary' || key === 'routeActivities') {
          applyRouteResults({
            routesResult: key === 'routes' ? result : {status: 'rejected'},
            summaryResult: key === 'routeSummary' ? result : {status: 'rejected'},
            activityResult: key === 'routeActivities' ? result : {status: 'rejected'},
          });
        } else if (key === 'feedbackList') {
          applyFeedbackResult(result);
        } else if (key === 'notifications') {
          applyNotificationResult(result);
        }

        return result;
      });
    });

    return Promise.all([...tasks, profileRequest]).then(() => undefined);
  };

  return {
    loadConnectedData,
    museumProfile: scoped('museumProfile', museumProfile, null),
    setMuseumProfile,
    resetMuseumProfile,
    saveMuseumProfile,
    museumProfileSaving,
    museumProfileError,
    museumProfileLoadState,
    loadMuseumProfile: loadMuseumProfileWithContext,
    dashboardData,
    dashboardStates,
    retryDashboardBlock,
    routeRows: scoped('routes', routeRows, []),
    routeSummary: scoped('routeSummary', routeSummary, mapRouteSummaryData(null)),
    routeActivities: scoped('routeActivities', routeActivities, mapRouteActivities(null)),
    feedbackMessages: scoped('feedbackList', feedbackMessages, []),
    notificationItems: scoped('notifications', notificationItems, []),
    notificationUnreadCount: scoped('notifications', notificationUnreadCount, 0),
  };
}

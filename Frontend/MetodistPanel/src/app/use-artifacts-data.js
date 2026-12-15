import {useEffect, useEffectEvent, useRef, useState} from 'react';
import {artifactsApi, authApi} from '../api';
import {loadAllArtifacts} from './artifact-list-data';
import {museumDataScope, readStoredSession} from './session-storage';

const loadError = 'Не удалось загрузить экспонаты. Попробуйте ещё раз.';

export function useArtifactsData({
  session,
  isAuthenticated,
  onSessionRefresh,
  onUnauthorized,
  loadConnectedData,
}) {
  const [catalog, setCatalog] = useState(null);
  const requestVersion = useRef(0);
  const scope = museumDataScope(session);
  const current = catalog?.scope === scope ? catalog : null;
  const isMock = session?.isMock;

  const loadConnectedDataEvent = useEffectEvent(loadConnectedData);
  const onUnauthorizedEvent = useEffectEvent(onUnauthorized);
  const refreshUserEvent = useEffectEvent((user) => onSessionRefresh({...session, user}));
  const currentAccessToken = useEffectEvent(() => session?.accessToken);

  const loadArtifacts = async () => {
    if (!isAuthenticated || scope !== museumDataScope(readStoredSession())) return;
    const version = ++requestVersion.current;
    const canApply = () => version === requestVersion.current && scope === museumDataScope(readStoredSession());
    setCatalog({scope, loading: true, error: '', items: current?.items ?? []});
    try {
      const response = await loadAllArtifacts(artifactsApi.list);
      if (canApply()) setCatalog({scope, loading: false, error: '', items: response.artifacts ?? []});
    } catch {
      if (canApply()) setCatalog({scope, loading: false, error: loadError, items: []});
    }
  };

  useEffect(() => {
    const accessToken = currentAccessToken();
    if (!isAuthenticated || !accessToken) return;

    const version = ++requestVersion.current;
    let cancelled = false;
    const isCurrent = () => !cancelled && scope === museumDataScope(readStoredSession());
    const canApply = () => isCurrent() && version === requestVersion.current;
    const bootstrap = async () => {
      try {
        const [artifactsResponse, profile] = await Promise.all([
          loadAllArtifacts(artifactsApi.list),
          isMock ? null : authApi.me(accessToken),
          loadConnectedDataEvent(),
        ]);
        if (!isCurrent()) return;
        if (profile) refreshUserEvent(profile.user);
        if (canApply()) setCatalog({scope, loading: false, error: '', items: artifactsResponse.artifacts ?? []});
      } catch (error) {
        if (!isCurrent()) return;
        if (!isMock && error.message === 'unauthorized') {
          onUnauthorizedEvent();
        } else if (canApply()) {
          setCatalog({scope, loading: false, error: loadError, items: []});
        }
      }
    };

    void bootstrap();
    return () => { cancelled = true; };
  }, [isAuthenticated, scope, isMock]);

  return {
    artifacts: current?.items ?? [],
    artifactsLoading: isAuthenticated && (current?.loading ?? true),
    artifactsError: current?.error ?? '',
    loadArtifacts,
  };
}

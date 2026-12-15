import {useEffect, useEffectEvent, useState} from 'react';
import {artifactsApi, authApi} from '../api';
import {loadAllArtifacts} from './artifact-list-data';

const initialState = () => ({artifacts: [], loading: false, error: ''});
const emptyLoadingState = {artifacts: [], loading: true, error: ''};

export function useArtifactsData({
  session,
  isAuthenticated,
  onSessionRefresh,
  onUnauthorized,
  loadConnectedData,
  contextEpoch,
}) {
  const [state, setState] = useState(initialState);
  const loadConnectedDataEvent = useEffectEvent(loadConnectedData);
  const onUnauthorizedEvent = useEffectEvent(onUnauthorized);
  const refreshUserEvent = useEffectEvent((user) => onSessionRefresh({...session, user}));
  const currentAccessToken = useEffectEvent(() => session?.accessToken);
  const isMock = session?.isMock;
  const userId = session?.user?.id;
  const museumId = session?.user?.museum_id;
  const epochIdentity = contextEpoch?.identity?.() || 'static';
  const [renderedEpoch, setRenderedEpoch] = useState(epochIdentity);
  const staleEpoch = renderedEpoch !== epochIdentity;

  // Never show the previous museum's artifacts while a context switch renders.
  if (staleEpoch) {
    setRenderedEpoch(epochIdentity);
    setState(emptyLoadingState);
  }

  const visibleState = staleEpoch ? emptyLoadingState : state;
  const isCurrent = (token) => !contextEpoch || contextEpoch.matches(token);
  const commit = (token, patch) => {
    if (isCurrent(token)) setState((current) => ({...current, ...patch}));
  };
  const commitEvent = useEffectEvent(commit);
  const isCurrentEvent = useEffectEvent(isCurrent);
  const captureEvent = useEffectEvent((block) => contextEpoch?.capture?.(block));

  // The reload handler is a regular callback, so it uses direct helpers;
  // effect-event wrappers are reserved for the bootstrap effect below.
  const commitReload = (token, patch) => {
    if (isCurrent(token)) setState((current) => ({...current, ...patch}));
  };
  const loadArtifacts = async () => {
    // Bootstrap and reload share one block so a newer reload supersedes an
    // older bootstrap response in the same request stream.
    const token = contextEpoch?.capture?.('artifacts');
    commitReload(token, {loading: true, error: ''});
    try {
      const response = await loadAllArtifacts(artifactsApi.list);
      commitReload(token, {artifacts: response?.artifacts ?? [], error: ''});
      return response;
    } catch {
      commitReload(token, {
        artifacts: [],
        error: 'Не удалось загрузить экспонаты. Проверьте, что ArtifactsService запущен на 8081 порту.',
      });
      return null;
    } finally {
      commitReload(token, {loading: false});
    }
  };

  useEffect(() => {
    const accessToken = currentAccessToken();
    if (!isAuthenticated || !accessToken) {
      return undefined;
    }

    // Start dashboard loading here, but publish artifacts on their own response.
    const connectedData = loadConnectedDataEvent();
    Promise.resolve(connectedData).catch(() => {});
    const token = captureEvent('artifacts');

    const bootstrap = async () => {
      if (isMock) {
        try {
          const artifactsResponse = await loadAllArtifacts(artifactsApi.list);
          commitEvent(token, {artifacts: artifactsResponse?.artifacts ?? [], error: ''});
        } catch {
          commitEvent(token, {
            artifacts: [],
            error: 'Mock-пользователь вошёл без AuthService. ArtifactsService сейчас недоступен.',
          });
        } finally {
          commitEvent(token, {loading: false});
        }
        return;
      }

      try {
        const [meResponse, artifactsResponse] = await Promise.all([
          authApi.me(accessToken),
          loadAllArtifacts(artifactsApi.list),
        ]);
        if (!isCurrentEvent(token)) return;
        refreshUserEvent(meResponse.user);
        commitEvent(token, {artifacts: artifactsResponse?.artifacts ?? [], error: ''});
      } catch (error) {
        if (!isCurrentEvent(token)) return;
        if (error.message === 'unauthorized') {
          onUnauthorizedEvent();
          return;
        }
        commitEvent(token, {
          artifacts: [],
          error: 'Не удалось загрузить экспонаты. Проверьте, что AuthService и ArtifactsService доступны.',
        });
      } finally {
        commitEvent(token, {loading: false});
      }
    };

    commitEvent(token, {loading: true, error: ''});
    bootstrap();
    return undefined;
  }, [isAuthenticated, userId, museumId, isMock, epochIdentity]);

  const setArtifacts = (value) => setState((current) => ({
    ...current,
    artifacts: typeof value === 'function' ? value(current.artifacts) : value,
  }));
  const setArtifactsError = (value) => setState((current) => ({
    ...current,
    error: typeof value === 'function' ? value(current.error) : value,
  }));

  return {
    artifacts: visibleState.artifacts,
    artifactsLoading: visibleState.loading,
    artifactsError: visibleState.error,
    loadArtifacts,
    setArtifacts,
    setArtifactsError,
  };
}

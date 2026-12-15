import React from 'react';
import {Button, Card} from '@gravity-ui/uikit';
import {ArrowRight, Clock, FileText} from '@gravity-ui/icons';
import {dashboardActivityKey, resolveActivityArtifact} from './dashboard-activity-utils.js';
import './dashboard-activity.css';

function BlockState({state, onRetry, empty, children}) {
  if (state.status === 'loading') {
    return <div className="widget-skeleton" role="status" aria-label="Загружаем данные"><i /><i /><i /></div>;
  }
  if (state.status === 'error') {
    return (
      <div className="widget-state">
        <span className="widget-state-icon has-neutral-indicator"><FileText /></span>
        <p role="status">Не удалось загрузить данные.</p>
        <Button view="flat-secondary" onClick={onRetry}>Повторить</Button>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="widget-state">
        <span className="widget-state-icon"><Clock /></span>
        <p>Нет данных для отображения.</p>
      </div>
    );
  }
  return children;
}

function ArtifactLine({artifactState, onOpen, busy}) {
  if (artifactState.kind === 'none') return null;
  if (artifactState.kind === 'loading') {
    return <span className="dashboard-activity-artifact is-pending" aria-live="polite">Экспонат: проверяем…</span>;
  }
  if (artifactState.kind === 'unknown') {
    return <span className="dashboard-activity-artifact is-unknown">Экспонат: невозможно подтвердить</span>;
  }
  if (artifactState.kind === 'unavailable') {
    return <span className="dashboard-activity-artifact is-unavailable">Экспонат недоступен</span>;
  }
  return (
    <span className="dashboard-activity-artifact">
      <span className="dashboard-activity-artifact-label">Экспонат:</span>
      <span className="dashboard-activity-artifact-title" title={artifactState.title}>{artifactState.title}</span>
      <Button
        disabled={busy}
        type="button"
        view="flat-secondary"
        size="s"
        className="dashboard-activity-open"
        onClick={() => onOpen(artifactState.artifactId, 'artifact-content')}
        aria-label={`Открыть экспонат «${artifactState.title}» в кабинете`}
      >
        Открыть в кабинете
        <ArrowRight aria-hidden="true" />
      </Button>
    </span>
  );
}

export function DashboardActivity({activities, state, onRetry, artifacts, artifactsLoading, artifactsError, onOpen, busy}) {
  const items = Array.isArray(activities) ? activities : [];
  return (
    <Card className="panel dashboard-activity-panel" view="filled">
      <div className="panel-header">
        <h3><Clock aria-hidden="true" />Недавняя активность</h3>
      </div>
      <BlockState state={state} onRetry={onRetry} empty={!items.length}>
        <ul className="activity-feed dashboard-activity-feed" tabIndex={0} aria-label="Лента недавней активности">
          {items.map((activity, index) => {
            const artifactState = resolveActivityArtifact(activity, {artifacts, artifactsLoading, artifactsError});
            return (
              <li className="activity-feed-item dashboard-activity-item" key={dashboardActivityKey(activity, index)}>
                <div className="activity-feed-copy dashboard-activity-copy">
                  <strong className="dashboard-activity-title">{activity.title || '—'}</strong>
                  <span className="dashboard-activity-meta">{activity.meta || '—'}</span>
                  <ArtifactLine artifactState={artifactState} onOpen={onOpen} busy={busy} />
                </div>
              </li>
            );
          })}
        </ul>
      </BlockState>
    </Card>
  );
}

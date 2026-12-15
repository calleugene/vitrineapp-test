import React from 'react';
import {Button, Card, Icon, Label} from '@gravity-ui/uikit';
import {ArrowRight, CircleCheck, FileText, Pencil, Plus} from '@gravity-ui/icons';
import {
  formatWorklistDate,
  getWorklistEmptyState,
  selectWorklistArtifacts,
  worklistStatus,
} from './dashboard-worklist-utils.js';
import './dashboard-worklist.css';

function WorklistSkeleton() {
  return (
    <div className="widget-skeleton dashboard-worklist-skeleton" role="status" aria-label="Загружаем экспонаты для работы">
      <i />
      <i />
      <i />
    </div>
  );
}

function WorklistState({icon: IconComponent, tone = 'neutral', title, description, actionLabel, onAction, actionView = 'flat-secondary'}) {
  return (
    <div className="widget-state dashboard-worklist-state">
      <span className={`widget-state-icon ${tone === 'positive' ? 'is-positive' : ''}`} aria-hidden="true">
        <IconComponent />
      </span>
      <p className="dashboard-worklist-state-title">{title}</p>
      {description ? <span className="dashboard-worklist-state-text">{description}</span> : null}
      {actionLabel && onAction ? <Button view={actionView} size="m" onClick={onAction}>{actionLabel}</Button> : null}
    </div>
  );
}

function WorklistItem({artifact, onOpen, busy}) {
  const status = worklistStatus(artifact);
  const title = artifact?.title?.trim() || 'Без названия';
  const date = formatWorklistDate(artifact.updated_at, artifact.created_at);
  const isDraft = artifact.status === 'draft';
  const label = isDraft ? 'Продолжить редактирование' : 'Проверить перед публикацией';

  return (
    <li className="dashboard-worklist-item">
      <div className="dashboard-worklist-item-main">
        <div className="dashboard-worklist-item-head">
          <strong className="dashboard-worklist-title">{title}</strong>
          <Label theme={status.theme} size="s">{status.label}</Label>
        </div>
        <p className="dashboard-worklist-meta">
          <span>Обновлён: {date}</span>
        </p>
      </div>
      <div className="dashboard-worklist-actions">
        <Button disabled={busy} view="outlined" size="m" aria-label={`${label}: ${title}`} onClick={() => onOpen(artifact.id, isDraft ? 'artifact-content' : 'artifact-publish')}>
          {label}
          <Icon data={ArrowRight} size={16} aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

function WorklistContent({artifacts, artifactsLoading, artifactsError, onRetry, onCreate, onOpen, onList, busy}) {
  const items = selectWorklistArtifacts(artifacts);
  const emptyState = getWorklistEmptyState(artifacts);

  if (artifactsLoading) {
    return <WorklistSkeleton />;
  }
  if (artifactsError) {
    return (
      <WorklistState
        icon={FileText}
        title="Не удалось загрузить экспонаты"
        description="Проверьте соединение и попробуйте ещё раз."
        actionLabel="Повторить"
        onAction={onRetry}
      />
    );
  }
  if (items.length === 0 && emptyState === 'empty-museum') {
    return (
      <WorklistState
        icon={Plus}
        title="Пока нет экспонатов"
        description="Создайте первый экспонат, чтобы начать собирать музейную историю."
        actionLabel="Создать экспонат"
        onAction={onCreate}
        actionView="action"
      />
    );
  }
  if (items.length === 0) {
    return (
      <WorklistState
        icon={CircleCheck}
        tone="positive"
        title="Нет изменений к публикации"
        actionLabel="Открыть список экспонатов"
        onAction={onList}
      />
    );
  }
  return (
    <ul className="dashboard-worklist-list" aria-label="Экспонаты, требующие внимания">
      {items.map((artifact) => (
        <WorklistItem key={artifact.id} artifact={artifact} onOpen={onOpen} busy={busy} />
      ))}
    </ul>
  );
}

export function DashboardWorklist({artifacts, artifactsLoading, artifactsError, onRetry, onCreate, onOpen, onList, busy, selectionError}) {
  return (
    <Card className="panel dashboard-worklist-panel" view="filled" aria-busy={Boolean(artifactsLoading)}>
      <div className="panel-header dashboard-worklist-header">
        <div>
          <h3><Icon data={Pencil} size={18} aria-hidden="true" />Продолжить работу</h3>
          <p className="panel-subtitle">Последние черновики и опубликованные экспонаты с неопубликованными изменениями.</p>
        </div>
        <div className="dashboard-worklist-actions">
        <Button view="action" size="m" disabled={busy} onClick={onCreate}><Icon data={Plus} size={16} />Добавить экспонат</Button>
        <Button view="flat" size="m" onClick={onList}>
          Все экспонаты
          <Icon data={ArrowRight} size={16} aria-hidden="true" />
        </Button>
        </div>
      </div>
      {selectionError && <p role="alert" className="workbench-error">{selectionError}</p>}
      <WorklistContent
        busy={busy}
        artifacts={artifacts}
        artifactsLoading={artifactsLoading}
        artifactsError={artifactsError}
        onRetry={onRetry}
        onCreate={onCreate}
        onOpen={onOpen}
        onList={onList}
      />
    </Card>
  );
}

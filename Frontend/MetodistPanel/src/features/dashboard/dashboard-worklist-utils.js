const WORKLIST_LIMIT = 3;
const worklistDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

function timestamp(value) {
  if (!value) return Number.NEGATIVE_INFINITY;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY;
}

function lastChanged(updated, created) {
  const value = timestamp(updated);
  return Number.isFinite(value) ? value : timestamp(created);
}

export function isWorklistArtifact(artifact) {
  if (!artifact || artifact.status === 'archived') return false;
  if (artifact.status === 'draft') return true;
  return artifact.status === 'published' && artifact.has_unpublished_changes === true;
}

export function compareArtifactsByRecent(a, b) {
  const left = lastChanged(a?.updated_at, a?.created_at);
  const right = lastChanged(b?.updated_at, b?.created_at);
  return left === right ? String(a?.title || '').localeCompare(String(b?.title || ''), 'ru') : right - left;
}

export function selectWorklistArtifacts(artifacts, limit = WORKLIST_LIMIT) {
  if (!Array.isArray(artifacts)) return [];
  return artifacts
    .filter((artifact) => artifact?.id && isWorklistArtifact(artifact))
    .sort(compareArtifactsByRecent)
    .slice(0, limit);
}

export function getWorklistEmptyState(artifacts) {
  const items = Array.isArray(artifacts) ? artifacts : [];
  const hasAnyArtifacts = items.length > 0;
  if (!hasAnyArtifacts) return 'empty-museum';
  return 'all-up-to-date';
}

export function formatWorklistDate(updated, created) {
  const time = lastChanged(updated, created);
  if (!Number.isFinite(time)) return 'Дата не указана';
  return worklistDateFormatter.format(time);
}

export function worklistStatus(artifact) {
  if (artifact?.status === 'published' && artifact?.has_unpublished_changes) {
    return {label: 'Есть изменения', theme: 'success'};
  }
  if (artifact?.status === 'draft') {
    return {label: 'Черновик', theme: 'warning'};
  }
  return {label: 'Актуален', theme: 'neutral'};
}

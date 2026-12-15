export function resolveActivityArtifact(activity, {artifacts, artifactsLoading, artifactsError}) {
  const artifactId = activity?.artifact_id ?? activity?.artifactId ?? null;
  if (!artifactId) {
    return {kind: 'none', artifactId: null, title: ''};
  }
  if (artifactsLoading) {
    return {kind: 'loading', artifactId, title: ''};
  }
  if (artifactsError) {
    return {kind: 'unknown', artifactId, title: ''};
  }
  const list = Array.isArray(artifacts) ? artifacts : [];
  const artifact = list.find((item) => item?.id === artifactId);
  if (!artifact) {
    return {kind: 'unavailable', artifactId, title: ''};
  }
  return {kind: 'available', artifactId, title: artifact.title || 'Без названия'};
}

export function dashboardActivityKey(activity, index) {
  if (activity?.id) return String(activity.id);
  return `activity-${index}`;
}

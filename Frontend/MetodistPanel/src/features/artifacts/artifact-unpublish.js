export function canUnpublishArtifact(artifact) {
  return Boolean(artifact?.id && artifact.status === 'published' && Number(artifact.published_revision) > 0);
}

export function applyUnpublishSuccess(artifact) {
  if (!artifact) return artifact;
  return {
    ...artifact,
    status: 'draft',
    published_revision: 0,
    public_url: '',
    has_unpublished_changes: true,
  };
}

export function shouldApplyArtifactResult(requestedArtifactId, currentArtifactId) {
  return Boolean(requestedArtifactId) && requestedArtifactId === currentArtifactId;
}

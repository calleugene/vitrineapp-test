import assert from 'node:assert/strict';
import test from 'node:test';

import {applyUnpublishSuccess, canUnpublishArtifact, shouldApplyArtifactResult} from './artifact-unpublish.js';

test('unpublish action is available only for confirmed published artifact', () => {
  assert.equal(canUnpublishArtifact({id: 'a1', status: 'published', published_revision: 2}), true);
  assert.equal(canUnpublishArtifact({id: 'a1', status: 'published', published_revision: 0}), false);
  assert.equal(canUnpublishArtifact({id: 'a1', status: 'draft', published_revision: 2}), false);
  assert.equal(canUnpublishArtifact({id: 'a1', status: 'archived', published_revision: 2}), false);
  assert.equal(canUnpublishArtifact(null), false);
});

test('unpublish success hides public delivery markers but keeps artifact identity', () => {
  const before = {
    id: 'a1',
    title: 'Mona Lisa',
    status: 'published',
    published_revision: 4,
    draft_revision: 4,
    public_url: 'https://vitrineapp.ru/exhibits/ABCDE',
    public_code: 'ABCDE',
    has_unpublished_changes: false,
  };
  const after = applyUnpublishSuccess(before);
  assert.deepEqual(after, {
    ...before,
    status: 'draft',
    published_revision: 0,
    public_url: '',
    has_unpublished_changes: true,
  });
  assert.equal(before.status, 'published'); // no mutation
});

test('stale artifact responses are ignored after navigation to another artifact', () => {
  assert.equal(shouldApplyArtifactResult('a1', 'a1'), true);
  assert.equal(shouldApplyArtifactResult('a1', 'a2'), false);
  assert.equal(shouldApplyArtifactResult('', 'a1'), false);
});

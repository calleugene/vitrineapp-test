import assert from 'node:assert/strict';
import test from 'node:test';

import {
  compareArtifactsByRecent,
  formatWorklistDate,
  getWorklistEmptyState,
  isWorklistArtifact,
  selectWorklistArtifacts,
  worklistStatus,
} from './dashboard-worklist-utils.js';

test('selects only draft and published-with-changes artifacts, excludes archived', () => {
  const artifacts = [
    {id: 'draft', status: 'draft', updated_at: '2026-05-01T10:00:00Z'},
    {id: 'pub-clean', status: 'published', has_unpublished_changes: false, updated_at: '2026-05-02T10:00:00Z'},
    {id: 'pub-dirty', status: 'published', has_unpublished_changes: true, updated_at: '2026-05-03T10:00:00Z'},
    {id: 'archived', status: 'archived', updated_at: '2026-05-04T10:00:00Z'},
    {id: 'published-missing-flag', status: 'published', updated_at: '2026-05-05T10:00:00Z'},
  ];

  assert.deepEqual(selectWorklistArtifacts(artifacts).map((item) => item.id), ['pub-dirty', 'draft']);
  assert.equal(isWorklistArtifact({status: 'draft'}), true);
  assert.equal(isWorklistArtifact({status: 'published', has_unpublished_changes: true}), true);
  assert.equal(isWorklistArtifact({status: 'published', has_unpublished_changes: false}), false);
  assert.equal(isWorklistArtifact({status: 'archived'}), false);
});

test('sorts by updated_at desc, then created_at, and tolerates invalid/missing dates', () => {
  const artifacts = [
    {id: 'invalid', status: 'draft', updated_at: 'not-a-date', created_at: '2026-04-01T10:00:00Z'},
    {id: 'created-only', status: 'draft', created_at: '2026-05-01T10:00:00Z'},
    {id: 'newest', status: 'draft', updated_at: '2026-06-01T10:00:00Z', created_at: '2026-01-01T10:00:00Z'},
    {id: 'middle', status: 'published', has_unpublished_changes: true, updated_at: '2026-05-15T10:00:00Z'},
    {id: 'no-dates', status: 'draft'},
  ];

  assert.deepEqual(selectWorklistArtifacts(artifacts, 10).map((item) => item.id), [
    'newest',
    'middle',
    'created-only',
    'invalid',
    'no-dates',
  ]);
  assert.equal(compareArtifactsByRecent({updated_at: 'bad'}, {updated_at: 'also-bad'}), 0);
});

test('limits worklist to 3 most recent items', () => {
  const artifacts = [
    {id: '1', status: 'draft', updated_at: '2026-01-01T00:00:00Z'},
    {id: '2', status: 'draft', updated_at: '2026-02-01T00:00:00Z'},
    {id: '3', status: 'draft', updated_at: '2026-03-01T00:00:00Z'},
    {id: '4', status: 'draft', updated_at: '2026-04-01T00:00:00Z'},
  ];

  assert.deepEqual(selectWorklistArtifacts(artifacts).map((item) => item.id), ['4', '3', '2']);
  assert.deepEqual(selectWorklistArtifacts(artifacts, 2).map((item) => item.id), ['4', '3']);
});

test('distinguishes empty museum from all-up-to-date museum', () => {
  assert.equal(getWorklistEmptyState([]), 'empty-museum');
  assert.equal(getWorklistEmptyState(null), 'empty-museum');
  assert.equal(getWorklistEmptyState([{id: 'a', status: 'archived'}]), 'all-up-to-date');
  assert.equal(getWorklistEmptyState([{id: 'a', status: 'published', has_unpublished_changes: false}]), 'all-up-to-date');
  assert.equal(getWorklistEmptyState([{id: 'a', status: 'published'}]), 'all-up-to-date');
});

test('maps status labels and formats dates defensively', () => {
  assert.deepEqual(worklistStatus({status: 'draft'}), {label: 'Черновик', theme: 'warning'});
  assert.deepEqual(worklistStatus({status: 'published', has_unpublished_changes: true}), {label: 'Есть изменения', theme: 'success'});
  assert.deepEqual(worklistStatus({status: 'published'}), {label: 'Актуален', theme: 'neutral'});

  assert.equal(formatWorklistDate('not-a-date'), 'Дата не указана');
  assert.equal(formatWorklistDate(undefined), 'Дата не указана');
  assert.match(formatWorklistDate('2026-05-15T10:00:00Z'), /2026/);
});

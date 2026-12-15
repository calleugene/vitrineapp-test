import test from 'node:test';
import assert from 'node:assert/strict';
import {mapDashboardActivities} from './mappers.js';
import {dashboardActivityKey, resolveActivityArtifact} from './dashboard-activity-utils.js';

test('mapDashboardActivities preserves ids and artifact ids', () => {
  const items = mapDashboardActivities([
    {id: 'evt-1', artifact_id: 'art-1', title: 'Опубликован экспонат', created_at: '2026-05-20T10:00:00Z'},
    {id: 'evt-2', title: 'Событие без экспоната'},
  ]);
  assert.equal(items[0].id, 'evt-1');
  assert.equal(items[0].artifact_id, 'art-1');
  assert.equal(items[0].title, 'Опубликован экспонат');
  assert.match(items[0].meta, /2026|20/);
  assert.equal(items[1].id, 'evt-2');
  assert.equal(items[1].artifact_id, null);
});

test('mapDashboardActivities keeps duplicate titles as separate items with own ids', () => {
  const items = mapDashboardActivities([
    {id: 'evt-1', artifact_id: 'art-1', title: 'Экспонат обновлён', created_at: '2026-05-20T10:00:00Z'},
    {id: 'evt-2', artifact_id: 'art-2', title: 'Экспонат обновлён', created_at: '2026-05-20T10:05:00Z'},
  ]);
  assert.equal(items.length, 2);
  assert.notEqual(dashboardActivityKey(items[0], 0), dashboardActivityKey(items[1], 1));
  assert.equal(items[0].title, items[1].title);
  assert.notEqual(items[0].artifact_id, items[1].artifact_id);
});

test('resolveActivityArtifact waits for artifact catalog loading', () => {
  const state = resolveActivityArtifact({artifact_id: 'art-1'}, {artifacts: [], artifactsLoading: true, artifactsError: ''});
  assert.deepEqual(state, {kind: 'loading', artifactId: 'art-1', title: ''});
});

test('resolveActivityArtifact reports unavailable artifact from authorized catalog', () => {
  const state = resolveActivityArtifact({artifact_id: 'art-missing'}, {artifacts: [{id: 'art-1', title: 'Есть'}], artifactsLoading: false, artifactsError: ''});
  assert.deepEqual(state, {kind: 'unavailable', artifactId: 'art-missing', title: ''});
});

test('resolveActivityArtifact reports unknown when catalog cannot be confirmed', () => {
  const state = resolveActivityArtifact({artifact_id: 'art-1'}, {artifacts: [], artifactsLoading: false, artifactsError: 'boom'});
  assert.deepEqual(state, {kind: 'unknown', artifactId: 'art-1', title: ''});
});

test('resolveActivityArtifact resolves confirmed artifact title', () => {
  const state = resolveActivityArtifact({artifact_id: 'art-1'}, {artifacts: [{id: 'art-1', title: 'Письмо'}], artifactsLoading: false, artifactsError: ''});
  assert.deepEqual(state, {kind: 'available', artifactId: 'art-1', title: 'Письмо'});
});

test('resolveActivityArtifact ignores events without artifact reference', () => {
  const state = resolveActivityArtifact({id: 'evt-1', title: 'Системное событие'}, {artifacts: [{id: 'art-1', title: 'Письмо'}], artifactsLoading: false, artifactsError: ''});
  assert.deepEqual(state, {kind: 'none', artifactId: null, title: ''});
});

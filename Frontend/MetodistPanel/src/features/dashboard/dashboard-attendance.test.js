import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ATTENDANCE_PERIOD,
  getAttendanceEmptyMessage,
  getAttendanceRangeMeta,
  getAttendanceZeroMessage,
  normalizeDashboardAttendance,
} from './dashboard-attendance.js';

test('attendance default period is current calendar month selection', () => {
  assert.equal(DEFAULT_ATTENDANCE_PERIOD, 'month');
});

test('attendance range meta treats backend to as exclusive and exposes inclusive UI boundary', () => {
  const range = getAttendanceRangeMeta({
    meta: {from: '2026-05-01T00:00:00Z', to: '2026-06-01T00:00:00Z', timezone: 'UTC'},
  });
  assert.deepEqual(range, {
    from: '2026-05-01',
    toExclusive: '2026-06-01',
    toInclusive: '2026-05-31',
    timezone: 'UTC',
    label: '2026-05-01 — 2026-05-31 (UTC, включительно)',
  });
});

test('attendance range meta keeps UTC boundaries precise', () => {
  const range = getAttendanceRangeMeta({
    meta: {from: '2026-05-11T00:00:00Z', to: '2026-05-18T00:00:00Z', timezone: 'UTC'},
  });
  assert.equal(range.toInclusive, '2026-05-17');
  assert.match(range.label, /включительно/);
});

test('normalizeDashboardAttendance handles empty arrays as empty state', () => {
  assert.deepEqual(normalizeDashboardAttendance({labels: [], values: [], note: ''}), {
    status: 'empty',
    labels: [],
    values: [],
    note: '',
    range: {from: '', toExclusive: '', toInclusive: '', timezone: 'UTC', label: ''},
  });
});

test('normalizeDashboardAttendance handles missing arrays as empty state with note fallback', () => {
  const normalized = normalizeDashboardAttendance({note: 'Нет данных'});
  assert.equal(normalized.status, 'empty');
  assert.equal(normalized.note, 'Нет данных');
});

test('normalizeDashboardAttendance marks all-zero series separately', () => {
  const normalized = normalizeDashboardAttendance({labels: ['Пн', 'Вт'], values: [0, 0]});
  assert.equal(normalized.status, 'zero');
  assert.deepEqual(normalized.values, [0, 0]);
});

test('normalizeDashboardAttendance marks malformed payload as invalid', () => {
  assert.equal(normalizeDashboardAttendance({labels: ['Пн'], values: [1, 2]}).status, 'invalid');
  assert.equal(normalizeDashboardAttendance({labels: ['Пн'], values: ['1']}).status, 'invalid');
  assert.equal(normalizeDashboardAttendance({labels: ['Пн'], values: [-1]}).status, 'invalid');
});

test('empty/zero messages are period-specific', () => {
  assert.match(getAttendanceEmptyMessage('week'), /неделю/);
  assert.match(getAttendanceEmptyMessage('year'), /год/);
  assert.match(getAttendanceZeroMessage('month'), /месяц/);
});

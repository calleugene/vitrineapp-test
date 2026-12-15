import assert from 'node:assert/strict';
import test from 'node:test';

import {buildVisitorsDateRange, formatVisitorsPeriodLabel, isSameVisitorsPeriod} from './utils.js';

test('buildVisitorsDateRange validates empty dates', () => {
  assert.deepEqual(buildVisitorsDateRange({fromDate: '', toDate: ''}), {error: 'Укажите дату начала и конца периода.'});
  assert.deepEqual(buildVisitorsDateRange({fromDate: '2026-05-01', toDate: ''}), {error: 'Укажите дату начала и конца периода.'});
});

test('buildVisitorsDateRange rejects invalid calendar dates', () => {
  assert.deepEqual(buildVisitorsDateRange({fromDate: '2026-02-30', toDate: '2026-03-01'}), {error: 'Введите корректные календарные даты.'});
  assert.deepEqual(buildVisitorsDateRange({fromDate: '2026-13-01', toDate: '2026-13-02'}), {error: 'Введите корректные календарные даты.'});
  assert.deepEqual(buildVisitorsDateRange({fromDate: 'nope', toDate: '2026-03-01'}), {error: 'Введите корректные календарные даты.'});
});

test('buildVisitorsDateRange rejects reversed order', () => {
  assert.deepEqual(buildVisitorsDateRange({fromDate: '2026-05-10', toDate: '2026-05-09'}), {error: 'Дата начала не может быть позже даты конца.'});
});

test('buildVisitorsDateRange allows one day and rejects ranges longer than 366 days', () => {
  const oneDay = buildVisitorsDateRange({fromDate: '2026-05-10', toDate: '2026-05-10'});
  assert.equal(oneDay.error, undefined);
  assert.equal(oneDay.range.inclusiveDays, 1);

  const maxDays = buildVisitorsDateRange({fromDate: '2026-01-01', toDate: '2027-01-01'}); // 366 inclusive days
  assert.equal(maxDays.error, undefined);
  assert.equal(maxDays.range.inclusiveDays, 366);

  const tooLong = buildVisitorsDateRange({fromDate: '2026-01-01', toDate: '2027-01-02'}); // 367 inclusive days
  assert.deepEqual(tooLong, {error: 'Период не может превышать 366 дней.'});
});

test('buildVisitorsDateRange returns RFC3339 UTC boundaries with next-midnight exclusive upper bound', () => {
  const result = buildVisitorsDateRange({fromDate: '2026-05-01', toDate: '2026-05-10'});
  assert.deepEqual(result.range, {
    fromDate: '2026-05-01',
    toDate: '2026-05-10',
    from: '2026-05-01T00:00:00Z',
    to: '2026-05-11T00:00:00Z',
    timezone: 'UTC',
    inclusiveDays: 10,
  });

  const singleDay = buildVisitorsDateRange({fromDate: '2026-02-28', toDate: '2026-02-28'});
  assert.equal(singleDay.range.from, '2026-02-28T00:00:00Z');
  assert.equal(singleDay.range.to, '2026-03-01T00:00:00Z');
});

test('period helpers keep preset/custom labels and equality stable', () => {
  assert.equal(formatVisitorsPeriodLabel({mode: 'preset', preset: 'month'}), 'Месяц');
  assert.equal(
    formatVisitorsPeriodLabel({mode: 'custom', range: {fromDate: '2026-05-01', toDate: '2026-05-10'}}),
    '2026-05-01 — 2026-05-10 (UTC, включительно)',
  );

  const a = {mode: 'custom', range: {from: '2026-05-01T00:00:00Z', to: '2026-05-11T00:00:00Z', timezone: 'UTC'}};
  const b = {mode: 'custom', range: {from: '2026-05-01T00:00:00Z', to: '2026-05-11T00:00:00Z', timezone: 'UTC'}};
  const c = {mode: 'custom', range: {from: '2026-05-01T00:00:00Z', to: '2026-05-12T00:00:00Z', timezone: 'UTC'}};
  assert.equal(isSameVisitorsPeriod(a, b), true);
  assert.equal(isSameVisitorsPeriod(a, c), false);
  assert.equal(isSameVisitorsPeriod({mode: 'preset', preset: 'week'}, {mode: 'preset', preset: 'week'}), true);
  assert.equal(isSameVisitorsPeriod({mode: 'preset', preset: 'week'}, {mode: 'preset', preset: 'month'}), false);
});

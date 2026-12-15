import assert from 'node:assert/strict';
import test from 'node:test';
import {formatRangeLabel, formatVisitorDelta, mapDashboardAttendance, mapDashboardSummary} from './mappers.js';

test('zero, null, absent and unavailable summary fields stay distinct', () => {
  const [visitors, duration, progress, rating] = mapDashboardSummary({
    visitors_per_month: 0,
    deltas: {visitors_per_month: 0},
    avg_route_duration_minutes: null,
    avg_progress_percent: 0,
    availability: {museum_rating: 'feedback_source_unavailable'},
  });
  assert.deepEqual([visitors.value, visitors.delta], ['0', '0%']);
  assert.equal(duration.value, 'Пока нет данных');
  assert.equal(progress.value, '0%');
  assert.equal(rating.value, 'Данные временно недоступны');
  assert.doesNotMatch(rating.note, /feedback_source|feedback-service/i);
});

test('visitor delta formats signed percentages and keeps null explicit', () => {
  assert.equal(formatVisitorDelta(12.5), '+12,5%');
  assert.equal(formatVisitorDelta(-4), '−4%');
  assert.equal(formatVisitorDelta(0), '0%');
  assert.equal(formatVisitorDelta(null), 'Нет базы для сравнения');
  assert.equal(formatVisitorDelta(undefined), 'Нет базы для сравнения');
  assert.equal(mapDashboardSummary({visitors_per_month: 10, deltas: {visitors_per_month: null}})[0].delta, 'Нет базы для сравнения');
});

test('monthly card uses visitors_per_month_meta and marks the right boundary exclusive', () => {
  const meta = {from: '2026-11-30T23:00:00Z', to: '2026-12-31T23:00:00Z', timezone: 'UTC'};
  const [visitors] = mapDashboardSummary({
    visitors_per_month: 8,
    meta: {from: '2025-01-01T00:00:00Z', to: '2025-02-01T00:00:00Z', timezone: 'UTC'},
    visitors_per_month_meta: meta,
  });
  assert.match(visitors.rangeLabel, /30\.11\.2026, 23:00/);
  assert.match(visitors.rangeLabel, /31\.12\.2026, 23:00 \(не включительно\)/);
  assert.match(visitors.rangeLabel, /UTC/);
  assert.doesNotMatch(visitors.rangeLabel, /2025/);
  assert.equal(formatRangeLabel(null), 'Период не уточнён источником');
  assert.equal(formatRangeLabel({from: 'bad', to: '2026-01-01T00:00:00Z'}), 'Период не уточнён источником');
});

test('timezone comes from metadata, not the browser clock', () => {
  const label = formatRangeLabel({from: '2026-12-01T00:00:00Z', to: '2027-01-01T00:00:00Z', timezone: 'Europe/Berlin'});
  assert.match(label, /01\.12\.2026, 01:00/);
  assert.match(label, /01\.01\.2027, 01:00/);
  assert.match(label, /Europe\/Berlin/);
});

test('range labels require a valid IANA zone and from < to', () => {
  const valid = {from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z', timezone: 'UTC'};
  const unknown = 'Период не уточнён источником';
  assert.equal(formatRangeLabel({...valid, timezone: ''}), unknown);
  assert.equal(formatRangeLabel({...valid, timezone: 'Mars/Olympus'}), unknown);
  assert.equal(formatRangeLabel({...valid, from: valid.to, to: valid.from}), unknown);
  assert.equal(formatRangeLabel({...valid, to: valid.from}), unknown);
  assert.match(formatRangeLabel(valid), /UTC/);
});

test('average route duration keeps its minute unit', () => {
  const [visitors, duration, progress] = mapDashboardSummary({
    visitors_per_month: 0,
    avg_route_duration_minutes: 12.5,
    avg_progress_percent: 0,
  });
  assert.equal(visitors.value, '0');
  assert.equal(duration.value, '12,5 мин');
  assert.equal(progress.value, '0%');
});

test('attendance keeps its own range and turns bad points into an error', () => {
  const chart = mapDashboardAttendance({
    labels: ['1 дек', '2 дек'],
    values: [0, 3],
    meta: {from: '2026-12-01T00:00:00Z', to: '2026-12-03T00:00:00Z', timezone: 'UTC'},
  });
  assert.deepEqual(chart.values, [0, 3]);
  assert.match(chart.rangeLabel, /не включительно/);
  assert.throws(() => mapDashboardAttendance({labels: ['1 дек'], values: ['3']}), /Некорректный ответ/);
});

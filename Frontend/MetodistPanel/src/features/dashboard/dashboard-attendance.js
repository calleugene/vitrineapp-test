export const ATTENDANCE_PERIODS = [
  {value: 'week', content: 'Неделя'},
  {value: 'month', content: 'Месяц'},
  {value: 'year', content: 'Год'},
];

export const DEFAULT_ATTENDANCE_PERIOD = 'month';

const ISO_DATE_TIME_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2}(?:\.\d+)?)Z$/;

function parseUtcDateTime(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_TIME_RE.exec(value);
  if (!match) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  // Ensure round-trip stable for the date part; Date parsing is enough for UTC ISO.
  return {date, datePart: match[1]};
}

function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

function shiftUtcDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function getAttendanceRangeMeta(attendance) {
  const meta = attendance?.meta && typeof attendance.meta === 'object' ? attendance.meta : null;
  const from = parseUtcDateTime(meta?.from);
  const to = parseUtcDateTime(meta?.to);
  const timezone = typeof meta?.timezone === 'string' && meta.timezone ? meta.timezone : 'UTC';

  if (!from || !to) {
    return {from: '', toExclusive: '', toInclusive: '', timezone, label: ''};
  }

  // Backend `to` is exclusive. UI boundaries are inclusive.
  const inclusiveEnd = shiftUtcDays(to.date, -1);
  const toInclusive = formatUtcDate(inclusiveEnd);
  const label = `${from.datePart} — ${toInclusive} (${timezone}, включительно)`;
  return {
    from: from.datePart,
    toExclusive: to.datePart,
    toInclusive,
    timezone,
    label,
  };
}

export function normalizeDashboardAttendance(attendance) {
  const labels = attendance?.labels;
  const values = attendance?.values;
  const range = getAttendanceRangeMeta(attendance);

  if (!Array.isArray(labels) || !Array.isArray(values)) {
    return {
      status: 'empty',
      labels: [],
      values: [],
      note: typeof attendance?.note === 'string' ? attendance.note : '',
      range,
    };
  }

  if (labels.length !== values.length || !values.every((value) => Number.isFinite(value) && value >= 0)) {
    return {status: 'invalid', labels: [], values: [], note: '', range};
  }

  if (labels.length === 0) {
    return {
      status: 'empty',
      labels: [],
      values: [],
      note: typeof attendance?.note === 'string' ? attendance.note : '',
      range,
    };
  }

  const hasNonZero = values.some((value) => value > 0);
  return {
    status: hasNonZero ? 'ready' : 'zero',
    labels,
    values,
    note: typeof attendance?.note === 'string' ? attendance.note : '',
    range,
  };
}

export function getAttendanceEmptyMessage(period) {
  if (period === 'week') return 'Нет данных о посещаемости за выбранную неделю.';
  if (period === 'year') return 'Нет данных о посещаемости за выбранный год.';
  return 'Нет данных о посещаемости за выбранный месяц.';
}

export function getAttendanceZeroMessage(period) {
  if (period === 'week') return 'За выбранную неделю посещений не было.';
  if (period === 'year') return 'За выбранный год посещений не было.';
  return 'За выбранный месяц посещений не было.';
}

export function isAttendancePeriod(value) {
  return ATTENDANCE_PERIODS.some((option) => option.value === value);
}

export function parseVisitorDateTime(value) {
  if (!value) {
    return 0;
  }

  const [datePart = '', timePart = ''] = value.split(',').map((part) => part.trim());
  const [day = '0', month = '0', year = '0'] = datePart.split('.');
  const [hours = '0', minutes = '0'] = timePart.split(':');

  return new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes)).getTime();
}

export function parseDurationMinutes(value) {
  const match = String(value).match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export function parseVisitorCount(value) {
  const match = String(value).match(/\d+/);
  return match ? Number(match[0]) : 0;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value) || value.startsWith('0000-')) {
    return null;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function buildVisitorsDateRange({fromDate, toDate}) {
  if (!fromDate || !toDate) {
    return {error: 'Укажите дату начала и конца периода.'};
  }

  const start = parseIsoDateUtc(fromDate);
  const end = parseIsoDateUtc(toDate);
  if (!start || !end) {
    return {error: 'Введите корректные календарные даты.'};
  }

  if (start.getTime() > end.getTime()) {
    return {error: 'Дата начала не может быть позже даты конца.'};
  }

  const inclusiveDays = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (inclusiveDays > 366) {
    return {error: 'Период не может превышать 366 дней.'};
  }

  const toExclusive = new Date(end.getTime() + DAY_MS);
  if (toExclusive.getUTCFullYear() > 9999) {
    return {error: 'Введите корректную дату окончания.'};
  }
  return {
    range: {
      fromDate,
      toDate,
      from: `${fromDate}T00:00:00Z`,
      to: toExclusive.toISOString().replace('.000Z', 'Z'),
      timezone: 'UTC',
      inclusiveDays,
    },
  };
}

export function formatVisitorsPeriodLabel(appliedPeriod) {
  if (!appliedPeriod) {
    return '';
  }
  if (appliedPeriod.mode === 'custom') {
    return `${appliedPeriod.range.fromDate} — ${appliedPeriod.range.toDate} (UTC, включительно)`;
  }
  const labels = {day: 'День', week: 'Неделя', month: 'Месяц', year: 'Год'};
  return labels[appliedPeriod.preset] || appliedPeriod.preset;
}

export function isSameVisitorsPeriod(left, right) {
  if (left === right) {
    return true;
  }
  if (!left || !right || left.mode !== right.mode) {
    return false;
  }
  if (left.mode === 'preset') {
    return left.preset === right.preset;
  }
  return left.range?.from === right.range?.from && left.range?.to === right.range?.to && left.range?.timezone === right.range?.timezone;
}

import {formatDateTimeLabel} from '../../app/date.js';

const numberFormatter = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function displayValue(value, suffix = '') {
  const number = finiteNumber(value);
  return number === null ? '' : `${numberFormatter.format(number)}${suffix}`;
}

const availabilityNotes = {
  route_source_unavailable: 'Сведения о маршрутах временно недоступны.',
  feedback_source_unavailable: 'Отзывы временно недоступны.',
};

const UNKNOWN_RANGE = 'Период не уточнён источником';

export function formatRangeLabel(meta) {
  const from = meta?.from;
  const to = meta?.to;
  const timezone = meta?.timezone;
  if ((typeof from !== 'string' && typeof from !== 'number')
    || (typeof to !== 'string' && typeof to !== 'number')
    || typeof timezone !== 'string' || !timezone.trim()) return UNKNOWN_RANGE;

  // A valid IANA zone is required: without it Intl would silently use the
  // browser's local timezone and misrepresent the source's reporting period.
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timezone,
    });
  } catch {
    return UNKNOWN_RANGE;
  }

  const start = new Date(from);
  const end = new Date(to);
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs) return UNKNOWN_RANGE;
  return `${formatter.format(start)} — ${formatter.format(end)} (не включительно), ${timezone}`;
}

export function formatVisitorDelta(value) {
  const number = finiteNumber(value);
  if (number === null) return 'Нет базы для сравнения';
  const rounded = Math.round(number * 10) / 10;
  if (rounded === 0) return '0%';
  return `${rounded > 0 ? '+' : '−'}${numberFormatter.format(Math.abs(rounded))}%`;
}

function summaryCard({key, title, period, detail, suffix = '', rangeLabel = '', deltaCaption = ''}, summary) {
  const reason = summary?.availability?.[key];
  const reasonText = typeof reason === 'string' && reason ? availabilityNotes[reason] || 'Источник временно недоступен.' : '';
  if (reasonText) {
    return {key, title, period, detail, suffix, rangeLabel: '', value: 'Данные временно недоступны', status: 'unavailable', note: reasonText, delta: '', deltaCaption: ''};
  }

  const value = summary?.[key];
  if (value === null) {
    return {key, title, period, detail, suffix, rangeLabel, value: 'Пока нет данных', status: 'no-data', note: '', delta: '', deltaCaption: ''};
  }
  const formatted = displayValue(value, suffix);
  if (!formatted) {
    return {key, title, period, detail, suffix, rangeLabel, value: 'Источник не передал показатель', status: 'unknown', note: '', delta: '', deltaCaption: ''};
  }

  const delta = key === 'visitors_per_month' ? formatVisitorDelta(summary?.deltas?.[key]) : '';
  return {key, title, period, detail, suffix, rangeLabel, value: formatted, status: 'value', note: '', delta, deltaCaption: delta ? deltaCaption : ''};
}

export function mapDashboardSummary(summary) {
  const monthlyRange = formatRangeLabel(summary?.visitors_per_month_meta);
  const cards = [
    {
      key: 'visitors_per_month',
      title: 'Браузерные посетители за месяц',
      period: 'Текущий календарный месяц',
      detail: 'Один человек может учитываться несколько раз после смены браузера или очистки данных.',
      rangeLabel: monthlyRange,
      deltaCaption: 'К прошлому календарному месяцу',
    },
    {
      key: 'avg_route_duration_minutes',
      title: 'Среднее время завершённых маршрутов',
      period: 'Всё время',
      detail: 'Среднее время только завершённых маршрутов.',
      suffix: ' мин',
    },
    {
      key: 'avg_progress_percent',
      title: 'Средний прогресс маршрутов',
      period: 'Всё время',
      detail: 'Средний прогресс — не доля завершений.',
      suffix: '%',
    },
    {
      key: 'museum_rating',
      title: 'Оценка опубликованных отзывов',
      period: 'Всё время',
      detail: 'Оценка основана на опубликованных отзывах, а не на всех посетителях музея.',
    },
  ];
  return cards.map((card) => summaryCard(card, summary));
}

export function mapDashboardPopularRoutes(routes) {
  if (!Array.isArray(routes)) return [];
  return routes.map((route, index) => ({
    rank: route.rank ?? index + 1,
    title: route.title,
    description: route.description,
    visits: displayValue(route.visits, ' посещения'),
    progress: finiteNumber(route.completion_percent),
    delta: typeof route.delta === 'string' ? route.delta : '',
  }));
}

export function mapDashboardActivities(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    id: item.id ?? null,
    artifact_id: item.artifact_id ?? null,
    title: item.title || '—',
    meta: item.created_at ? formatDateTimeLabel(item.created_at) : '—',
  }));
}

export function mapDashboardFeedbackItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    title: item.title || '—',
    subtitle: item.subtitle || '—',
    meta: item.created_at ? formatDateTimeLabel(item.created_at) : '—',
  }));
}

export function mapDashboardAttendance(attendance) {
  const labels = attendance?.labels;
  const values = attendance?.values;
  if (!Array.isArray(labels) || !Array.isArray(values)) {
    return {labels: [], values: [], note: 'Нет данных за выбранный период.', rangeLabel: UNKNOWN_RANGE};
  }
  if (labels.length !== values.length || !values.every((value) => Number.isFinite(value))) {
    throw new Error('Некорректный ответ посещаемости.');
  }
  return {
    labels,
    values,
    note: attendance.note || (labels.length ? '' : 'Нет данных за выбранный период.'),
    rangeLabel: formatRangeLabel(attendance?.meta),
  };
}

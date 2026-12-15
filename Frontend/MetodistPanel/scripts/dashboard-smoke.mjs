// UI fixtures live only in this browser test. The application itself always
// reads its configured backend; no fixture data is added to runtime code.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.DASHBOARD_PREVIEW_URL || 'http://127.0.0.1:15174';
const output = process.env.DASHBOARD_SCREENSHOT_DIR || '/tmp/vitrine-dashboard-review/screenshots';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await mkdir(output, {recursive: true});

const rangeMeta = {
  from: '2026-11-30T23:00:00Z',
  to: '2026-12-31T23:00:00Z',
  timezone: 'UTC',
};

const summaryFor = (museum, visitors) => ({
  visitors_per_month: visitors,
  deltas: {visitors_per_month: 12.5},
  avg_route_duration_minutes: 14.3,
  avg_progress_percent: 62,
  museum_rating: 4.7,
  meta: rangeMeta,
  visitors_per_month_meta: rangeMeta,
  availability: museum === 'museum-a' ? {museum_rating: 'feedback_source_unavailable'} : {},
});

const attendanceFor = (museum) => ({
  labels: Array.from({length: 10}, (_, index) => `${index + 1} дек`),
  values: Array.from({length: 10}, (_, index) => museum === 'museum-b' ? index * 2 : index * 3 + 1),
  meta: rangeMeta,
});

const artifactsFor = (museum) => museum === 'museum-b' ? [] : [
  {id: 'draft-3', status: 'draft', title: 'Черновик с очень длинным названием, которое должно переноситься', updated_at: '2026-12-14T10:00:00Z'},
  {id: 'draft-2', status: 'draft', title: 'Второй черновик', updated_at: '2026-12-13T10:00:00Z'},
  {id: 'draft-1', status: 'draft', title: 'Черновик без времени обновления', created_at: '2026-12-12T10:00:00Z'},
  {id: 'published-1', status: 'published', title: 'Опубликованный экспонат', updated_at: '2026-12-11T10:00:00Z'},
  {id: 'archived-1', status: 'archived', title: 'Архивный экспонат', updated_at: '2026-12-10T10:00:00Z'},
];

const activitiesFor = (museum) => Array.from({length: 12}, (_, index) => ({
  title: `${museum === 'museum-b' ? 'B' : 'A'} · Событие ${index + 1}`,
  created_at: `2026-12-${String(14 - index).padStart(2, '0')}T10:00:00Z`,
}));

const popularRoutesFor = (museum) => [
  {title: `${museum === 'museum-b' ? 'B' : 'A'} ·маршрут 1`, description: 'Историческая часть города', visits: 48, delta: '+12%', completion_percent: 72},
  {title: 'Маршрут 2', description: 'Музейные залы', visits: 31, delta: '−4%', completion_percent: 54},
  {title: 'Маршрут 3', description: 'Тематическая экскурсия', visits: 19, delta: '0%', completion_percent: 38},
];

const feedbackFor = () => Array.from({length: 5}, (_, index) => ({
  title: `Обращение ${index + 1}`,
  subtitle: `Посетитель ${index + 1}`,
  created_at: `2026-12-${String(13 - index).padStart(2, '0')}T12:00:00Z`,
}));

const browser = await chromium.launch({headless: true, channel: process.env.DASHBOARD_BROWSER_CHANNEL || 'chrome'});
const geometry = {};
const checks = [];
let page;
try {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}, timezoneId: 'Europe/Berlin', reducedMotion: 'reduce'});
  let mode = 'rich';
  let user = {
    id: 'dashboard-fixture-user',
    full_name: 'Анна Петрова',
    email: 'anna@example.test',
    role: 'methodist',
    museum_id: 'museum-a',
    status: 'ACTIVE',
    registered_at: '2024-09-12T10:00:00Z',
    last_login_at: '2026-12-15T10:30:00Z',
  };
  const museums = [
    {id: 'museum-a', name: 'Музей истории города', role: 'owner'},
    {id: 'museum-b', name: 'Художественный музей', role: 'methodist'},
  ];
  let selectionDelay = false;
  let attendanceGate = null;
  let artifactCreates = 0;
  const attendancePeriods = [];
  let staleSummarySent = false;
  let staleSummary = Promise.withResolvers();
  await context.addInitScript((session) => sessionStorage.setItem('vira-methodist-session', JSON.stringify(session)), {
    accessToken: 'fixture-token',
    refreshToken: 'fixture-refresh',
    user,
  });

  await context.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = () => { try { return request.postDataJSON(); } catch { return {}; } };
    const send = (value, status = 200) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(value)});
    const museum = user.museum_id;

    if (path.endsWith('/auth/me')) return send({user});
    if (path.endsWith('/auth/museums/select')) {
      user = {...user, museum_id: body().museum_id};
      return send({user, access_token: `fixture-token-${user.museum_id}`});
    }
    if (path.endsWith('/museums/profile')) return send({museum: {id: museum, name: museums.find((item) => item.id === museum)?.name || 'Музей', address: 'Москва', logo_url: ''}});
    if (path.endsWith(`/users/${user.id}/museums`)) return send({museums});
    if (path.endsWith('/analytics/methodist-metrics')) return send({});
    if (path.endsWith('/artifacts') && request.method() === 'POST') {
      artifactCreates += 1;
      return send({artifact: {id: 'created', title: 'Новый экспонат', status: 'draft'}});
    }
    if (path.endsWith('/artifacts')) {
      return send({
        artifacts: mode === 'empty' ? [] : artifactsFor(museum),
        pagination: {total: mode === 'empty' ? 0 : artifactsFor(museum).length},
      });
    }
    const artifactGet = path.match(/\/artifacts\/([^/]+)$/);
    const artifactScreens = path.match(/\/artifacts\/([^/]+)\/screens$/);
    if (artifactGet && request.method() === 'GET') {
      if (selectionDelay) await delay(800);
      const item = artifactsFor(museum).find((entry) => entry.id === artifactGet[1]) || {id: artifactGet[1], title: 'Экспонат', status: 'draft'};
      return send({artifact: item});
    }
    if (artifactScreens && request.method() === 'GET') {
      if (selectionDelay) await delay(800);
      return send({screens: []});
    }
    if (path.endsWith('/dashboard/summary')) {
      if (mode === 'aba') {
        if (museum === 'museum-a' && !staleSummarySent) {
          staleSummarySent = true;
          await staleSummary.promise;
          return send(summaryFor('museum-a', 999));
        }
        return send(summaryFor(museum, museum === 'museum-b' ? 222 : 333));
      }
      if (mode === 'empty') return send({});
      return send(summaryFor(museum, 1234));
    }
    if (path.endsWith('/dashboard/attendance')) {
      attendancePeriods.push(new URL(request.url()).searchParams.get('period'));
      if (mode === 'delayed' && attendanceGate) await attendanceGate.promise;
      return send(mode === 'empty' ? {labels: [], values: []} : attendanceFor(museum));
    }
    if (path.endsWith('/dashboard/recent-activity')) return send({activities: mode === 'empty' ? [] : activitiesFor(museum)});
    if (path.endsWith('/dashboard/popular-routes')) return send({routes: mode === 'empty' ? [] : popularRoutesFor(museum)});
    if (path.endsWith('/dashboard/feedback')) {
      if (mode === 'delayed') await delay(1200);
      return send({items: mode === 'empty' ? [] : feedbackFor()});
    }
    if (path.endsWith('/routes/summary')) return send({});
    if (path.endsWith('/routes/recent-activity')) return send({activities: []});
    if (path.endsWith('/routes')) return send({routes: [], pagination: {total: 0}});
    if (path.endsWith('/feedback')) return send({items: [], pagination: {total: 0}});
    if (path.endsWith('/notifications')) {
      if (mode === 'delayed') await delay(1200);
      return send({items: [], unread_count: 0});
    }
    return send({});
  });

  page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const capture = async (options) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    return page.screenshot(options);
  };

  const measure = () => page.evaluate(() => {
    const rect = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        x: box.x, y: box.y, width: box.width, height: box.height, bottom: box.bottom,
        gap: style.gap, padding: style.padding, paddingLeft: style.paddingLeft, scrollHeight: element.scrollHeight,
        maxHeight: style.maxHeight, fontSize: parseFloat(style.fontSize),
      };
    };
    const cards = Array.from(document.querySelectorAll('.dashboard-grid > .panel')).map((element) => {
      const box = element.getBoundingClientRect();
      return {x: box.x, y: box.y, width: box.width, height: box.height, bottom: box.bottom};
    });
    const headings = Array.from(document.querySelectorAll('.dashboard-worklist-panel .panel-header h3, .dashboard-grid > .panel .panel-header h3'))
      .map((element) => element.getBoundingClientRect().x - element.closest('.panel').getBoundingClientRect().x);
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      welcome: rect('.dashboard-welcome'),
      workbench: rect('.dashboard-worklist-panel'),
      stats: rect('.stats-grid'),
      grid: rect('.dashboard-grid'),
      firstCard: rect('.stat-card'),
      valueFont: rect('.stat-value')?.fontSize ?? null,
      statusFont: rect('.stat-status')?.fontSize ?? null,
      bodyFont: parseFloat(getComputedStyle(document.body).fontSize),
      cards,
      headings,
      headingXSpread: headings.length ? Math.max(...headings) - Math.min(...headings) : null,
      feed: rect('.dashboard-activity-feed'),
      feedItems: document.querySelectorAll('.activity-feed-item').length,
      workbenchRows: document.querySelectorAll('.dashboard-worklist-item').length,
    };
  });

  const assertSharedGeometry = (snapshot, label, {sameRow = false} = {}) => {
    assert.equal(snapshot.welcome.gap, '24px', `${label}: section gap`);
    assert.equal(snapshot.stats.gap, '24px', `${label}: stats gap`);
    assert.equal(snapshot.grid.gap, '24px', `${label}: grid gap`);
    assert.equal(snapshot.firstCard.padding, '24px', `${label}: card padding`);
    assert.equal(snapshot.workbench.padding, '24px', `${label}: workbench padding`);
    assert.ok(Math.abs(snapshot.workbench.x - snapshot.stats.x) <= 1, `${label}: workbench/stats left edge`);
    assert.ok(Math.abs(snapshot.workbench.x + snapshot.workbench.width - (snapshot.stats.x + snapshot.stats.width)) <= 1, `${label}: workbench/stats right edge`);
    assert.ok(Math.abs(snapshot.grid.x - snapshot.stats.x) <= 1, `${label}: grid/stats left edge`);
    assert.ok(snapshot.headingXSpread <= 1, `${label}: panel headings aligned (${snapshot.headings.join(', ')})`);
    assert.ok(snapshot.scrollWidth <= snapshot.innerWidth + 1, `${label}: horizontal overflow`);
    if (snapshot.feed) {
      assert.equal(snapshot.feed.maxHeight, '320px', `${label}: bounded activity feed`);
      assert.ok(snapshot.feed.height <= 321, `${label}: activity feed height`);
    }
    if (sameRow) {
      assert.equal(snapshot.cards.length, 4);
      assert.ok(Math.abs(snapshot.cards[0].height - snapshot.cards[1].height) <= 1, `${label}: equal first-row card height`);
      assert.ok(Math.abs(snapshot.cards[0].bottom - snapshot.cards[1].bottom) <= 1, `${label}: aligned first-row bottom edge`);
    }
  };

  // 1. A ready summary must appear while attendance/notifications are pending.
  mode = 'delayed';
  attendanceGate = Promise.withResolvers();
  await page.goto(`${baseURL}/dashboard`, {waitUntil: 'domcontentloaded'});
  await page.getByRole('heading', {name: /Добрый день/}).waitFor();
  await page.locator('.stat-value').first().waitFor();
  assert.ok(await page.locator('.stat-card').count() === 4, 'summary cards render while a neighbor is pending');
  assert.ok(await page.locator('.dashboard-grid > .panel').first().locator('.widget-skeleton').count() === 1, 'attendance still loading');
  checks.push('ready summary appears while attendance is still pending');
  attendanceGate.resolve();
  attendanceGate = null;
  await page.locator('.chart-canvas').waitFor();
  await capture({animations: 'disabled', path: `${output}/dashboard-delayed-1440.png`, fullPage: true});

  // 2. Rich local fixture: 3 drafts, 12 activities, one unavailable metric.
  mode = 'rich';
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.locator('.chart-canvas').waitFor();
  await page.locator('.dashboard-worklist-item').first().waitFor();
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.dashboard-worklist-item').count(), 3);
  assert.equal(await page.locator('.activity-feed-item').count(), 12);
  assert.equal(await page.locator('.stat-card').count(), 4);
  assert.equal(await page.locator('.stat-status').count(), 1);
  const richGeometry = await measure();
  assertSharedGeometry(richGeometry, 'rich 1440', {sameRow: true});
  assert.ok(richGeometry.feedItems === 12 && richGeometry.feed.height < richGeometry.feed.scrollHeight, 'activity feed scrolls internally');
  assert.ok(richGeometry.valueFont > richGeometry.statusFont, 'numbers larger than status text');
  assert.ok(richGeometry.statusFont <= richGeometry.bodyFont + 1, 'status text stays at body size');
  geometry['1440'] = richGeometry;
  await capture({animations: 'disabled', path: `${output}/dashboard-rich-1440.png`, fullPage: true});
  checks.push('1440 geometry: full-width workbench, aligned cards, 24px spacing, bounded feed');

  const headerBefore = await page.locator('.dashboard-grid > .panel').nth(1).locator('.panel-header').evaluate((element) => element.getBoundingClientRect().y);
  await page.locator('.dashboard-activity-feed').evaluate((element) => { element.scrollTop = 120; });
  const headerAfter = await page.locator('.dashboard-grid > .panel').nth(1).locator('.panel-header').evaluate((element) => element.getBoundingClientRect().y);
  assert.equal(headerBefore, headerAfter, 'activity header stays stable while feed scrolls');
  await capture({animations: 'disabled', path: `${output}/dashboard-activity-scrolled-1440.png`});
  checks.push('12 activity entries scroll inside their panel with a stable header');

  for (const [label, period] of [['Неделя', 'week'], ['Год', 'year'], ['Месяц', 'month']]) {
    await page.getByRole('radio', {name: label, exact: true}).check();
    await page.locator('.chart-canvas').waitFor();
    assert.equal(attendancePeriods.at(-1), period);
  }
  checks.push('existing week/year/month controls request and display the selected period');

  // 3. Real handlers: selection is guarded while loading; adding does not POST.
  selectionDelay = true;
  await page.getByRole('button', {name: 'Продолжить редактирование: Черновик с очень длинным названием, которое должно переноситься'}).click();
  assert.equal(await page.getByRole('button', {name: 'Добавить экспонат'}).isDisabled(), true);
  assert.equal(await page.getByRole('button', {name: /^Продолжить редактирование:/}).first().isDisabled(), true);
  checks.push('workbench selection disables creation and selection while flow.loading');
  await page.waitForURL('**/artifacts/**/content');
  selectionDelay = false;
  assert.equal(artifactCreates, 0);
  await page.getByRole('button', {name: 'Главная', exact: true}).click();
  await page.locator('.dashboard-worklist-item').first().waitFor();
  const createsBefore = artifactCreates;
  await page.getByRole('button', {name: 'Добавить экспонат'}).click();
  await page.waitForURL('**/artifacts/**/basic');
  assert.equal(artifactCreates, createsBefore, 'Add exhibit opens an empty form without POST');
  checks.push('Add exhibit does not create a draft');
  await page.getByRole('button', {name: 'Главная', exact: true}).click();
  await page.locator('.dashboard-worklist-item').first().waitFor();

  // 4. Responsive geometry, including reduced-zoom-wide viewport.
  for (const [width, name] of [[1024, '1024'], [768, '768'], [2632, '2632']]) {
    await page.setViewportSize({width, height: 1000});
    await page.waitForTimeout(250);
    const snapshot = await measure();
    assertSharedGeometry(snapshot, `rich ${name}`, {sameRow: width > 1024});
    geometry[name] = snapshot;
    await capture({animations: 'disabled', path: `${output}/dashboard-rich-${name}.png`, fullPage: width < 2000});
  }
  checks.push('1024/768/2632 geometry and no horizontal overflow');

  // 5. Empty states stay compact and never invent demo values.
  await page.setViewportSize({width: 1440, height: 1000});
  mode = 'empty';
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.getByText('Пока нет экспонатов', {exact: true}).waitFor();
  await page.waitForTimeout(250);
  const emptyGeometry = await measure();
  assertSharedGeometry(emptyGeometry, 'empty 1440', {sameRow: true});
  assert.equal(emptyGeometry.workbenchRows, 0);
  assert.ok(emptyGeometry.workbench.height < 260, 'empty workbench is compact');
  assert.equal(await page.locator('.activity-feed-item').count(), 0);
  geometry.empty1440 = emptyGeometry;
  await capture({animations: 'disabled', path: `${output}/dashboard-empty-1440.png`, fullPage: true});
  checks.push('empty dashboard states are compact and consistent');

  // 6. A -> B -> A: old A success must not appear in later contexts.
  mode = 'aba';
  staleSummarySent = false;
  staleSummary = Promise.withResolvers();
  user = {...user, museum_id: 'museum-a'};
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.getByRole('heading', {name: /Добрый день/}).waitFor();
  await page.getByRole('button', {name: /Переключить музей/}).click();
  await page.getByRole('menuitem', {name: /Художественный музей/}).click();
  await page.getByRole('button', {name: 'Главная', exact: true}).click();
  await page.waitForFunction(() => document.querySelector('.stat-value')?.textContent?.trim() === '222');
  assert.equal(await page.locator('.dashboard-worklist-item').count(), 0);
  await capture({animations: 'disabled', path: `${output}/dashboard-aba-b-1440.png`, fullPage: true});

  await page.getByRole('button', {name: /Переключить музей/}).click();
  await page.getByRole('menuitem', {name: /Музей истории города/}).click();
  await page.getByRole('button', {name: 'Главная', exact: true}).click();
  await page.waitForFunction(() => document.querySelector('.stat-value')?.textContent?.trim() === '333');
  assert.equal(await page.locator('.dashboard-worklist-item').count(), 3);
  staleSummary.resolve();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.stat-value').first().textContent(), '333', 'stale A response is ignored');
  await capture({animations: 'disabled', path: `${output}/dashboard-aba-a2-1440.png`, fullPage: true});
  checks.push('A-B-A museum switch keeps newer responses and discards old drafts');

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
  await writeFile(`${output}/dashboard-geometry.json`, JSON.stringify(geometry, null, 2));
  console.log(JSON.stringify({passed: true, checks, screenshots: output, geometry: `${output}/dashboard-geometry.json`}));
  await context.close();
} finally {
  await browser.close();
}

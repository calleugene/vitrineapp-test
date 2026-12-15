import assert from 'node:assert/strict';
import {Buffer} from 'node:buffer';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

async function loadAnalyticsApi() {
  const source = await readFile(new URL('../../api.js', import.meta.url), 'utf8');
  const config = `const API_PREFIX='/api/v1';const SESSION_STORAGE_KEY='test';const DEFAULT_MUSEUM_ID='museum-a';const DEFAULT_USER_ID='legacy-user';const API_URLS={auth:'/api/auth',artifacts:'/api/artifacts',routes:'/api/route',dashboard:'/api/dashboard',analytics:'/api/analytics',feedback:'/api/feedback',notifications:'/api/notification'};`;
  const moduleSource = source.replace(/^import[^\n]+\n/, config + '\n');
  return import(`data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`);
}

test('visitors analytics requests use identical custom from/to/timezone and no period', async () => {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.window = {sessionStorage: {getItem: () => JSON.stringify({accessToken: 'signed-session', user: {museum_id: 'museum-a'}})}};
  globalThis.fetch = async (url, options) => {
    calls.push({url: String(url), options});
    return Response.json({items: [], sources: [], labels: [], values: [], total: 0, meta: null});
  };

  try {
    const api = await loadAnalyticsApi();
    const range = {from: '2026-05-01T00:00:00Z', to: '2026-05-11T00:00:00Z', timezone: 'UTC'};

    await Promise.all([
      api.analyticsApi.visitorsSummary(range),
      api.analyticsApi.visitorsDynamics(range, 'visitors'),
      api.analyticsApi.visitorsDynamics(range, 'newVisitors'),
      api.analyticsApi.visitorsSources(range),
      api.analyticsApi.visitorsList({...range, page: 2, limit: 10, sortBy: 'name', sortDir: 'asc'}),
    ]);

    assert.equal(calls.length, 5);
    for (const call of calls) {
      const url = new URL(call.url, 'https://example.test');
      assert.equal(url.searchParams.get('from'), '2026-05-01T00:00:00Z');
      assert.equal(url.searchParams.get('to'), '2026-05-11T00:00:00Z');
      assert.equal(url.searchParams.get('timezone'), 'UTC');
      assert.equal(url.searchParams.get('period'), null);
      assert.equal(call.options.headers.Authorization, 'Bearer signed-session');
    }

    const listUrl = new URL(calls[4].url, 'https://example.test');
    assert.equal(listUrl.searchParams.get('page'), '2');
    assert.equal(listUrl.searchParams.get('limit'), '10');
    assert.equal(listUrl.searchParams.get('sort_by'), 'name');
    assert.equal(listUrl.searchParams.get('sort_dir'), 'asc');
  } finally {
    globalThis.window = previousWindow;
    globalThis.fetch = previousFetch;
  }
});

test('visitors analytics requests preserve preset period shape when custom range is not used', async () => {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.window = {sessionStorage: {getItem: () => JSON.stringify({accessToken: 'signed-session', user: {museum_id: 'museum-a'}})}};
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return Response.json({items: [], sources: [], labels: [], values: [], total: 0, meta: null});
  };

  try {
    const api = await loadAnalyticsApi();
    await api.analyticsApi.visitorsSummary('week');
    await api.analyticsApi.visitorsDynamics('week', 'visitors');
    await api.analyticsApi.visitorsSources('week');
    await api.analyticsApi.visitorsList({period: 'week', page: 1, limit: 10, sortBy: 'name', sortDir: 'asc'});

    for (const rawUrl of calls) {
      const url = new URL(rawUrl, 'https://example.test');
      assert.equal(url.searchParams.get('period'), 'week');
      assert.equal(url.searchParams.get('from'), null);
      assert.equal(url.searchParams.get('to'), null);
      assert.equal(url.searchParams.get('timezone'), null);
    }
  } finally {
    globalThis.window = previousWindow;
    globalThis.fetch = previousFetch;
  }
});

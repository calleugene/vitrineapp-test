import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {createRequestEpoch, requestContextKey} from './request-context.js';

const sourceUrl = new URL('./use-dashboard-data.js', import.meta.url);
const srcRoot = new URL('../', import.meta.url).href;
const mocksKey = 'test.dashboard-orchestration';
const mocks = Symbol.for(mocksKey);
const flush = async () => { for (let index = 0; index < 8; index += 1) await Promise.resolve(); };

function deferred(t) {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  // Always settle outstanding gates so a failed assertion cannot hang the run.
  t?.after(() => resolve({items: [], routes: [], activities: [], labels: [], values: [], visitors_per_month: 0, museum: {id: 'museum-a'}}));
  return {promise, resolve, reject};
}

function createReact() {
  let slots = [];
  let cursor = 0;
  const same = (left, right) => Array.isArray(left) && Array.isArray(right)
    && left.length === right.length && left.every((item, index) => Object.is(item, right[index]));
  const slot = (factory) => {
    const index = cursor++;
    if (!(index in slots)) slots[index] = factory();
    return index;
  };
  return {
    reset() { slots = []; cursor = 0; },
    begin() { cursor = 0; },
    useState(initial) {
      const index = slot(() => typeof initial === 'function' ? initial() : initial);
      return [slots[index], (value) => {
        slots[index] = typeof value === 'function' ? value(slots[index]) : value;
      }];
    },
    useRef(initial) {
      const index = slot(() => ({current: typeof initial === 'function' ? initial() : initial}));
      return slots[index];
    },
    useMemo(factory, deps) {
      const index = cursor++;
      if (!slots[index] || !same(slots[index].deps, deps)) slots[index] = {deps, value: factory()};
      return slots[index].value;
    },
    useCallback: (callback) => callback,
    useEffect(effect, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || !same(previous.deps, deps)) {
        previous?.cleanup?.();
        slots[index] = {deps, cleanup: effect()};
      }
    },
    useEffectEvent(callback) {
      const index = slot(() => ({current: callback}));
      slots[index].current = callback;
      return (...args) => slots[index].current(...args);
    },
  };
}

const current = {handlers: null};
const names = {
  dashboardApi: ['summary', 'attendance', 'popularRoutes', 'recentActivity', 'feedback'],
  routeApi: ['list', 'summary', 'recentActivity'],
  feedbackApi: ['list'],
  notificationApi: ['list'],
  museumApi: ['getProfile'],
};
const api = Object.fromEntries(Object.entries(names).map(([group, methods]) => [
  group,
  Object.fromEntries(methods.map((name) => [name, (...args) => current.handlers[group][name](...args)])),
]));
const react = createReact();
globalThis[mocks] = {react, api};

const stubFor = (name) => new URL(`./test-${name}.js?${Date.now()}`, sourceUrl).href;
const reactUrl = stubFor('react');
const apiUrl = stubFor('api');
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.startsWith(srcRoot)) {
      if (specifier === 'react') return {url: reactUrl, shortCircuit: true};
      if (/^(?:\.\.\/)+api$/.test(specifier)) return {url: apiUrl, shortCircuit: true};
      // Vite resolves extensionless relative imports; Node needs the suffix.
      if (/^\.{1,2}\//.test(specifier) && !/\.[a-z]+$/i.test(specifier)) {
        return next(`${specifier}.js`, context);
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const fixture = `globalThis[Symbol.for("${mocksKey}")]`;
    if (url === reactUrl) return {format: 'module', shortCircuit: true, source: `export const {${Object.keys(react).filter((key) => key !== 'reset' && key !== 'begin').join(', ')}} = ${fixture}.react;`};
    if (url === apiUrl) return {format: 'module', shortCircuit: true, source: `${Object.keys(api).map((name) => `export const ${name} = ${fixture}.api.${name};`).join('\n')}`};
    // config.js reads Vite's import.meta.env, which does not exist in Node.
    if (url.endsWith('/src/app/config.js')) {
      return {format: 'module', shortCircuit: true, source: String(next(url, context).source).replaceAll('import.meta.env', '({})')};
    }
    return next(url, context);
  },
});
const {useDashboardData} = await import(sourceUrl.href);
hooks.deregister();

function makeHandlers(t) {
  const gates = Object.fromEntries(Object.keys(names).flatMap((group) => names[group].map((name) => [
    `${group}.${name}`, deferred(t),
  ])));
  const handlers = Object.fromEntries(Object.entries(names).map(([group, methods]) => [
    group,
    Object.fromEntries(methods.map((name) => [name, t.mock.fn(() => gates[`${group}.${name}`].promise)])),
  ]));
  handlers.museumApi.getProfile = t.mock.fn(async () => ({museum: {id: 'museum-a', name: 'Музей А'}}));
  return {gates, handlers};
}

function setup(t) {
  const {gates, handlers} = makeHandlers(t);
  current.handlers = handlers;
  let epoch = createRequestEpoch(requestContextKey({userId: 'user-a', museumId: 'museum-a', isAuthenticated: true}));
  epoch.mounted = true;
  const setSelectedFeedbackId = t.mock.fn();
  react.reset();
  // Capitalized harness name satisfies the hook rule for this test-only
  // stand-in for a React component render.
  const DashboardRender = (next = epoch) => {
    epoch = next;
    react.begin();
    return useDashboardData({selectedFeedbackId: 'feedback-1', setSelectedFeedbackId, contextEpoch: epoch});
  };
  const switchContext = (museumId, id) => {
    epoch.mounted = false;
    const next = createRequestEpoch(requestContextKey({userId: 'user-a', museumId, isAuthenticated: true}), id);
    next.mounted = true;
    return next;
  };
  return {gates, handlers, render: DashboardRender, switchContext, getEpoch: () => epoch};
}

test('ready summary appears while attendance is still pending', {timeout: 5000}, async (t) => {
  const f = setup(t);
  const initial = f.render();
  assert.equal(initial.dashboardStates.summary.status, 'loading');
  assert.equal(initial.dashboardStates.attendance.status, 'loading');

  const loading = f.render().loadConnectedData();
  await flush();
  f.gates['dashboardApi.summary'].resolve({visitors_per_month: 0, deltas: {visitors_per_month: 0}});
  await flush();
  const partial = f.render();
  assert.equal(partial.dashboardStates.summary.status, 'success');
  assert.equal(partial.dashboardData.summary[0].value, '0');
  assert.equal(partial.dashboardStates.attendance.status, 'loading');

  for (const gate of Object.values(f.gates)) if (gate.promise !== f.gates['museumApi.getProfile'].promise) gate.resolve({items: [], routes: [], activities: []});
  await loading;
});

test('one failed block keeps its neighbors and retries only itself', {timeout: 5000}, async (t) => {
  const f = setup(t);
  const loading = f.render().loadConnectedData();
  await flush();
  f.gates['dashboardApi.popularRoutes'].reject(new Error('503'));
  for (const [key, gate] of Object.entries(f.gates)) {
    if (key === 'dashboardApi.popularRoutes' || key === 'museumApi.getProfile') continue;
    if (key === 'dashboardApi.summary') gate.resolve({visitors_per_month: 3});
    else if (key === 'dashboardApi.attendance') gate.resolve({labels: [], values: []});
    else gate.resolve({items: [], routes: [], activities: []});
  }
  f.gates['museumApi.getProfile'].resolve({museum: {id: 'museum-a'}});
  await loading;
  const failed = f.render();
  assert.equal(failed.dashboardStates.popularRoutes.status, 'error');
  assert.equal(failed.dashboardStates.summary.status, 'success');
  assert.equal(failed.dashboardData.summary[0].value, '3');
  assert.equal(failed.notificationItems.length, 0);

  const retryGate = deferred(t);
  f.handlers.dashboardApi.popularRoutes.mock.mockImplementation(() => retryGate.promise);
  const capturesBeforeRetry = f.getEpoch().runs.get('popularRoutes') || 0;
  const retry = f.render().retryDashboardBlock('popularRoutes');
  const competing = await f.render().retryDashboardBlock('popularRoutes');
  assert.equal(competing, false);
  // The rejected duplicate must not capture a token and invalidate the
  // accepted retry before its response arrives.
  assert.equal(f.getEpoch().runs.get('popularRoutes'), capturesBeforeRetry + 1);
  assert.equal(f.handlers.dashboardApi.popularRoutes.mock.callCount(), 2);
  retryGate.resolve({routes: [{title: 'Маршрут', visits: 4}]});
  assert.equal(await retry, true);
  const recovered = f.render();
  assert.equal(recovered.dashboardStates.popularRoutes.status, 'success');
  assert.equal(recovered.dashboardData.popularRoutes[0].title, 'Маршрут');
  assert.equal(recovered.dashboardData.summary[0].value, '3');
});

test('A-B-A context switches ignore old successes and errors without blocking the new context', {timeout: 5000}, async (t) => {
  const f = setup(t);
  const epochA = f.getEpoch();
  const loadA = f.render().loadConnectedData();
  await flush();

  const epochB = f.switchContext('museum-b', 1);
  const inB = f.render(epochB);
  assert.equal(inB.dashboardStates.summary.status, 'loading');
  assert.deepEqual(inB.dashboardData.summary, []);

  f.gates['dashboardApi.summary'].resolve({visitors_per_month: 111});
  f.gates['dashboardApi.recentActivity'].reject(new Error('old'));
  await flush();
  const stillB = f.render();
  assert.equal(stillB.dashboardStates.summary.status, 'loading');
  assert.deepEqual(stillB.dashboardData.summary, []);

  f.handlers.dashboardApi.summary.mock.mockImplementation(async () => ({visitors_per_month: 222}));
  f.handlers.dashboardApi.attendance.mock.mockImplementation(async () => ({labels: [], values: []}));
  for (const [key, gate] of Object.entries(f.gates)) {
    if (key !== 'dashboardApi.summary' && key !== 'dashboardApi.attendance') gate.resolve({items: [], routes: [], activities: []});
  }
  await f.render().loadConnectedData();
  await flush();
  const loadedB = f.render();
  assert.equal(loadedB.dashboardData.summary[0].value, '222');

  const epochA2 = f.switchContext('museum-a', 2);
  const backInA = f.render(epochA2);
  assert.equal(backInA.dashboardStates.summary.status, 'loading');
  assert.deepEqual(backInA.dashboardData.summary, []);
  await f.render().loadConnectedData();
  await flush();
  assert.equal(f.render().dashboardData.summary[0].value, '222');
  assert.equal(epochA.mounted, false);

  for (const gate of Object.values(f.gates)) gate.resolve({items: [], routes: [], activities: []});
  await loadA;
});

test('a newer dashboard run wins over an older initial response in the same context', {timeout: 5000}, async (t) => {
  const f = setup(t);
  const oldLoad = f.render().loadConnectedData();
  await flush();
  const newer = deferred(t);
  f.handlers.dashboardApi.summary.mock.mockImplementation(() => newer.promise);
  const newLoad = f.render().loadConnectedData();
  await flush();
  newer.resolve({visitors_per_month: 22});
  await flush();
  assert.equal(f.render().dashboardData.summary[0].value, '22');
  f.gates['dashboardApi.summary'].resolve({visitors_per_month: 99});
  await flush();
  assert.equal(f.render().dashboardData.summary[0].value, '22');
  for (const [key, gate] of Object.entries(f.gates)) {
    if (key === 'dashboardApi.summary') continue;
    if (key === 'dashboardApi.attendance') gate.resolve({labels: [], values: []});
    else gate.resolve({items: [], routes: [], activities: []});
  }
  await Promise.all([oldLoad, newLoad]);
});

test('logout and unmount discard late responses; token refresh does not change context', {timeout: 5000}, async (t) => {
  assert.equal(requestContextKey({userId: 'user-a', museumId: 'museum-a', isAuthenticated: true, accessToken: 'old-token'}), requestContextKey({userId: 'user-a', museumId: 'museum-a', isAuthenticated: true, accessToken: 'new-token'}));
  assert.equal(requestContextKey({userId: 'user-a', museumId: 'museum-a', isAuthenticated: false}), '');
  const f = setup(t);
  const loading = f.render().loadConnectedData();
  await flush();
  f.getEpoch().mounted = false;
  f.gates['dashboardApi.summary'].resolve({visitors_per_month: 5});
  await flush();
  const afterLogout = f.render();
  assert.equal(afterLogout.dashboardStates.summary.status, 'loading');
  assert.deepEqual(afterLogout.dashboardData.summary, []);
  for (const gate of Object.values(f.gates)) gate.resolve({items: [], routes: [], activities: []});
  await loading;
});

test('a late museum profile cannot overwrite the active museum after its data is visible', {timeout: 5000}, async (t) => {
  const f = setup(t);
  const old = deferred();
  f.handlers.museumApi.getProfile.mock.mockImplementation(() => old.promise);
  const pendingA = f.render().loadMuseumProfile();
  const epochB = f.switchContext('museum-b', 1);
  f.render(epochB);
  f.handlers.museumApi.getProfile.mock.mockImplementation(async () => ({museum: {id: 'museum-b', name: 'Музей Б'}}));
  assert.equal(await f.render().loadMuseumProfile(), true);
  assert.equal(f.render().museumProfile.name, 'Музей Б');
  old.resolve({museum: {id: 'museum-a', name: 'Устаревший музей А'}});
  assert.equal(await pendingA, false);
  assert.equal(f.render().museumProfile.name, 'Музей Б');
});

test('profile failure stays retryable without exposing an earlier museum profile', {timeout: 5000}, async (t) => {
  const f = setup(t);
  await f.render().loadMuseumProfile();
  const epochB = f.switchContext('museum-b', 1);
  f.render(epochB);
  f.handlers.museumApi.getProfile.mock.mockImplementation(async () => { throw new Error('unavailable'); });
  assert.equal(await f.render().loadMuseumProfile(), false);
  assert.equal(f.render().museumProfile, null);
  f.handlers.museumApi.getProfile.mock.mockImplementation(async () => ({museum: {id: 'museum-b', name: 'Музей Б'}}));
  assert.equal(await f.render().loadMuseumProfile(), true);
  assert.equal(f.render().museumProfile.name, 'Музей Б');
});

test('a direct museum profile retry publishes its result and forces a render', {timeout: 5000}, async (t) => {
  const f = setup(t);
  assert.equal(f.render().museumProfile, null);
  const epoch = f.getEpoch();
  const capturesBefore = epoch.runs.get('museumProfile') || 0;

  await f.render().loadMuseumProfile();

  assert.equal(epoch.runs.get('museumProfile'), capturesBefore + 1);
  const loaded = f.render();
  assert.ok(loaded.museumProfile);
  assert.equal(loaded.museumProfile.name, 'Музей А');
  assert.equal(loaded.museumProfileLoadState.status, 'loaded');

  f.handlers.museumApi.getProfile.mock.mockImplementation(async () => {
    throw Object.assign(new Error('not found'), {status: 404});
  });
  await f.render().loadMuseumProfile();
  const failed = f.render();
  assert.equal(failed.museumProfileLoadState.status, 'missing');
  assert.equal(failed.museumProfile.name, 'Музей А');
});

import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {createRequestEpoch, requestContextKey} from './request-context.js';

const sourceUrl = new URL('./use-artifacts-data.js', import.meta.url);
const srcRoot = new URL('../', import.meta.url).href;
const mocksKey = 'test.artifacts-orchestration';
const mocks = Symbol.for(mocksKey);
const flush = async () => { for (let index = 0; index < 20; index += 1) await Promise.resolve(); };

function deferred(t) {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  t?.after(() => resolve({artifacts: [], user: {id: 'user-a', museum_id: 'museum-a'}}));
  return {promise, resolve, reject};
}

function createReact() {
  let slots = [];
  let cursor = 0;
  let pendingEffects = [];
  const same = (left, right) => Array.isArray(left) && Array.isArray(right)
    && left.length === right.length && left.every((item, index) => Object.is(item, right[index]));
  const slot = (factory) => {
    const index = cursor++;
    if (!(index in slots)) slots[index] = factory();
    return index;
  };
  return {
    reset() { slots = []; cursor = 0; pendingEffects = []; },
    begin() { cursor = 0; },
    useState(initial) {
      const index = slot(() => typeof initial === 'function' ? initial() : initial);
      return [slots[index], (value) => {
        slots[index] = typeof value === 'function' ? value(slots[index]) : value;
      }];
    },
    useEffect(effect, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || !same(previous.deps, deps)) {
        previous?.cleanup?.();
        slots[index] = {deps, effect, cleanup: null};
        pendingEffects.push(slots[index]);
      }
    },
    useEffectEvent(callback) {
      const index = slot(() => ({current: callback}));
      slots[index].current = callback;
      return (...args) => slots[index].current(...args);
    },
    runEffects() {
      for (const entry of pendingEffects.splice(0)) entry.cleanup = entry.effect();
    },
  };
}

const current = {handlers: null, listData: null};
const api = {
  artifactsApi: {list: (...args) => current.handlers.artifactsApi.list(...args)},
  authApi: {me: (...args) => current.handlers.authApi.me(...args)},
};
const react = createReact();
globalThis[mocks] = {react, api, listData: (list) => current.listData(list)};

const stubFor = (name) => new URL(`./test-artifacts-${name}.js?${Date.now()}`, sourceUrl).href;
const reactUrl = stubFor('react');
const apiUrl = stubFor('api');
const listDataUrl = stubFor('list-data');
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.startsWith(srcRoot)) {
      if (specifier === 'react') return {url: reactUrl, shortCircuit: true};
      if (specifier === '../api') return {url: apiUrl, shortCircuit: true};
      if (specifier === './artifact-list-data') return {url: listDataUrl, shortCircuit: true};
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const fixture = `globalThis[Symbol.for("${mocksKey}")]`;
    if (url === reactUrl) return {format: 'module', shortCircuit: true, source: `export const {useState, useEffect, useEffectEvent} = ${fixture}.react;`};
    if (url === apiUrl) return {format: 'module', shortCircuit: true, source: `export const artifactsApi = ${fixture}.api.artifactsApi;\nexport const authApi = ${fixture}.api.authApi;`};
    if (url === listDataUrl) return {format: 'module', shortCircuit: true, source: `export const loadAllArtifacts = (list) => ${fixture}.listData(list);`};
    return next(url, context);
  },
});
const {useArtifactsData} = await import(sourceUrl.href);
hooks.deregister();

function setup(t, {bootstrapGate, reloadGate, meGate, connectedGate, sessionRefreshes = [], unauthorized = []}) {
  const list = t.mock.fn(() => list.calls++ === 0 ? bootstrapGate.promise : reloadGate.promise);
  list.calls = 0;
  const me = t.mock.fn(() => meGate.promise);
  current.handlers = {artifactsApi: {list}, authApi: {me}};
  current.listData = list;
  const epoch = createRequestEpoch(requestContextKey({userId: 'user-a', museumId: 'museum-a', isAuthenticated: true}));
  epoch.mounted = true;
  const loadConnectedData = t.mock.fn(() => connectedGate.promise);
  // Capitalized harness name satisfies the hook rule for this test-only
  // stand-in for a React component render.
  const RenderArtifacts = () => {
    react.begin();
    return useArtifactsData({
      session: {accessToken: 'fixture-token', user: {id: 'user-a', museum_id: 'museum-a'}},
      isAuthenticated: true,
      onSessionRefresh: (user) => sessionRefreshes.push(user),
      onUnauthorized: () => unauthorized.push(true),
      loadConnectedData,
      contextEpoch: epoch,
    });
  };
  react.reset();
  return {epoch, list, me, loadConnectedData, render: RenderArtifacts};
}

test('a newer artifact reload supersedes an older bootstrap in the same context', {timeout: 5000}, async (t) => {
  const bootstrapGate = deferred(t);
  const reloadGate = deferred(t);
  const meGate = deferred(t);
  const connectedGate = deferred(t);
  const sessionRefreshes = [];
  const f = setup(t, {bootstrapGate, reloadGate, meGate, connectedGate, sessionRefreshes});

  assert.equal(f.render().artifactsLoading, false);
  react.runEffects();
  assert.equal(f.render().artifactsLoading, true);
  assert.equal(f.loadConnectedData.mock.callCount(), 1);
  assert.equal(f.epoch.runs.get('artifacts'), 1);

  const reload = f.render().loadArtifacts();
  assert.equal(f.epoch.runs.get('artifacts'), 2);
  reloadGate.resolve({artifacts: [{id: 'from-reload'}]});
  await reload;
  // The dashboard request is still pending; artifacts must publish anyway.
  assert.deepEqual(f.render().artifacts, [{id: 'from-reload'}]);
  assert.equal(f.render().artifactsLoading, false);

  meGate.resolve({user: {id: 'user-a', museum_id: 'museum-a'}});
  bootstrapGate.resolve({artifacts: [{id: 'from-bootstrap'}]});
  await flush();
  assert.deepEqual(f.render().artifacts, [{id: 'from-reload'}]);
  assert.equal(f.list.mock.callCount(), 2);
  // The stale bootstrap must not refresh the session after a newer reload.
  assert.equal(sessionRefreshes.length, 0);
  connectedGate.resolve();
  await connectedGate.promise;
});

test('a current bootstrap refreshes the session and publishes artifacts', {timeout: 5000}, async (t) => {
  const bootstrapGate = deferred(t);
  const reloadGate = deferred(t);
  const meGate = deferred(t);
  const connectedGate = deferred(t);
  const sessionRefreshes = [];
  const f = setup(t, {bootstrapGate, reloadGate, meGate, connectedGate, sessionRefreshes});

  f.render();
  react.runEffects();
  meGate.resolve({user: {id: 'user-a', museum_id: 'museum-a'}});
  bootstrapGate.resolve({artifacts: [{id: 'from-bootstrap'}]});
  await flush();

  assert.deepEqual(f.render().artifacts, [{id: 'from-bootstrap'}]);
  assert.equal(sessionRefreshes.length, 1);
  assert.equal(sessionRefreshes[0].user.id, 'user-a');
  connectedGate.resolve();
  await connectedGate.promise;
});

test('unauthorized bootstrap still signs out and never publishes artifacts', {timeout: 5000}, async (t) => {
  const bootstrapGate = deferred(t);
  const reloadGate = deferred(t);
  const meGate = deferred(t);
  const connectedGate = deferred(t);
  const unauthorized = [];
  const f = setup(t, {bootstrapGate, reloadGate, meGate, connectedGate, unauthorized});

  assert.equal(f.render().artifactsLoading, false);
  react.runEffects();
  meGate.reject(Object.assign(new Error('unauthorized'), {message: 'unauthorized'}));
  bootstrapGate.resolve({artifacts: [{id: 'must-not-appear'}]});
  await flush();

  assert.equal(unauthorized.length, 1);
  assert.deepEqual(f.render().artifacts, []);
  assert.equal(f.render().artifactsLoading, false);
  connectedGate.resolve();
  await connectedGate.promise;
});

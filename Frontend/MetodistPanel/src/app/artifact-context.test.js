import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {createRequestEpoch} from './request-context.js';

const deferred = () => Promise.withResolvers();
const flush = async () => { for (let i = 0; i < 16; i += 1) await Promise.resolve(); };
const source = new URL('./use-artifacts-data.js', import.meta.url);
const fixtureKey = Symbol.for('test.artifact-context');
let slots = [];
let cursor = 0;
let effects = [];
const equalDeps = (a, b) => a?.length === b?.length && a?.every((value, i) => Object.is(value, b[i]));
const react = {
  useState(initial) {
    const i = cursor++;
    if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
    return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }];
  },
  useEffect(effect, deps) {
    const i = cursor++;
    if (!slots[i] || !equalDeps(slots[i].deps, deps)) {
      const old = slots[i];
      slots[i] = {deps};
      effects.push(() => { old?.cleanup?.(); slots[i].cleanup = effect(); });
    }
  },
  useEffectEvent(callback) {
    const i = cursor++;
    slots[i] ??= {callback};
    slots[i].callback = callback;
    return (...args) => slots[i].callback(...args);
  },
};
let list;
let me;
globalThis[fixtureKey] = {react, api: {
  artifactsApi: {list: (...args) => list(...args)},
  authApi: {me: (...args) => me(...args)},
}};
const reactURL = new URL('./test-artifact-react.js', source).href;
const apiURL = new URL('./test-artifact-api.js', source).href;
const loader = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL === source.href && specifier === 'react') return {url: reactURL, shortCircuit: true};
    if (context.parentURL === source.href && specifier === '../api') return {url: apiURL, shortCircuit: true};
    if (context.parentURL === source.href && specifier === './artifact-list-data') return next('./artifact-list-data.js', context);
    return next(specifier, context);
  },
  load(url, context, next) {
    const access = 'globalThis[Symbol.for("test.artifact-context")]';
    if (url === reactURL) return {format: 'module', shortCircuit: true, source: `export const {useState,useEffect,useEffectEvent} = ${access}.react;`};
    if (url === apiURL) return {format: 'module', shortCircuit: true, source: `export const {artifactsApi,authApi} = ${access}.api;`};
    return next(url, context);
  },
});
const {useArtifactsData} = await import(source.href);
loader.deregister();
delete globalThis[fixtureKey];

function setup(t) {
  slots = []; effects = []; cursor = 0;
  let epoch = createRequestEpoch('user-a\u0000museum-a', 0, true);
  let museumId = 'museum-a';
  let accessToken = 'token-a';
  const connected = deferred();
  const connectedData = t.mock.fn(() => connected.promise);
  me = t.mock.fn(async () => ({user: {id: 'user-a', museum_id: museumId}}));
  // Capitalized harness name satisfies the hook rule for this test-only
  // stand-in for a React component render.
  const RenderArtifacts = () => {
    cursor = 0;
    const result = useArtifactsData({
      session: {accessToken, user: {id: 'user-a', museum_id: museumId}},
      isAuthenticated: true,
      onSessionRefresh() {}, onUnauthorized() {},
      loadConnectedData: connectedData, contextEpoch: epoch,
    });
    const pending = effects; effects = []; pending.forEach((effect) => effect());
    return result;
  };
  const switchMuseum = (id) => {
    epoch.mounted = false;
    epoch = createRequestEpoch(`user-a\u0000${id}`, epoch.id + 1, true);
    museumId = id;
    accessToken = `token-${id}`;
  };
  t.after(() => {epoch.mounted = false; connected.resolve();});
  return {render: RenderArtifacts, switchMuseum, connectedData, rotateToken: () => {accessToken = 'rotated';}, unmount: () => {epoch.mounted = false;}};
}

test('artifact bootstrap publishes without waiting for unrelated connected requests', {timeout: 3000}, async (t) => {
  const f = setup(t);
  list = t.mock.fn(async () => ({artifacts: [{id: 'draft-a'}]}));
  f.render(); await flush();
  assert.deepEqual(f.render().artifacts, [{id: 'draft-a'}]);
  assert.equal(f.render().artifactsLoading, false);
  assert.equal(f.connectedData.mock.callCount(), 1);
  f.rotateToken(); f.render(); await flush();
  assert.equal(list.mock.callCount(), 1, 'normal token rotation must not restart bootstrap');
});

test('a successful artifact reload supersedes an older pending bootstrap', {timeout: 3000}, async (t) => {
  const f = setup(t);
  const old = deferred();
  list = t.mock.fn(() => old.promise);
  f.render();
  list.mock.mockImplementation(async () => ({artifacts: [{id: 'newer'}]}));
  await f.render().loadArtifacts();
  old.resolve({artifacts: [{id: 'obsolete'}]}); await flush();
  assert.deepEqual(f.render().artifacts, [{id: 'newer'}]);
});

test('A-B-A artifact loading rejects old success and error responses', {timeout: 3000}, async (t) => {
  const f = setup(t);
  const firstA = deferred(); const firstB = deferred();
  list = t.mock.fn(() => firstA.promise);
  f.render();
  f.switchMuseum('museum-b');
  list.mock.mockImplementation(() => firstB.promise);
  assert.deepEqual(f.render().artifacts, []);
  f.switchMuseum('museum-a');
  list.mock.mockImplementation(async () => ({artifacts: [{id: 'current-a'}]}));
  f.render(); await flush();
  firstA.resolve({artifacts: [{id: 'old-a'}]});
  firstB.reject(new Error('obsolete error')); await flush();
  const current = f.render();
  assert.deepEqual(current.artifacts, [{id: 'current-a'}]);
  assert.equal(current.artifactsError, '');
  assert.equal(current.artifactsLoading, false);
});

test('unmounted artifact loader cannot apply its late response', {timeout: 3000}, async (t) => {
  const f = setup(t); const pending = deferred();
  list = t.mock.fn(() => pending.promise);
  f.render(); f.unmount(); pending.resolve({artifacts: [{id: 'late'}]}); await flush();
  assert.deepEqual(f.render().artifacts, []);
});

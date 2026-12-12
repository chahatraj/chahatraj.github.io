import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const policy = JSON.parse(readFileSync(new URL('../config/analytics-regions.json', import.meta.url), 'utf8'));
const code = readFileSync(new URL('../config/gtm-regional-analytics.js', import.meta.url), 'utf8');

function defaultsAt(timestamp) {
  const calls = [];
  let completed = false;
  vm.runInNewContext(code, {
    require(name) {
      if (name === 'setDefaultConsentState') return state => calls.push(state);
      if (name === 'getTimestampMillis') return () => timestamp;
      throw new Error(`Unexpected API ${name}`);
    },
    data: { gtmOnSuccess: () => { completed = true; } }
  });
  assert.equal(completed, true);
  return calls;
}

function stateFor(calls, region) {
  return calls.reduce((state, call) => !call.region || call.region.includes(region) ? { ...state, ...call } : state, {});
}

test('regional grants match the reviewed policy while unknown and consent-required regions stay denied', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');
  const calls = defaultsAt(now);
  const expected = policy.groups.flatMap(group => group.regions.map(region => region.code)).sort();
  const actual = calls.flatMap(call => Array.from(call.region || [])).sort();
  assert.deepEqual(actual, expected);
  assert.equal(new Set(actual).size, actual.length);
  const blocked = ['ZZ', '', 'GB', 'CH', 'DE', 'FR', 'CN', 'BD', 'CA', 'CA-QC', 'RU', 'AE', 'IR', 'SO', 'LR', 'HK', 'JP', 'SG', 'TW', 'BR', 'BM', 'SC', 'UA', 'PR'];
  for (const region of [...expected, ...blocked]) {
    const state = stateFor(calls, region);
    assert.equal(state.analytics_storage, expected.includes(region) ? 'granted' : 'denied', region);
    for (const field of ['ad_storage', 'ad_user_data', 'ad_personalization']) assert.equal(state[field], 'denied', `${region} ${field}`);
  }
});

test('Sri Lanka stops before its new duties while India remains temporarily enabled', () => {
  const cutoff = Date.parse(policy.groups.find(group => group.id === 'sri-lanka-transition').expiresBefore);
  assert.equal(stateFor(defaultsAt(cutoff - 1), 'LK').analytics_storage, 'granted');
  const calls = defaultsAt(cutoff);
  assert.equal(stateFor(calls, 'LK').analytics_storage, 'denied');
  assert.equal(stateFor(calls, 'IN').analytics_storage, 'granted');
  assert.equal(stateFor(calls, 'US').analytics_storage, 'granted');
});

test('India switches back to denied at the legal transition cutoff, leaving other grants intact', () => {
  const cutoff = Date.parse(policy.groups.find(group => group.id === 'india-transition').expiresBefore);
  assert.equal(stateFor(defaultsAt(cutoff - 1), 'IN').analytics_storage, 'granted');
  for (const now of [cutoff, Date.parse('2027-05-13T00:00:00Z'), Date.parse('2030-01-01T00:00:00Z')]) {
    const calls = defaultsAt(now);
    assert.equal(stateFor(calls, 'IN').analytics_storage, 'denied');
    assert.equal(stateFor(calls, 'US').analytics_storage, 'granted');
    assert.equal(stateFor(calls, 'BD').analytics_storage, 'denied');
  }
});

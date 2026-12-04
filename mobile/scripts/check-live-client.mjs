import assert from 'node:assert/strict';

import { hostedApiUrl, resolveApiUrl, resolveDataMode } from '../src/lib/config.ts';
import {
  clearWebSessionToken,
  readWebSessionToken,
  writeWebSessionToken,
} from '../src/lib/auth/web-session.ts';

assert.equal(resolveDataMode(undefined, 'development'), 'mock');
assert.equal(resolveDataMode(undefined, 'test'), 'mock');
assert.equal(resolveDataMode('mock', 'production'), 'mock');
assert.equal(resolveDataMode(undefined, 'production'), 'mock');
assert.equal(resolveDataMode('live', 'development'), 'mock');

assert.equal(resolveApiUrl(undefined, 'mock'), '');
assert.equal(resolveApiUrl(undefined, 'live'), '');
assert.equal(resolveApiUrl('https://orderfit-api.onrender.com/', 'live'), '');
assert.equal(resolveApiUrl('http://10.0.2.2:8001', 'live'), '');
assert.equal(hostedApiUrl, '');

const saved = new Map();
const storage = {
  getItem: (key) => (saved.has(key) ? saved.get(key) : null),
  setItem: (key, value) => saved.set(key, value),
  removeItem: (key) => saved.delete(key),
};
assert.equal(readWebSessionToken(storage), null);
writeWebSessionToken(storage, '');
assert.equal(readWebSessionToken(storage), null);
writeWebSessionToken(storage, 'session-token');
assert.equal(readWebSessionToken(storage), 'session-token');
clearWebSessionToken(storage);
assert.equal(readWebSessionToken(storage), null);
assert.equal(readWebSessionToken(null), null);

console.log('Standalone mock-only config and web session storage checks passed.');

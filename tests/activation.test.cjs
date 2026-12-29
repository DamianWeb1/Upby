const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), vm = require('vm'), ts = require('typescript');
function load(file) { const c = { exports: {}, require }; vm.createContext(c); vm.runInContext(ts.transpile(fs.readFileSync(file, 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }), c); return c.exports; }
const { FIRST_LOG_TEMPLATES, usernameStatusFor, canContinueIdentity } = load('app/activation.ts');

test('username is only available after a clean check', () => {
  const base = { username: 'damian', checkedUsername: 'damian', ownerId: null, currentUserId: 'me', checking: false, failed: false };
  assert.equal(usernameStatusFor(base), 'available');
  assert.equal(usernameStatusFor({ ...base, ownerId: 'someone-else' }), 'taken');
  assert.equal(usernameStatusFor({ ...base, ownerId: 'me' }), 'available');
  assert.equal(usernameStatusFor({ ...base, failed: true }), 'error');
  assert.equal(usernameStatusFor({ ...base, checking: true }), 'checking');
  assert.equal(usernameStatusFor({ ...base, checkedUsername: 'other' }), 'checking');
  assert.equal(usernameStatusFor({ ...base, username: 'da' }), 'idle');
});

test('identity step blocks taken or unchecked usernames', () => {
  assert.equal(canContinueIdentity('Damian', 'available'), true);
  assert.equal(canContinueIdentity('Damian', 'taken'), false);
  assert.equal(canContinueIdentity('Damian', 'checking'), false);
  assert.equal(canContinueIdentity('D', 'available'), false);
});

test('first log templates map to real categories', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(FIRST_LOG_TEMPLATES.map((item) => item.category))),
    ['Bounties', 'Content', 'Airdrops', 'X Monetization', 'Trading', 'Other']);
});

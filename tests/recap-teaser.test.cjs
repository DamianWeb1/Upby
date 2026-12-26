const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), vm = require('vm'), ts = require('typescript');
function load(file, requireFn) { const c = { exports: {}, require: requireFn }; vm.createContext(c); vm.runInContext(ts.transpile(fs.readFileSync(file, 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }), c); return c.exports; }
const periods = load('app/insight-periods.ts');
const { recapTeaser } = load('app/recap-teaser.ts', () => periods);
const plain = (value) => JSON.parse(JSON.stringify(value));

test('teaser only shows in the last days of December', () => {
  assert.equal(recapTeaser('2026-12-25', ['2026-12-01']), null);
  assert.equal(recapTeaser('2026-11-30', ['2026-11-01']), null);
  assert.equal(recapTeaser('2027-01-01', ['2026-12-01']), null);
  assert.equal(recapTeaser('invalid', []), null);
});

test('users with year logs get the recap variant and a countdown', () => {
  assert.deepEqual(plain(recapTeaser('2026-12-26', ['2026-03-01', '2026-12-20', '2025-12-31', undefined])),
    { year: '2026', daysLeft: 5, yearLogs: 2, variant: 'recap' });
  assert.equal(recapTeaser('2026-12-31', ['2026-12-31']).daysLeft, 0);
});

test('users with no year logs get the start variant', () => {
  assert.deepEqual(plain(recapTeaser('2026-12-30', [])),
    { year: '2026', daysLeft: 1, yearLogs: 0, variant: 'start' });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, validPassword } from './validate-input.js';

test('normalizeEmail trims and lowercases valid addresses', () => {
  assert.equal(normalizeEmail('  Sample.User@Example.com '), 'sample.user@example.com');
});

test('normalizeEmail rejects malformed and oversized inputs', () => {
  assert.equal(normalizeEmail('not-an-email'), null);
  assert.equal(normalizeEmail('person @example.com'), null);
  assert.equal(normalizeEmail('a'.repeat(250) + '@example.com'), null);
  assert.equal(normalizeEmail(null), null);
});

test('validPassword enforces length, case and digit requirements', () => {
  assert.equal(validPassword('StrongPassword2026'), true);
  assert.equal(validPassword('short1A'), false);
  assert.equal(validPassword('alllowercase123'), false);
  assert.equal(validPassword('NOLOWERCASE123'), false);
  assert.equal(validPassword('ThisPasswordHasNoDigit'), false);
  assert.equal(validPassword('A'.repeat(73) + 'a1'), false);
  assert.equal(validPassword('Ä'.repeat(36) + 'a1'), false);
});

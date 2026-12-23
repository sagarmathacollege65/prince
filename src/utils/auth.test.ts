import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveDisplayNameFromEmail, validateAuthInput } from './auth';

test('validateAuthInput rejects invalid email, short password, and missing homeLocation on login', () => {
  const res = validateAuthInput({
    mode: 'login',
    email: 'not-an-email',
    password: '123',
    homeLocation: 'Hi',
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.email);
  assert.ok(res.errors.password);
  assert.ok(res.errors.homeLocation);
  assert.equal(res.errors.name, undefined);
});

test('validateAuthInput succeeds on login when email, password, and homeLocation are valid', () => {
  const res = validateAuthInput({
    mode: 'login',
    email: 'maya@example.com',
    password: 'password123',
    homeLocation: 'Lazimpat Ward 2, House 14B',
  });
  assert.equal(res.valid, true);
  assert.deepEqual(res.errors, {});
});

test('validateAuthInput requires name and homeLocation in register mode', () => {
  const invalid = validateAuthInput({
    mode: 'register',
    name: '',
    email: 'alex@example.com',
    password: 'password123',
    homeLocation: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.homeLocation);

  const valid = validateAuthInput({
    mode: 'register',
    name: 'Alex Rivera',
    email: 'alex@example.com',
    password: 'password123',
    homeLocation: 'Baluwatar Lane 5, Kathmandu',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('deriveDisplayNameFromEmail formats clean display names', () => {
  assert.equal(deriveDisplayNameFromEmail('maya.lindholm@studio.com'), 'Maya Lindholm');
  assert.equal(deriveDisplayNameFromEmail('chef_marco@hearth.io'), 'Chef Marco');
});

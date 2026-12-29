import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  safeResolveInside,
  timingSafeEqualsString,
} from '../server/security.ts';
import { getCreditsForImage, getCreditsForVideo } from '../server/store.ts';

test('password hashing uses random salts and verifies accurately', () => {
  const h1 = hashPassword('InfinityStudio!2026');
  const h2 = hashPassword('InfinityStudio!2026');
  assert.notEqual(h1, h2, 'identical passwords must produce distinct salted hashes');
  assert.equal(verifyPassword('InfinityStudio!2026', h1), true);
  assert.equal(verifyPassword('wrong-password', h1), false);
  assert.equal(verifyPassword('InfinityStudio!2026', 'malformed'), false);
});

test('HMAC bearer tokens verify valid payloads and reject tampering', () => {
  const token = signSessionToken({
    sub: 'usr_abc123',
    email: 'creator@example.com',
    role: 'creator',
  });
  const payload = verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, 'usr_abc123');
  assert.equal(payload.email, 'creator@example.com');
  assert.equal(payload.role, 'creator');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered), null);
  assert.equal(verifySessionToken('invalid'), null);
});

test('safeResolveInside blocks path traversal attempts', () => {
  const base = '/tmp/bk-assets';
  assert.equal(safeResolveInside(base, '123_abc.png'), '/tmp/bk-assets/123_abc.png');
  assert.equal(safeResolveInside(base, '../secret.env'), null);
  assert.equal(safeResolveInside(base, '../../etc/passwd'), null);
  assert.equal(safeResolveInside(base, 'sub/../../outside.png'), null);
});

test('timingSafeEqualsString compares strings cleanly', () => {
  assert.equal(timingSafeEqualsString('alpha', 'alpha'), true);
  assert.equal(timingSafeEqualsString('alpha', 'beta'), false);
  assert.equal(timingSafeEqualsString('alpha', 'alpha2'), false);
});

test('credit pricing calculations match tier rules', () => {
  assert.equal(getCreditsForImage('gemini-3.1-flash-lite-image', '1K'), 10);
  assert.equal(getCreditsForImage('gemini-nano-banana-3', '1K'), 18);
  assert.equal(getCreditsForImage('gemini-nano-banana-3', '2K'), 25);
  assert.equal(getCreditsForImage('gemini-nano-banana-3', '4K'), 38);

  assert.equal(getCreditsForVideo('720p', 5), 45);
  assert.equal(getCreditsForVideo('720p', 10), 65);
  assert.equal(getCreditsForVideo('1080p', 6), 69);
  assert.equal(getCreditsForVideo('4k', 10), 110);
});

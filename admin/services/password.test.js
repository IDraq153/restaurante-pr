import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from './password.js';

test('acepta solo la contraseña correcta', async () => {
  const guardada = await hashPassword('Clave-Segura1');
  assert.ok(guardada.length <= 100);
  assert.notEqual(guardada, await hashPassword('Clave-Segura1'));
  assert.equal(await verifyPassword('Clave-Segura1', guardada), true);
  assert.equal(await verifyPassword('clave-segura1', guardada), false);
});

test('nunca acepta algo guardado sin cifrar', async () => {
  for (const guardada of ['123', '', '!', undefined, 'scrypt$', 'scrypt$123$', 'scrypt$123$123']) {
    assert.equal(await verifyPassword('123', guardada), false);
  }
});

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { cabeceras, otrasWebs, sslBase } from './seguridad.js';

let servidor, url;
before(async () => {
  const app = express();
  app.use(cabeceras, otrasWebs);
  app.get('/', (req, res) => res.send('ok'));
  servidor = app.listen(0, '127.0.0.1');
  await new Promise((ok) => servidor.once('listening', ok));
  url = `http://127.0.0.1:${servidor.address().port}/`;
});
after(() => servidor.close());

const permitido = async (origin) => (await fetch(url, { headers: { origin } })).headers.get('access-control-allow-origin');

test('la página no se puede mostrar dentro de otra web', async () => {
  const { headers } = await fetch(url);
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
});

test('solo acepta las webs exactas de CORS_ORIGIN', async () => {
  delete process.env.CORS_ORIGIN;
  assert.equal(await permitido('http://localhost:3000'), null);
  process.env.CORS_ORIGIN = 'https://mi-web.pe, https://otra.pe/';
  assert.equal(await permitido('https://mi-web.pe'), 'https://mi-web.pe');
  assert.equal(await permitido('https://otra.pe'), 'https://otra.pe');
  assert.equal(await permitido('https://mi-web.pe.malo.com'), null);
  process.env.CORS_ORIGIN = '*';
  assert.equal(await permitido('https://malo.com'), null);
  delete process.env.CORS_ORIGIN;
});

test('con certificado se comprueba la identidad de la base', () => {
  process.env.DB_SSL = 'true';
  process.env.DB_SSL_CA = 'linea1\\nlinea2';
  assert.deepEqual(sslBase().ssl, { require: true, rejectUnauthorized: true, ca: 'linea1\nlinea2' });
  delete process.env.DB_SSL_CA;
  assert.equal(sslBase().ssl.rejectUnauthorized, false);
  delete process.env.DB_SSL;
  assert.deepEqual(sslBase(), {});
});

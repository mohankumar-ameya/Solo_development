import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach } from 'vitest';
import { makeClient, makeTempFile, expectError, TEST_API_KEY } from './helpers.js';

const SERVER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'server.js');

function startServerWith(apiKey) {
  const env = { ...process.env, TODOS_FILE: makeTempFile() };
  delete env.API_KEY;
  if (apiKey !== undefined) env.API_KEY = apiKey;
  return spawnSync(process.execPath, [SERVER], { env, encoding: 'utf8', timeout: 5000 });
}

describe('API_KEY at startup', () => {
  it('edge 1: refuses to start when API_KEY is unset, empty or whitespace', () => {
    for (const apiKey of [undefined, '', '   ']) {
      const result = startServerWith(apiKey);
      expect(result.status).not.toBe(0);
      expect(result.status).not.toBeNull();
      expect(result.stderr).toMatch(/API_KEY/);
    }
  });
});

describe('X-API-Key auth', () => {
  let api;
  let anon;

  beforeEach(() => {
    ({ api, anon } = makeClient());
  });

  it('AC2: missing, empty, whitespace or wrong key is 401 UNAUTHORIZED', async () => {
    expectError(await anon.get('/todos'), 401, 'UNAUTHORIZED');
    for (const key of ['', '   ', 'wrong']) {
      expectError(await anon.get('/todos').set('X-API-Key', key), 401, 'UNAUTHORIZED');
    }
  });

  it('AC2: every failure uses the same message', async () => {
    const missing = await anon.get('/todos');
    const wrong = await anon.get('/todos').set('X-API-Key', 'wrong');
    expect(missing.body).toEqual(wrong.body);
    expect(missing.body.error.message).toBe('missing or invalid API key');
  });

  it('edge 2: key value is case-sensitive', async () => {
    expectError(await anon.get('/todos').set('X-API-Key', TEST_API_KEY.toUpperCase()), 401, 'UNAUTHORIZED');
  });

  it('edge 3: header name is case-insensitive', async () => {
    expect((await anon.get('/todos').set('x-api-key', TEST_API_KEY)).status).toBe(200);
  });

  it('AC7: the correct key reaches the existing endpoints', async () => {
    expect((await api.post('/todos').send({ title: 'A' })).status).toBe(201);
    expect((await api.get('/todos/1')).status).toBe(200);
  });

  it('edge 4: auth runs before 404, id check and JSON parsing', async () => {
    expectError(await anon.get('/nope'), 401, 'UNAUTHORIZED');
    expectError(await api.get('/nope'), 404, 'NOT_FOUND');
    expectError(await anon.get('/todos/abc'), 401, 'UNAUTHORIZED');
    expectError(await api.get('/todos/abc'), 400, 'INVALID_ID');
    const badJson = (req) => req.set('Content-Type', 'application/json').send('{bad');
    expectError(await badJson(anon.post('/todos')), 401, 'UNAUTHORIZED');
    expectError(await badJson(api.post('/todos')), 400, 'INVALID_JSON');
  });

  it('auth covers the new endpoints', async () => {
    expectError(await anon.get('/todos/stats'), 401, 'UNAUTHORIZED');
    expectError(await anon.delete('/todos/completed'), 401, 'UNAUTHORIZED');
  });
});

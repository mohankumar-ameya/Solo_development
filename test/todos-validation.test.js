import { describe, it, expect, beforeEach } from 'vitest';
import { makeClient, expectError } from './helpers.js';

describe('validation', () => {
  let api;

  beforeEach(() => {
    ({ api } = makeClient());
  });

  const post = (body) => api.post('/todos').send(body);
  const sendRaw = (req, raw) => req.set('Content-Type', 'application/json').send(raw);

  it('edge 1: trims the title; whitespace-only is 400', async () => {
    expect((await post({ title: '  Buy milk  ' })).body.title).toBe('Buy milk');
    expectError(await post({ title: '   ' }), 400, 'VALIDATION_ERROR');
  });

  it('AC5: missing title is 400', async () => {
    expectError(await post({ done: true }), 400, 'VALIDATION_ERROR');
  });

  it('edge 2: 200 code points ok, 201 is 400 (ascii and emoji)', async () => {
    const emoji = String.fromCodePoint(0x1f600);
    expect((await post({ title: 'a'.repeat(200) })).status).toBe(201);
    expectError(await post({ title: 'a'.repeat(201) }), 400, 'VALIDATION_ERROR');
    expect((await post({ title: emoji.repeat(200) })).status).toBe(201);
    expectError(await post({ title: emoji.repeat(201) }), 400, 'VALIDATION_ERROR');
  });

  it('edge 3: wrong types are 400 with no coercion', async () => {
    const bodies = [{ title: 123 }, { title: 'a', done: 'true' }, { title: 'a', done: null }, { title: 'a', done: 1 }];
    for (const body of bodies) {
      expectError(await post(body), 400, 'VALIDATION_ERROR');
    }
  });

  it('non-object JSON bodies are 400 VALIDATION_ERROR', async () => {
    for (const raw of ['[1]', 'null', '"hi"', '42']) {
      expectError(await sendRaw(api.post('/todos'), raw), 400, 'VALIDATION_ERROR');
    }
  });

  it('edge 5: malformed id is 400 INVALID_ID on get, patch, delete', async () => {
    for (const id of ['abc', '0', '-1', '1.5', '01', '1e3']) {
      expectError(await api.get(`/todos/${id}`), 400, 'INVALID_ID');
      expectError(await api.patch(`/todos/${id}`).send({ done: true }), 400, 'INVALID_ID');
      expectError(await api.delete(`/todos/${id}`), 400, 'INVALID_ID');
    }
  });

  it('edge 6: malformed JSON is 400 INVALID_JSON', async () => {
    await post({ title: 'A' });
    expectError(await sendRaw(api.post('/todos'), '{"title":'), 400, 'INVALID_JSON');
    expectError(await sendRaw(api.patch('/todos/1'), '{"title":'), 400, 'INVALID_JSON');
  });

  it('id check runs before the body check', async () => {
    expectError(await sendRaw(api.patch('/todos/abc'), '{"title":'), 400, 'INVALID_ID');
  });

  it('edge 7: POST without JSON content type is 400 VALIDATION_ERROR', async () => {
    const res = await api.post('/todos').set('Content-Type', 'text/plain').send('{"title":"x"}');
    expectError(res, 400, 'VALIDATION_ERROR');
  });

  it('edge 8: empty or unknown-only PATCH is 400', async () => {
    await post({ title: 'A' });
    expectError(await api.patch('/todos/1').send({}), 400, 'VALIDATION_ERROR');
    expectError(await api.patch('/todos/1').send({ priority: 1 }), 400, 'VALIDATION_ERROR');
  });

  it('PATCH validates title and done like POST and leaves the todo unchanged', async () => {
    await post({ title: 'A' });
    expectError(await api.patch('/todos/1').send({ title: '  ' }), 400, 'VALIDATION_ERROR');
    expectError(await api.patch('/todos/1').send({ done: 'yes' }), 400, 'VALIDATION_ERROR');
    expect((await api.get('/todos/1')).body).toMatchObject({ title: 'A', done: false });
  });
});

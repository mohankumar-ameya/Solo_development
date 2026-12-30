import { createRequire } from 'node:module';
import { describe, it, expect } from 'vitest';
import { makeClient, makeClientWithData, makeTodo, expectError } from './helpers.js';

const { version } = createRequire(import.meta.url)('../package.json');

describe('GET /health', () => {
  it('AC5 / edge 8: is public and returns status and version', async () => {
    const { anon, api } = makeClient();
    for (const client of [anon, api]) {
      const res = await client.get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', version });
    }
  });

  it('other methods on /health need the key, then 404', async () => {
    const { anon, api } = makeClient();
    expectError(await anon.post('/health'), 401, 'UNAUTHORIZED');
    expectError(await api.post('/health'), 404, 'NOT_FOUND');
  });
});

describe('GET /todos/stats', () => {
  it('edge 5: empty store returns all zeros with every key', async () => {
    const { api } = makeClient();
    const res = await api.get('/todos/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 0, done: 0, pending: 0, byPriority: { low: 0, medium: 0, high: 0 } });
  });

  it('AC3: counts total, done, pending and per priority; ignores query', async () => {
    const data = {
      nextId: 6,
      todos: [
        makeTodo(1, { done: true, priority: 'low' }),
        makeTodo(2, { priority: 'high' }),
        makeTodo(3, { done: true }),
        makeTodo(4),
        { id: 5, title: 'old', done: false, createdAt: '2026-12-30T08:00:00.000Z' },
      ],
    };
    const { api } = makeClientWithData(data);
    const expected = { total: 5, done: 2, pending: 3, byPriority: { low: 1, medium: 3, high: 1 } };
    expect((await api.get('/todos/stats')).body).toEqual(expected);
    expect((await api.get('/todos/stats?done=true')).body).toEqual(expected);
  });

  it('route precedence for stats', async () => {
    const { api } = makeClient();
    expectError(await api.delete('/todos/stats'), 400, 'INVALID_ID');
    expectError(await api.patch('/todos/stats').send({ done: true }), 400, 'INVALID_ID');
    expectError(await api.post('/todos/stats'), 404, 'NOT_FOUND');
  });
});

describe('DELETE /todos/completed', () => {
  async function seed(api) {
    for (const [title, done] of [['a', true], ['b', false], ['c', true], ['d', false]]) {
      await api.post('/todos').send({ title, done });
    }
  }

  it('AC4 / edge 6: removes done todos, second call deletes 0, pending untouched', async () => {
    const { api } = makeClient();
    await seed(api);
    const first = await api.delete('/todos/completed');
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ deleted: 2 });
    const second = await api.delete('/todos/completed');
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ deleted: 0 });
    expect((await api.get('/todos')).body.map((t) => t.id)).toEqual([4, 2]);
  });

  it('edge 7: ids are not reused after clearing', async () => {
    const { api } = makeClient();
    await seed(api);
    await api.delete('/todos/4');
    await api.delete('/todos/completed');
    expect((await api.post('/todos').send({ title: 'e' })).body.id).toBe(5);
  });

  it('ignores the body, even malformed JSON', async () => {
    const { api } = makeClient();
    await seed(api);
    const res = await api.delete('/todos/completed').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 2 });
  });

  it('route precedence for completed', async () => {
    const { api } = makeClient();
    expectError(await api.get('/todos/completed'), 400, 'INVALID_ID');
  });
});

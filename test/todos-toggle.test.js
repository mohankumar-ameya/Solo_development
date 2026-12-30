import { describe, it, expect, beforeEach } from 'vitest';
import { makeClient, expectError } from './helpers.js';

describe('PATCH /todos/:id/toggle', () => {
  let api;
  let created;

  beforeEach(async () => {
    ({ api } = makeClient());
    created = (await api.post('/todos').send({ title: 'T', priority: 'high', dueDate: '2027-01-01' })).body;
  });

  it('AC5: flips done and returns the full todo', async () => {
    const res = await api.patch('/todos/1/toggle');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...created, done: true });
    expect((await api.get('/todos/1')).body.done).toBe(true);
  });

  it('edge 7: toggling twice restores done and changes nothing else', async () => {
    await api.patch('/todos/1/toggle');
    const res = await api.patch('/todos/1/toggle');
    expect(res.body).toEqual(created);
  });

  it('edge 8: body is ignored, even malformed JSON', async () => {
    const junk = await api.patch('/todos/1/toggle').set('Content-Type', 'application/json').send('{bad');
    expect(junk.status).toBe(200);
    const extra = await api.patch('/todos/1/toggle').send({ done: true, title: 'x' });
    expect(extra.body).toEqual(created);
  });

  it('AC5: malformed id is 400 INVALID_ID, unknown id is 404', async () => {
    for (const id of ['abc', '0', '01']) {
      expectError(await api.patch(`/todos/${id}/toggle`), 400, 'INVALID_ID');
    }
    expectError(await api.patch('/todos/999/toggle'), 404, 'NOT_FOUND');
  });

  it('other methods on /toggle are 404', async () => {
    expectError(await api.get('/todos/1/toggle'), 404, 'NOT_FOUND');
    expectError(await api.post('/todos/1/toggle'), 404, 'NOT_FOUND');
    expectError(await api.put('/todos/1/toggle'), 404, 'NOT_FOUND');
    expectError(await api.delete('/todos/1/toggle'), 404, 'NOT_FOUND');
  });
});

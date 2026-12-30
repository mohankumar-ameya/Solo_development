import fs from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { makeClient, makeClientWithData, expectError } from './helpers.js';

describe('priority and dueDate', () => {
  let api;

  beforeEach(() => {
    ({ api } = makeClient());
  });

  const post = (body) => api.post('/todos').send({ title: 'T', ...body });

  it('AC2: defaults priority to medium and dueDate to null, all six keys present', async () => {
    const res = await post({});
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(['createdAt', 'done', 'dueDate', 'id', 'priority', 'title']);
    expect(res.body).toMatchObject({ priority: 'medium', dueDate: null });
  });

  it('AC2: accepts each priority and a dueDate', async () => {
    for (const priority of ['low', 'medium', 'high']) {
      expect((await post({ priority })).body.priority).toBe(priority);
    }
    const res = await post({ priority: 'high', dueDate: '2027-01-01' });
    expect(res.body).toMatchObject({ priority: 'high', dueDate: '2027-01-01' });
    expect((await post({ dueDate: null })).body.dueDate).toBeNull();
  });

  it('edge 6: priority must be exact lowercase, never null', async () => {
    for (const priority of ['High', 'urgent', '', null, 1]) {
      expectError(await post({ priority }), 400, 'VALIDATION_ERROR');
    }
  });

  it('edge 9: dueDate must be a real YYYY-MM-DD date', async () => {
    for (const dueDate of ['2028-02-29', '2026-12-31', '2020-01-01']) {
      expect((await post({ dueDate })).status).toBe(201);
    }
    const bad = ['2026-02-29', '2026-02-30', '2026-04-31', '2026-13-01', '2026-00-10', '2026-1-5',
      '20261231', '31-12-2026', '2026-12-31T10:00:00Z', '', 123, true, {}];
    for (const dueDate of bad) {
      expectError(await post({ dueDate }), 400, 'VALIDATION_ERROR');
    }
  });

  it('AC3: PATCH changes priority and dueDate', async () => {
    await post({});
    const res = await api.patch('/todos/1').send({ priority: 'low', dueDate: '2027-03-03' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ priority: 'low', dueDate: '2027-03-03', title: 'T' });
  });

  it('edge 5: PATCH dueDate null clears it', async () => {
    await post({ dueDate: '2027-01-01' });
    const res = await api.patch('/todos/1').send({ dueDate: null });
    expect(res.status).toBe(200);
    expect(res.body.dueDate).toBeNull();
  });

  it('PATCH rejects bad priority and dueDate and keeps the todo', async () => {
    await post({ priority: 'high', dueDate: '2027-01-01' });
    expectError(await api.patch('/todos/1').send({ priority: null }), 400, 'VALIDATION_ERROR');
    expectError(await api.patch('/todos/1').send({ dueDate: '2026-02-30' }), 400, 'VALIDATION_ERROR');
    expect((await api.get('/todos/1')).body).toMatchObject({ priority: 'high', dueDate: '2027-01-01' });
  });
});

describe('round-1 data file', () => {
  const oldData = {
    nextId: 3,
    todos: [
      { id: 1, title: 'a', done: false, createdAt: '2026-12-30T09:00:00.000Z' },
      { id: 2, title: 'b', done: true, createdAt: '2026-12-30T09:01:00.000Z' },
    ],
  };

  it('AC6 / edge 1: old todos load with defaults and the file is not rewritten on load', async () => {
    const { api, file } = makeClientWithData(oldData);
    const before = fs.readFileSync(file, 'utf8');
    const res = await api.get('/todos/1');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ priority: 'medium', dueDate: null });
    expect((await api.get('/todos')).body.every((t) => t.priority === 'medium' && t.dueDate === null)).toBe(true);
    expect(fs.readFileSync(file, 'utf8')).toBe(before);
  });

  it('edge 1: the next write saves the defaults for old todos', async () => {
    const { api, file } = makeClientWithData(oldData);
    expect((await api.post('/todos').send({ title: 'c' })).body.id).toBe(3);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(saved.todos.find((t) => t.id === 2)).toMatchObject({ priority: 'medium', dueDate: null });
  });
});

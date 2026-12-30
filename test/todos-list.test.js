import { describe, it, expect } from 'vitest';
import { makeClient, makeClientWithData, makeTodo, expectError } from './helpers.js';

const at = (minute) => `2026-12-30T09:${String(minute).padStart(2, '0')}:00.000Z`;

const fixture = {
  nextId: 6,
  todos: [
    makeTodo(1, { dueDate: '2027-02-01', createdAt: at(0) }),
    makeTodo(2, { done: true, createdAt: at(5) }),
    makeTodo(3, { dueDate: '2027-01-01', createdAt: at(5) }),
    makeTodo(4, { done: true, dueDate: '2027-01-01', createdAt: at(10) }),
    makeTodo(5, { createdAt: at(1) }),
  ],
};

const ids = (res) => res.body.map((t) => t.id);

describe('list filter and sort', () => {
  it('AC4 / edge 2: default sort is createdAt desc, ties by id desc', async () => {
    const { api } = makeClientWithData(fixture);
    expect(ids(await api.get('/todos'))).toEqual([4, 3, 2, 5, 1]);
    expect(ids(await api.get('/todos?sort=created'))).toEqual([4, 3, 2, 5, 1]);
  });

  it('AC4: sort=due is dueDate asc, nulls last, ties by createdAt desc then id desc', async () => {
    const { api } = makeClientWithData(fixture);
    expect(ids(await api.get('/todos?sort=due'))).toEqual([4, 3, 1, 2, 5]);
  });

  it('AC1: done filter returns only matching todos', async () => {
    const { api } = makeClientWithData(fixture);
    expect(ids(await api.get('/todos?done=true'))).toEqual([4, 2]);
    expect(ids(await api.get('/todos?done=false'))).toEqual([3, 5, 1]);
  });

  it('AC4: done and sort combine', async () => {
    const { api } = makeClientWithData(fixture);
    expect(ids(await api.get('/todos?done=false&sort=due'))).toEqual([3, 1, 5]);
  });

  it('edge 3: sort=due with all null dueDates equals the default order', async () => {
    const data = { nextId: 4, todos: [makeTodo(1, { createdAt: at(2) }), makeTodo(2, { createdAt: at(2) }), makeTodo(3, { createdAt: at(1) })] };
    const { api } = makeClientWithData(data);
    expect(ids(await api.get('/todos?sort=due'))).toEqual(ids(await api.get('/todos')));
    expect(ids(await api.get('/todos?sort=due'))).toEqual([2, 1, 3]);
  });

  it('edge 4: filter with no matches returns 200 []', async () => {
    const { api } = makeClient();
    await api.post('/todos').send({ title: 'open' });
    const res = await api.get('/todos?done=true');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('edge 5: clearing a due date moves the todo to the end of sort=due', async () => {
    const { api } = makeClientWithData(fixture);
    await api.patch('/todos/4').send({ dueDate: null });
    expect(ids(await api.get('/todos?sort=due'))).toEqual([3, 1, 4, 2, 5]);
  });

  it('AC7 / edge 6: bad or repeated query values are 400, unknown params ignored', async () => {
    const { api } = makeClientWithData(fixture);
    const bad = ['done=yes', 'done=', 'done=True', 'done=1', 'sort=foo', 'sort=', 'sort=DUE',
      'done=true&done=false', 'sort=due&sort=due', 'done[x]=1'];
    for (const q of bad) {
      expectError(await api.get(`/todos?${q}`), 400, 'VALIDATION_ERROR');
    }
    expect(ids(await api.get('/todos?page=2'))).toEqual([4, 3, 2, 5, 1]);
  });
});

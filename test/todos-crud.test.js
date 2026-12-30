import fs from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { makeClient, makeTempFile, expectError } from './helpers.js';
import { createApp } from '../src/app.js';

describe('CRUD', () => {
  let api;
  let file;

  beforeEach(() => {
    ({ api, file } = makeClient());
  });

  it('AC1: lists [] on a fresh store and creates the data file', async () => {
    const res = await api.get('/todos');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ nextId: 1, todos: [] });
  });

  it('AC2: creates a todo with defaults', async () => {
    const res = await api.post('/todos').send({ title: 'Buy milk' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, title: 'Buy milk', done: false });
    expect(new Date(res.body.createdAt).toISOString()).toBe(res.body.createdAt);
  });

  it('AC3: lists todos by id ascending and gets one by id', async () => {
    await api.post('/todos').send({ title: 'A' });
    await api.post('/todos').send({ title: 'B' });
    const list = await api.get('/todos');
    expect(list.body.map((t) => t.id)).toEqual([1, 2]);
    const one = await api.get('/todos/2');
    expect(one.status).toBe(200);
    expect(one.body.title).toBe('B');
  });

  it('AC4: PATCH changes only sent fields', async () => {
    const created = (await api.post('/todos').send({ title: 'Buy milk' })).body;
    const res = await api.patch('/todos/1').send({ done: true });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...created, done: true });
  });

  it('AC4: DELETE returns 204 with no body, then 404', async () => {
    await api.post('/todos').send({ title: 'A' });
    const res = await api.delete('/todos/1');
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expectError(await api.delete('/todos/1'), 404, 'NOT_FOUND');
    expectError(await api.get('/todos/1'), 404, 'NOT_FOUND');
  });

  it('AC6: well-formed missing id returns 404 on get, patch, delete', async () => {
    expectError(await api.get('/todos/999'), 404, 'NOT_FOUND');
    expectError(await api.patch('/todos/999').send({ done: true }), 404, 'NOT_FOUND');
    expectError(await api.delete('/todos/999'), 404, 'NOT_FOUND');
  });

  it('AC7: data survives a restart', async () => {
    await api.post('/todos').send({ title: 'Persist me' });
    const restarted = makeClient(file).api;
    const res = await restarted.get('/todos');
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Persist me');
  });

  it('edge 4: ids are never reused, also after restart', async () => {
    await api.post('/todos').send({ title: 'A' });
    await api.post('/todos').send({ title: 'B' });
    await api.delete('/todos/2');
    expect((await api.post('/todos').send({ title: 'C' })).body.id).toBe(3);
    await api.delete('/todos/3');
    const restarted = makeClient(file).api;
    expect((await restarted.post('/todos').send({ title: 'D' })).body.id).toBe(4);
  });

  it('edge 9: client id and createdAt are ignored on POST and PATCH', async () => {
    const created = await api.post('/todos').send({ title: 'A', id: 50, createdAt: 'x', priority: 1 });
    expect(created.body.id).toBe(1);
    expect(created.body).not.toHaveProperty('priority');
    expect(created.body.createdAt).not.toBe('x');
    const patched = await api.patch('/todos/1').send({ title: 'B', id: 7, createdAt: 'y' });
    expect(patched.body).toEqual({ ...created.body, title: 'B' });
  });

  it('PATCH with the same values returns 200', async () => {
    await api.post('/todos').send({ title: 'A' });
    const res = await api.patch('/todos/1').send({ title: 'A', done: false });
    expect(res.status).toBe(200);
  });

  it('unknown routes and methods return 404 in the error shape', async () => {
    expectError(await api.get('/foo'), 404, 'NOT_FOUND');
    expectError(await api.put('/todos/1').send({ title: 'x' }), 404, 'NOT_FOUND');
  });

  it('refuses to start on a corrupt data file and leaves it untouched', () => {
    const bad = makeTempFile();
    fs.writeFileSync(bad, '{bad');
    expect(() => createApp({ file: bad })).toThrow(/not valid JSON/);
    expect(fs.readFileSync(bad, 'utf8')).toBe('{bad');
  });
});

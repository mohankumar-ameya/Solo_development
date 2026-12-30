import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

export function makeTempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-api-'));
  return path.join(dir, 'todos.json');
}

export const TEST_API_KEY = 'test-key-123';

export function makeApp(file = makeTempFile()) {
  return createApp({ file, apiKey: TEST_API_KEY });
}

export function makeClient(file = makeTempFile()) {
  const app = makeApp(file);
  return { api: request.agent(app).set('X-API-Key', TEST_API_KEY), anon: request(app), file };
}

export function makeClientWithData(data) {
  const file = makeTempFile();
  fs.writeFileSync(file, JSON.stringify(data));
  return makeClient(file);
}

export function makeTodo(id, fields = {}) {
  return {
    id,
    title: `t${id}`,
    done: false,
    priority: 'medium',
    dueDate: null,
    createdAt: '2026-12-30T09:00:00.000Z',
    ...fields,
  };
}

export function expectError(res, status, code) {
  if (res.status !== status || res.body?.error?.code !== code) {
    throw new Error(`expected ${status} ${code}, got ${res.status} ${JSON.stringify(res.body)}`);
  }
}

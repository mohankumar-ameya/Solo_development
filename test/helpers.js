import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

export function makeTempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-api-'));
  return path.join(dir, 'todos.json');
}

export function makeClient(file = makeTempFile()) {
  return { api: request(createApp({ file })), file };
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

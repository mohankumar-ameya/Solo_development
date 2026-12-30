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

export function expectError(res, status, code) {
  if (res.status !== status || res.body?.error?.code !== code) {
    throw new Error(`expected ${status} ${code}, got ${res.status} ${JSON.stringify(res.body)}`);
  }
}

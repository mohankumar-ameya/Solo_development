'use strict';

const fs = require('fs/promises');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'todos.json');

class StoreCorruptError extends Error {}

function dataFile() {
  return path.resolve(process.env.DATA_FILE || DEFAULT_FILE);
}

// Every read and write runs through this chain, one at a time, so two
// requests can never interleave a read-modify-write on the file.
let queue = Promise.resolve();

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

async function load() {
  const file = dataFile();
  let raw;
  try {
    raw = await fs.readFile(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }

  let todos;
  try {
    todos = JSON.parse(raw);
  } catch (err) {
    throw new StoreCorruptError(`data file ${file} is not valid JSON: ${err.message}`);
  }
  if (!Array.isArray(todos)) {
    throw new StoreCorruptError(`data file ${file} must contain a JSON array`);
  }
  return todos.map(withDefaults);
}

// Todos saved before priority and dueDate existed get their defaults here,
// so every response has both keys and the next save writes them back.
function withDefaults(todo) {
  return {
    id: todo.id,
    title: todo.title,
    done: todo.done,
    priority: todo.priority ?? 'medium',
    dueDate: todo.dueDate ?? null,
    createdAt: todo.createdAt,
  };
}

async function save(todos) {
  const file = dataFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Write a temp file, then rename over the real one (atomic replace).
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(todos, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, file);
}

function read() {
  return enqueue(load);
}

// Loads the list, passes it to `change` (which may modify it in place and
// returns the result), then saves. If `change` throws, nothing is saved.
function update(change) {
  return enqueue(async () => {
    const todos = await load();
    const result = change(todos);
    await save(todos);
    return result;
  });
}

module.exports = { read, update, StoreCorruptError };

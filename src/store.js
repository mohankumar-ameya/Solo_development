'use strict';

const fs = require('fs');
const path = require('path');

const EMPTY_DATA = { nextId: 1, todos: [] };

function readDataFile(file) {
  const raw = fs.readFileSync(file, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Data file ${file} is not valid JSON: ${err.message}`);
  }
}

function writeDataFile(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function ensureDataFile(file) {
  if (fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeDataFile(file, EMPTY_DATA);
}

function createStore(file) {
  ensureDataFile(file);
  let data = readDataFile(file);

  function save(nextData) {
    writeDataFile(file, nextData);
    data = nextData;
  }

  return {
    listTodos() {
      return [...data.todos].sort((a, b) => a.id - b.id);
    },
    findTodo(id) {
      return data.todos.find((todo) => todo.id === id);
    },
    createTodo({ title, done }) {
      const todo = { id: data.nextId, title, done, createdAt: new Date().toISOString() };
      save({ nextId: data.nextId + 1, todos: [...data.todos, todo] });
      return todo;
    },
  };
}

module.exports = { createStore };

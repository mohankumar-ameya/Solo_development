'use strict';

const fs = require('fs');
const path = require('path');
const { DEFAULT_PRIORITY } = require('./validate');
const { sortTodos } = require('./sort');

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

function normalizeTodo(todo) {
  return {
    id: todo.id,
    title: todo.title,
    done: todo.done,
    priority: todo.priority ?? DEFAULT_PRIORITY,
    dueDate: todo.dueDate ?? null,
    createdAt: todo.createdAt,
  };
}

function loadData(file) {
  const raw = readDataFile(file);
  return { ...raw, todos: raw.todos.map(normalizeTodo) };
}

function createStore(file) {
  ensureDataFile(file);
  let data = loadData(file);

  function save(nextData) {
    writeDataFile(file, nextData);
    data = nextData;
  }

  return {
    listTodos({ done, sort }) {
      const matching = done === undefined ? data.todos : data.todos.filter((todo) => todo.done === done);
      return sortTodos(matching, sort);
    },
    allTodos() {
      return [...data.todos];
    },
    findTodo(id) {
      return data.todos.find((todo) => todo.id === id);
    },
    createTodo({ title, done, priority, dueDate }) {
      const todo = normalizeTodo({
        id: data.nextId, title, done, priority, dueDate, createdAt: new Date().toISOString(),
      });
      save({ nextId: data.nextId + 1, todos: [...data.todos, todo] });
      return todo;
    },
    updateTodo(id, changes) {
      let updated;
      const todos = data.todos.map((todo) => {
        if (todo.id !== id) return todo;
        updated = { ...todo, ...changes };
        return updated;
      });
      if (updated) save({ ...data, todos });
      return updated;
    },
    deleteCompleted() {
      const todos = data.todos.filter((todo) => !todo.done);
      const deleted = data.todos.length - todos.length;
      if (deleted > 0) save({ ...data, todos });
      return deleted;
    },
    deleteTodo(id) {
      const todos = data.todos.filter((todo) => todo.id !== id);
      if (todos.length === data.todos.length) return false;
      save({ ...data, todos });
      return true;
    },
  };
}

module.exports = { createStore };

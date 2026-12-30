'use strict';

function countTodos(todos) {
  const byPriority = { low: 0, medium: 0, high: 0 };
  let done = 0;
  for (const todo of todos) {
    if (todo.done) done += 1;
    byPriority[todo.priority] += 1;
  }
  return { total: todos.length, done, pending: todos.length - done, byPriority };
}

module.exports = { countTodos };

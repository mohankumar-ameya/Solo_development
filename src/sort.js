'use strict';

function compareDesc(a, b) {
  if (a === b) return 0;
  return a < b ? 1 : -1;
}

function compareNewestFirst(a, b) {
  return compareDesc(a.createdAt, b.createdAt) || b.id - a.id;
}

function compareByDueDate(a, b) {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return compareNewestFirst(a, b);
}

const COMPARATORS = { created: compareNewestFirst, due: compareByDueDate };

function sortTodos(todos, sort) {
  return [...todos].sort(COMPARATORS[sort]);
}

module.exports = { sortTodos };

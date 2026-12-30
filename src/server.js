'use strict';

const path = require('path');
const { createApp } = require('./app');

const PORT = 3000;
const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'todos.json');

function startServer() {
  const file = process.env.TODOS_FILE ? path.resolve(process.env.TODOS_FILE) : DEFAULT_FILE;
  let app;
  try {
    app = createApp({ file });
  } catch (err) {
    console.error(`Failed to start: ${err.message}`);
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`Todo API listening on http://localhost:${PORT} (data: ${file})`);
  });
}

startServer();

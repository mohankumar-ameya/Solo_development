'use strict';

const path = require('path');
const { createApp } = require('./app');

const PORT = 3000;
const DEFAULT_FILE = path.join(__dirname, '..', 'data', 'todos.json');

function readApiKey() {
  const apiKey = (process.env.API_KEY ?? '').trim();
  if (apiKey === '') {
    console.error('Failed to start: API_KEY environment variable is not set. Example: API_KEY=your-key npm start');
    process.exit(1);
  }
  return apiKey;
}

function startServer() {
  const apiKey = readApiKey();
  const file = process.env.TODOS_FILE ? path.resolve(process.env.TODOS_FILE) : DEFAULT_FILE;
  let app;
  try {
    app = createApp({ file, apiKey });
  } catch (err) {
    console.error(`Failed to start: ${err.message}`);
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`Todo API listening on http://localhost:${PORT} (data: ${file})`);
  });
}

startServer();

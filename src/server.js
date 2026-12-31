'use strict';

const app = require('./app');
const store = require('./store');

const port = Number(process.env.PORT) || 3000;

async function start() {
  // Fail fast on a corrupt data file instead of overwriting user data later.
  await store.read();
  app.listen(port, () => {
    console.log(`Todo API listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error(`Failed to start: ${err.message}`);
  process.exit(1);
});

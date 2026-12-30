'use strict';

const { version } = require('../package.json');

function handleHealth(req, res) {
  res.json({ status: 'ok', version });
}

module.exports = { handleHealth };

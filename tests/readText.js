// Reads a repo file as text (UTF-8, LF). Plain JS so the TS project needs no @types/node.
const fs = require('node:fs');
const path = require('node:path');

function readText(rel) {
  return fs.readFileSync(path.join(__dirname, '..', rel), 'utf8').replace(/\r\n/g, '\n');
}

module.exports = { readText };

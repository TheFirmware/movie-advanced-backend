const fs = require('fs');
const path = require('path');

let _dataFilePath = null;

function resolvePath() {
  if (_dataFilePath) return _dataFilePath;
  return process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'data.txt');
}

function setDataFile(p) {
  _dataFilePath = p;
}

function readData() {
  const raw = fs.readFileSync(resolvePath(), 'utf-8');
  return JSON.parse(raw);
}

function writeData(data) {
  fs.writeFileSync(resolvePath(), JSON.stringify(data, null, 2), 'utf-8');
}

module.exports = { readData, writeData, setDataFile };

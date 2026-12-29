const assert = require('node:assert/strict');
const { run, sample } = require('./sample.cjs');

// Independent acceptance criteria. The runtime never reads these to produce its answer.
const expected = {
  "stories": 1,
  "firstSeen": "2026-12-14T12:00:00.000Z"
};

if (require.main === module) {
  run(sample).then(actual => {
    assert.deepEqual(actual, expected);
    console.log('radar.rank business checks passed');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { expected };

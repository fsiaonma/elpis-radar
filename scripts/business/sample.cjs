const assert = require('node:assert/strict');
const sample = 'feed-01';

async function run(target) {
  assert.equal(target, sample);
  const { rank } = await import('../../lib/rank.mjs');
  const item = { sourceId: 'sample', sourceName: 'Sample', title: 'Developer tools', summary: 'Notes',
    publishedAt: '2026-12-15', category: '编程工具', kind: '官方', url: 'https://example.org/posts/new?a=1',
    firstSeenAt: '2026-12-14T12:00:00Z' };
  const feed = suffix => rank([item, { ...item, url: item.url + suffix, firstSeenAt: '2026-12-15T13:00:00Z' }],
    { now: Date.parse('2026-12-16T00:45:00+08:00') });
  assert.equal(feed('&edition=2').length, 2);
  const rows = feed('&utm_source=test#read');
  return { stories: rows.length, firstSeen: rows[0].firstSeenAt };
}

module.exports = { run, sample };

import test from 'node:test';
import assert from 'node:assert/strict';
import { replaceStories, updateDaily, boardsOf } from '../lib/daily.mjs';
import { rank } from '../lib/rank.mjs';
import { editorial } from '../lib/editor.mjs';

const now = Date.parse('2026-12-16T08:00:00+08:00');
const day = 86_400_000;
const row = (n, extra = {}) => ({
  title: '项目 ' + n + ' 的技术进展',
  url: 'https://example.org/news/' + n,
  publishedAt: '2026-12-15',
  summary: '项目进展与后续安排。',
  sourceId: 'source-' + n,
  sourceName: 'Source ' + n,
  category: '行业动态',
  kind: '官方',
  ...extra,
});

test('08:00 Beijing publishes the preceding 24 hours using publication time, including date-only news', () => {
  const items = rank(
    [
      row(0, { publishedAt: '2026-12-14T23:59:59Z' }),
      row(1, { publishedAt: '2026-12-15T00:00:00Z' }),
      row(2),
      row(3, { publishedAt: '2026-12-15T23:59:59.999Z' }),
      row(4, { publishedAt: '2026-12-16T00:00:00Z' }),
    ],
    { now },
  );
  const previous = updateDaily({ items, now: now - 1 });
  assert.deepEqual(
    previous.map((issue) => issue.date),
    ['2026-12-15'],
  );
  const [issue, earlier] = updateDaily({ items, now, previous });
  assert.equal(issue.date, '2026-12-16');
  assert.equal(issue.generatedAt, '2026-12-16T00:00:00.000Z');
  assert.deepEqual(issue.stories.map((s) => s.sourceId).sort(), ['source-1', 'source-2', 'source-3']);
  assert.deepEqual(earlier, previous[0]);
});

test('issues are immutable, missed days are caught up and no empty issues are fabricated', () => {
  const items = rank([row(0)], { now });
  const previous = updateDaily({ items, now });
  const later = rank(
    [
      row(0, { title: '补充修订' }),
      row(1, { publishedAt: '2026-12-16' }),
      row(2, { publishedAt: '2026-12-18' }),
    ],
    { now: now + 3 * day },
  );
  assert.deepEqual(updateDaily({ items: later, now: now + 3600000, previous }), previous);
  const issues = updateDaily({ items: later, now: now + 3 * day, previous });
  assert.deepEqual(
    issues.map((x) => x.date),
    ['2026-12-19', '2026-12-17', '2026-12-16'],
  );
  assert.equal(issues[2].headline, row(0).title);
  assert.deepEqual(updateDaily({ items: [], now: now + 4 * day, previous: issues }), issues);
  assert.deepEqual(updateDaily({ items: [], now }), []);
});

test('first run bootstraps the two days the editor has read, archive retains at most 30 editions', () => {
  const items = rank(
    Array.from({ length: 38 }, (_, i) =>
      row(i, { publishedAt: new Date(now - (i + 1) * day).toISOString() }),
    ),
    { now },
  );
  const first = updateDaily({ items, now: now - 31 * day });
  assert.equal(first.length, 2);
  assert.equal(first[0].date, '2026-11-15');
  const archive = updateDaily({ items, now, previous: first });
  assert.equal(archive.length, 30);
  assert.equal(archive[0].date, '2026-12-16');
  assert.equal(archive.at(-1).date, '2026-11-17');
});

test('an edited issue is the top five of the industry, GitHub and engineering rankings', () => {
  const judged = (n, type, extra = {}) =>
    row(n, { title: '第 ' + n + ' 条', worth: 2, type, why: '可以据此调整选型。', ...extra });
  const items = [
    ...Array.from({ length: 7 }, (_, i) => judged(i, '行业', { hot: 0.9 - i / 10, publishedAt: '2026-12-15T12:00:00Z' })),
    ...Array.from({ length: 7 }, (_, i) => judged(i + 10, '实践')),
  ].map((item, i) => ({ id: String(i).padStart(18, '0'), score: 50, ...item }));
  const chart = {
    lastSuccess: new Date(now).toISOString(),
    items: Array.from({ length: 8 }, (_, i) => ({
      name: 'team/repo' + i,
      url: 'https://github.com/team/repo' + i,
      description: 'A tool.',
      todayStars: 1000 - i,
      ai: i !== 0,
    })),
  };
  const [issue] = updateDaily({ items, now, chart });
  assert.deepEqual(
    issue.stories.map((s) => s.section),
    ['行业热榜', 'GitHub 热榜', '模型与工程实践'].flatMap((name) => Array(5).fill(name)),
  );
  assert.equal(issue.headline, '第 0 条');
  // AI projects come first, in chart order.
  assert.deepEqual(
    issue.stories.slice(5, 10).map((s) => s.title),
    [1, 2, 3, 4, 5].map((n) => 'team/repo' + n),
  );
  assert.equal(issue.stories[5].heatLabel, '今日 +999 星');
  assert.match(issue.stories[5].id, /^[0-9a-f]{18}$/);
  assert.equal(issue.overview, '行业热榜：第 0 条；第 1 条；第 2 条。另有 5 条GitHub 热榜、5 条模型与工程实践。');
  assert.equal(issue.releases, undefined);
  // The hot part follows the next hours. The other parts stay, and what left is remembered.
  const later = now + 3 * 3_600_000;
  const news = { ...items[0], id: 'f'.repeat(18), url: 'https://example.org/late', sourceId: 'late', title: '刚刚爆发的事件', publishedAt: new Date(later - 1000).toISOString(), hot: 3 };
  const [moved] = updateDaily({ items: [news, ...items], now: later, previous: [issue], chart });
  assert.equal(moved.headline, '刚刚爆发的事件');
  assert.deepEqual(moved.stories.slice(5), issue.stories.slice(5));
  assert.deepEqual(moved.earlier.map((s) => s.id), [issue.stories[4].id]);
  assert.equal(moved.hotAt, new Date(later).toISOString());
  assert.equal(moved.generatedAt, issue.generatedAt);
  // A pick that cannot be written up gives its place to the next of its ranking.
  const lost = issue.stories[6];
  const swapped = replaceStories(issue, (id) => id === lost.id);
  assert.equal(swapped.stories[6].title, 'team/repo6');
  assert.equal(swapped.stories[6].section, 'GitHub 热榜');
  assert.deepEqual(swapped.replaced, [lost.id]);
  assert.equal(replaceStories(swapped, () => false), null);
  // Today's edition laid out the old way is picked again and keeps what was gathered for it.
  const old = { ...issue, stories: [{ ...issue.stories[0], section: '头条' }], market: { kept: true }, replaced: [lost.id] };
  const [again] = updateDaily({ items, now, chart, previous: [old] });
  assert.equal(again.stories.length, 15);
  assert.ok(!again.stories.some((s) => s.id === lost.id));
  assert.deepEqual(again.market, { kept: true });
  // A day with nothing to rank is left as it was.
  assert.deepEqual(updateDaily({ items: [], now, previous: [old] }), [old]);
});

test('without an editor the relevance score orders the day and sources stay varied', () => {
  const items = rank(
    [
      row(1, { title: '示例工具发布智能体开发套件', category: '编程工具', curated: true }),
      row(2, { title: '智能体如何帮助开发者', category: '研究' }),
      row(3, { category: '模型与 API' }),
      row(4, { category: '开源项目' }),
      ...Array.from({ length: 12 }, (_, i) => row(i + 5, { sourceId: 'media', sourceName: '媒体' })),
      ...Array.from({ length: 5 }, (_, i) => row(i + 20)),
      row(30, { sourceId: 'llamacpp', title: 'llama.cpp b9000', version: 'b9000' }),
    ],
    { now },
  );
  const [issue] = updateDaily({ items, now });
  assert.equal(issue.total, 22);
  assert.equal(issue.sourceCount, 11);
  assert.match(issue.overview, /2 条.*智能体.*2 个来源/);
  assert.equal(issue.headline, '示例工具发布智能体开发套件');
  assert.equal(issue.stories.length, 8);
  assert.ok(new Set(issue.stories.map((s) => s.sourceId)).size >= 7);
  assert.ok(issue.stories.every((s) => !s.section && s.sourceId !== 'llamacpp'));
  assert.equal(issue.releases, undefined);
  for (const story of issue.stories) {
    const item = items.find((item) => item.id === story.id);
    assert.equal(story.url, item.url);
    assert.equal(story.sourceName, item.sourceName);
    assert.ok(!('sources' in story));
  }
});

test('no duplicate version trains, changelog scaffolding, private signatures or unbounded descriptions', () => {
  const items = rank(
    [
      row(1, {
        title: 'Sample CLI Release v1.2.0',
        version: 'v1.2.0',
        summary: 'Highlights Streamed output. Signed-off-by: Person',
      }),
      row(2, { title: 'Sample CLI v1.1.1', version: 'v1.1.1', sourceId: 'source-1' }),
      row(3, { title: 'chore(deps): bump dependency' }),
      row(4, { summary: '新的模型已上线。'.repeat(60) }),
      row(5, { summary: '点击查看原文>>' }),
    ],
    { now },
  );
  const [issue] = updateDaily({ items, now });
  assert.equal(issue.stories.length, 3);
  const release = issue.stories.find((s) => s.sourceId === 'source-1');
  assert.equal(release.title, 'Sample CLI 发布 v1.2.0');
  assert.equal(release.summary, 'Streamed output.');
  assert.ok(issue.stories.find((s) => s.sourceId === 'source-4').summary.length <= 120);
  assert.equal(issue.stories.find((s) => s.sourceId === 'source-5').summary, '');
});

test('a quiet day never gives one outlet a third story', () => {
  const items = rank(
    [
      ...Array.from({ length: 5 }, (_, i) => row(i, { sourceId: 'media', sourceName: '媒体' })),
      row(5, { sourceId: 'wire', sourceName: '通讯社' }),
      row(6, { sourceId: 'wire', sourceName: '通讯社' }),
      row(7),
    ],
    { now },
  );
  const [issue] = updateDaily({ items, now });
  assert.deepEqual(
    issue.stories.map((s) => s.sourceId).sort(),
    ['media', 'media', 'source-7', 'wire', 'wire'],
  );
});

test('boards rank by heat apart from the edition and keep off what is unrelated or already told', () => {
  const cutoff = Date.parse('2026-12-28T00:00:00Z');
  const row = (id, extra) => ({
    id, sourceId: id, sourceName: id, title: id, url: 'https://example.org/' + id,
    publishedAt: '2026-12-27T01:00:00Z', worth: 2, type: '行业', ...extra,
  });
  const boards = boardsOf(
    [
      row('quiet', { worth: 3, type: '模型' }),
      row('loud', { worth: 1, hot: 0.9, heatLabel: '知乎热榜 270万热度' }),
      row('wide', { outlets: 3 }),
      row('unjudged', { worth: undefined, hot: 1 }),
      row('slight', { worth: 0, hot: 0.5 }),
      row('told', { hot: 1 }),
      row('stale', { hot: 1, publishedAt: '2026-12-25T01:00:00Z' }),
    ],
    cutoff,
    [{ stories: [{ id: 'told' }] }],
  );
  // Nothing quiet fills the ranking up, and what the editor found useless stays off however loud.
  assert.deepEqual(boards.hot.map((s) => s.id), ['loud', 'wide']);
  assert.equal(boards.hot[0].heatLabel, '知乎热榜 270万热度');
  assert.deepEqual(boards.craft.map((s) => s.id), ['quiet']);
});

test('heat from several lists adds up and keeps an older story current', () => {
  const entry = (id, sourceId, extra) => ({ id, sourceId, sourceName: sourceId, title: id, url: 'https://example.org/' + id, summary: '', publishedAt: '2026-12-26T01:00:00Z', sources: [{ sourceId, url: 'https://example.org/' + id }], ...extra });
  const judged = (same) => ({ s: 2, t: '行业', title: '同一件事', summary: '事实。', ...(same ? { same } : {}) });
  const [row] = editorial(
    [entry('a', 'media'), entry('b', 'zhihu', { heat: 600, publishedAt: '2026-12-27T10:00:00Z' }), entry('c', 'hackernews', { heat: 500 })],
    { a: judged(), b: judged('a'), c: judged('a') },
  );
  assert.equal(row.hot, 3);
  assert.equal(row.heatLabel, 'zhihu 600万热度');
  assert.equal(row.hotAt, '2026-12-27T10:00:00Z');
  assert.ok(!('hotBy' in row));
  assert.deepEqual(boardsOf([row], Date.parse('2026-12-27T12:00:00Z')).hot.map((s) => s.id), ['a']);
});

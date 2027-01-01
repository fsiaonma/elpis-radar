import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const scripts = await Promise.all(['reports', 'freshness', 'flash', 'app'].map(name =>
  readFile(new URL('../public/' + name + '.js', import.meta.url), 'utf8')));
const at = minute => new Date(Date.UTC(2026, 11, 16, 0, minute)).toISOString();
const story = (id, minute, props = {}) => {
  const url = 'https://example.org/news/' + id;
  return { id, title: '资讯 ' + id, url, sourceId: 'example', sourceName: '示例', sources: [{ sourceName: '示例', url }],
    publishedAt: at(minute), firstSeenAt: at(minute), tags: [], score: 10, ...props };
};
const post = (id, minute, props = {}) => ({
  id, title: '快讯 ' + id, url: 'https://example.org/post/' + id, type: '服务故障', status: '已恢复',
  text: '服务恢复', source: '示例', publishedAt: at(minute), firstSeenAt: at(minute), ...props,
});
const news = (items, minute = 10) => ({
  items, lastAttempt: at(minute), lastSuccess: at(minute), received: items.length,
  sources: [{ id: 'example', name: '示例', url: 'https://example.org', ok: true, count: items.length }],
  daily: [], trending: null, trendHistory: [],
});
const alerts = (items, minute = 10) => ({
  items, version: 1, checkedAt: at(minute), sources: [{ url: 'https://example.org', ok: true }], people: {},
});

function reader(initial, local = false) {
  // Run the shipped scripts with a small DOM surface and explicitly controlled responses.
  const noop = () => {};
  const element = () => ({
    value: '', classList: { toggle: noop, add: noop, remove: noop }, parentElement: {},
    setAttribute: noop, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [],
    contains: () => false, append: noop,
  });
  const elements = new Map();
  const get = id => {
    if (id === 'filter') return null;
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const document = { hidden: true, documentElement: element(), body: element(), getElementById: get,
    addEventListener: noop, querySelectorAll: () => [] };
  const window = { RADAR: initial, addEventListener: noop, scrollTo: (_, y) => { window.scrollY = y; } };
  const replies = { 'latest.json': initial };
  const api = runInNewContext(scripts.join('\n') + `
    ({ timeline, additions, showLatest, displayed: () => displayed, async refresh(manual) {
      lastFlash = lastCheck = 1;
      await checkUpdates(manual);
    } })`, {
    window, document, URL, AbortSignal, setInterval: noop, setTimeout: noop, clearTimeout: noop,
    location: { protocol: local ? 'http:' : 'https:', hostname: local ? 'localhost' : 'example.org', pathname: '/', hash: '' },
    Date: class extends Date { static now() { return Date.parse(at(20)); } },
    radar: { paint: noop },
    fetch: async (url, options) => {
      if (url === 'api/refresh') {
        assert.equal(options.method, 'POST');
        assert.equal(options.headers['X-Radar'], '1');
        return { ok: false, status: 429, json: async () => ({ error: '稍后重试' }) };
      }
      return { ok: true, json: async () => replies[url.split('?')[0]] };
    },
  });
  document.hidden = false;
  return { ...api, window, get, replies };
}

test('home interleaves publication times and incident updates, independent of type and verdict', async () => {
  const r = reader(news([
    story('a', 2, { worth: 3, type: '发布' }), story('b', 8, { worth: 0, type: '实践' }),
    story('c', 9, { background: true }),
  ]));
  r.replies['flash.json'] = alerts([post('older', 1, { updatedAt: at(5) })]);
  await r.refresh(true);
  assert.equal(r.displayed().map(row => row.item.id).join(','), 'b,older,a');
  const html = r.get('root').innerHTML;
  assert.match(html, /资讯 b.*快讯 older.*资讯 a/s);
  assert.doesNotMatch(html, /资讯 c|kindhead|rd-edition/);
  assert.match(html, /href="#daily"/);
  assert.match(html, /data-update/);
});

test('an announcement and a ranked story share the earliest observation and do not trigger a second alert', () => {
  const { timeline, additions } = reader(news([]));
  const announcement = url => post(url, 1, { url, type: '模型发布' });
  const quick = [
    announcement('https://example.org/news/a?utm_source=mail#part'),
    announcement('https://example.org/news/a?fbclid=x'),
    announcement('https://example.org/news/a?edition=2'),
    post('price-change', 3, { url: 'https://example.org/news/a', observed: true, type: '降价' }),
  ];
  const before = timeline([], quick);
  const after = timeline([story('a', 5)], quick);
  assert.equal(before.length, 3);
  assert.equal(after.length, 3);
  assert.equal(after[0].firstSeenAt, at(1));
  assert.equal(additions(before, after).length, 0);
  assert.equal(after[1].item.id, 'price-change');
  assert.match(after[2].item.url, /edition=2/);
});

test('polls stage unseen rows without moving the reader, including an updated incident but not a translation', async () => {
  const r = reader(news([story('a', 3)]));
  const item = post('status', 6);
  r.replies['flash.json'] = alerts([item]);
  await r.refresh(true);
  const html = r.get('root').innerHTML;
  r.window.scrollY = 600;
  r.replies['flash.json'] = { ...alerts([{ ...item, zh: { title: '补译' } }]), translatedAt: at(11) };
  await r.refresh(false);
  assert.ok(r.get('incoming').hidden);
  r.replies['flash.json'] = alerts([{ ...item, updatedAt: at(12) }], 13);
  r.replies['latest.json'] = news([story('a', 3), story('b', 10)], 12);
  await r.refresh(false);
  assert.equal(r.get('root').innerHTML, html);
  assert.equal(r.window.scrollY, 600);
  assert.match(r.get('incoming').textContent, /2 条更新/);
  r.showLatest();
  assert.equal(r.window.scrollY, 0);
  assert.ok(r.get('incoming').hidden);
  assert.match(r.get('root').innerHTML, /资讯 b/);
  await r.refresh(true);
  assert.equal(r.get('toast').textContent, '暂无新资讯');
});

test('an invalid or older snapshot cannot roll back either channel and one channel can still advance', async () => {
  const r = reader(news([story('a', 4)]));
  r.replies['flash.json'] = alerts([post('first', 6)]);
  await r.refresh(true);
  r.replies['latest.json'] = news([story('old', 1)], 5);
  r.replies['flash.json'] = alerts([post('bad', 11, { url: 'javascript:bad' })], 12);
  await r.refresh(true);
  assert.match(r.get('toast').textContent, /读取失败/);
  assert.equal(r.displayed().map(row => row.item.id).join(','), 'first,a');
  r.replies['latest.json'] = news([story('a', 4), story('b', 12)], 13);
  r.replies['flash.json'] = alerts([post('old', 1)], 5);
  await r.refresh(true);
  assert.equal(r.displayed().map(row => row.item.id).join(','), 'b,first,a');
  assert.match(r.get('toast').textContent, /1 条更新.*快讯读取失败/);
});

test('a local collection cooldown still lets the reader pick up both available snapshots', async () => {
  const r = reader(news([story('a', 4)]), true);
  r.replies['api/status'] = { busy: false, lastAttempt: at(13) };
  r.replies['api/news'] = news([story('a', 4), story('b', 12)], 13);
  r.replies['flash.json'] = alerts([post('status', 6)]);
  await r.refresh(true);
  assert.equal(r.displayed().map(row => row.item.id).join(','), 'b,status,a');
  assert.equal(r.get('toast').textContent, '有 2 条更新');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const scripts = await Promise.all(['reports', 'freshness', 'flash', 'cognition-view', 'tracking', 'app'].map(name =>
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

function reader(initial, local = false, storage = new Map(), hash = '') {
  // Run the shipped scripts with a small DOM surface and explicitly controlled responses.
  const noop = () => {};
  const element = () => ({
    value: '', classList: { toggle: noop, add: noop, remove: noop }, parentElement: {},
    setAttribute: noop, addEventListener(name, listener) { this['on' + name] = listener; },
    querySelector: () => null, querySelectorAll: () => [],
    contains: () => false, append: noop, focus: noop, scrollIntoView: noop,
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
  let now = Date.parse(at(20));
  const api = runInNewContext(scripts.join('\n') + `
    ({ timeline, additions, showLatest, watch, cognition,
      select(value, handle = '') { kind = value; person = handle; screen(); },
      sources,
      displayed: () => displayed, async refresh(manual) {
      lastFlash = lastCheck = 1;
      await checkUpdates(manual);
    } })`, {
    window, document, URL, AbortSignal, history: { replaceState: noop }, setInterval: noop, setTimeout: noop, clearTimeout: noop,
    location: { protocol: local ? 'http:' : 'https:', hostname: local ? 'localhost' : 'example.org', pathname: '/', hash },
    Date: class extends Date { static now() { return now; } },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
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
  return { ...api, window, get, replies, setTime(minute) { now = Date.parse(at(minute)); },
    inbox: () => JSON.parse(storage.get('radar:watch')).alerts };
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
  assert.doesNotMatch(html, /href="#daily"|data-scope|data-view|data-quick|stream-status|快讯来源与状态/);
  assert.doesNotMatch(html, /data-update|stream-bar|stream-title|刷新资讯/);
  assert.match(r.sources(), /data-update/);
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

test('the feed labels the daily selection and ranked picks in place with no follow or radar panel', () => {
  const a = story('a', 8);
  const r = reader({ ...news([a, story('b', 5, { worth: 2 }), story('c', 12)]),
    daily: [{ stories: [{ ...a, page: true }] }] });
  const home = r.get('root').innerHTML;
  const bar = r.get('stream-filters');
  assert.equal(bar.hidden, false);
  assert.doesNotMatch(home, /stream-filters|data-kind/);
  assert.match(bar.innerHTML, /data-kind="" aria-pressed="true">全部<\/button>/);
  assert.match(home, /资讯 c.*精选.*资讯 a.*read\/a\.html.*精选.*资讯 b/s);
  assert.doesNotMatch(home, /关注|今日精选|data-sonar/);
  r.select('精选');
  assert.equal(r.displayed().map(e => e.key).join(','), 'a,b');
  assert.match(bar.innerHTML, /data-kind="精选" aria-pressed="true"/);
  assert.doesNotMatch(r.get('root').innerHTML, /精选归档|按期回看|上次访问后新增/);
  const discover = r.watch.tracking('discover');
  assert.match(discover, /最近动态.*data-sonar.*rd-pin/s);
  assert.doesNotMatch(discover, /id="events"|历史动态/);
  assert.match(r.watch.tracking('quota'), /id="events".*Codex 额度重置/s);
});

test('typing or clearing a header search preserves the selected feed type', () => {
  const r = reader(news([story('a', 8, { title: '模型发布', worth: 2 }),
    story('b', 5, { title: '模型动态' }), story('c', 3, { title: '行业观察', worth: 2 })]));
  r.select('精选');
  const query = r.get('query');
  query.value = '模型';
  query.oninput();
  assert.equal(r.displayed().map(e => e.key).join(','), 'a');
  assert.equal(r.get('lens').textContent, '模型');
  assert.match(r.get('stream-filters').innerHTML, /data-kind="精选" aria-pressed="true"/);
  assert.equal(r.get('clear-query').hidden, false);
  assert.equal(r.get('feed-choice').hidden, true);
  assert.doesNotMatch(r.get('root').innerHTML, /stream-clear|data-clear="(query|kind)"/);
  query.value = '';
  query.oninput();
  assert.equal(r.displayed().map(e => e.key).join(','), 'a,c');
  assert.equal(r.get('clear-query').hidden, true);
  assert.equal(r.get('feed-choice').hidden, true);
});

test('only a selected account needs a header control, with no extra row above stories', async () => {
  const r = reader(news([]));
  r.replies['flash.json'] = alerts([post('a', 4, { source: '@example' }), post('b', 5)]);
  await r.refresh(true);
  r.select('人物', '@example');
  assert.equal(r.get('feed-choice').hidden, false);
  assert.equal(r.get('feed-choice').textContent, '@example');
  assert.match(r.get('stream-filters').innerHTML, /data-kind="人物" aria-pressed="true"/);
  assert.equal(r.get('clear-kind').hidden, false);
  assert.doesNotMatch(r.get('root').innerHTML, /stream-clear|data-clear="kind"/);
  assert.equal(r.displayed().map(e => e.item.id).join(','), 'a');
  r.select('');
  assert.equal(r.get('clear-kind').hidden, true);
});

test('the standalone flash filter includes announcements merged into regular reports in the main feed', async () => {
  const report = story('release', 10);
  const r = reader(news([report]));
  r.replies['flash.json'] = alerts([post(report.url, 1, { url: report.url, type: '模型发布' })]);
  await r.refresh(true);
  assert.equal(r.displayed().length, 1);
  assert.equal(r.displayed()[0].item.id, report.id);
  r.select('快讯');
  assert.equal(r.displayed().length, 1);
  assert.equal(r.displayed()[0].item.id, report.url);
  assert.equal(r.displayed()[0].quick, true);
  r.select('模型');
  assert.equal(r.displayed()[0].item.id, report.url);
});

test('feed filters stay compact and match source categories as well as story types', async () => {
  const r = reader(news([
    story('api', 1, { type: '发布', category: '模型与 API' }),
    story('model', 2, { type: '模型' }),
    story('tool', 3, { type: '实践', category: '编程工具' }),
    story('repo', 4, { type: '发布', category: '开源项目' }),
    story('sector', 5, { type: '行业' }),
    story('opinion', 6, { type: '观点', category: '行业动态' }),
    story('other', 7, { type: '新增分类' }),
  ]));
  r.replies['flash.json'] = alerts([
    post('price', 8, { type: '降价' }), post('release', 9, { type: '模型发布' }),
    post('person', 10, { source: '@example', type: '额度重置' }), post('incident', 11),
  ]);
  await r.refresh(true);
  const menu = () => [...r.get('stream-filters').innerHTML.matchAll(/data-kind="([^"]*)"/g)].map(m => m[1]);
  const expected = ['', '精选', '快讯', '人物', '模型', '工具', '开源', '行业'];
  assert.deepEqual(menu(), expected);
  for (const [type, ids] of Object.entries({
    模型: 'release,price,model,api', 工具: 'tool', 开源: 'repo', 行业: 'opinion,sector',
    人物: 'person', 快讯: 'incident,person,release,price',
  })) {
    r.select(type);
    assert.equal(r.displayed().map(e => e.item.id).join(','), ids);
    assert.deepEqual(menu(), expected);
  }
  r.select('');
  assert.equal(r.displayed().length, 11);
});

test('visiting tracking with saved subscriptions always opens the single radar overview', () => {
  const storage = new Map();
  reader(news([]), false, storage).watch.action({ watch: 'price' });
  for (const hash of ['#tracking', '#tracking/discover', '#tracking/mine']) {
    const r = reader(news([]), false, storage, hash);
    assert.equal(r.get('stream-filters').hidden, true);
    const overview = r.get('root').innerHTML;
    assert.match(overview, /最近动态.*查看追踪动态.*data-sonar.*公共追踪.*data-watch="price" aria-pressed="true"/s);
    assert.doesNotMatch(overview, /id="events"|管理追踪|添加追踪|wt-chips|wt-tabs/);
    for (const activity of ['mine', 'price']) {
      r.watch.action({ activity });
      const open = r.get('root').innerHTML;
      assert.match(open, /data-sonar/);
      assert.match(open, /公共追踪/);
      assert.equal((open.match(/id="events"/g) || []).length, 1);
      r.watch.action({ activity });
      assert.equal(r.get('root').innerHTML, overview);
    }
  }
  const old = reader(news([]), false, storage, '#tracking/mine/price');
  assert.match(old.get('root').innerHTML, /data-sonar.*公共追踪.*id="events".*模型 API 降价/s);
});

test('inline tracking controls keep focus and position when opening, switching and closing', async () => {
  const r = reader(news([]), false, new Map(), '#tracking');
  r.replies['flash.json'] = { ...alerts([post('a', 1, { type: '降价' }), post('b', 2, { source: '@example' })]),
    people: { example: 'Example' } };
  await r.refresh(true);
  const scrolls = [], focused = [];
  r.window.scrollBy = (x, y) => scrolls.push([x, y]);
  const activate = (id, action, shift = 0) => {
    assert.ok(r.get('root').innerHTML.includes('id="' + id + '"'));
    const button = { id, closest: selector => selector === '.wt-row', getBoundingClientRect: () => ({ top: 350 }) };
    const next = r.get(id);
    next.getBoundingClientRect = () => ({ top: 350 + shift });
    next.focus = options => focused.push([id, options.preventScroll]);
    next.scrollIntoView = () => assert.fail('the row must not jump to the top');
    assert.equal(r.watch.action(action, button), true);
    assert.deepEqual(focused.pop(), [id, true]);
  };
  r.get('events').scrollIntoView = () => assert.fail('inline records must not scroll into view');
  activate('count-price', { activity: 'price' });
  activate('toggle-price', { watch: 'price' });
  activate('toggle-price', { watch: 'price' });
  assert.deepEqual(scrolls, []);
  activate('watch-person-example', { activity: 'person-example' }, -185);
  activate('count-person-example', { activity: 'person-example' });
  assert.deepEqual(scrolls, [[0, -185]]);
  assert.doesNotMatch(r.get('root').innerHTML, /id="events"/);
});

test('tracking immediately shows historical matches, merges overlaps, and supports individual removal', async () => {
  const r = reader(news([]));
  const old = post('old', 3, { type: '额度重置', source: '@example', title: 'Codex 公告', text: '已有额度动态' });
  const price = post('price', 8, { type: '降价', title: '价格调整' });
  r.replies['flash.json'] = { ...alerts([old, price, post('unrelated', 9)]), people: { example: 'Example' } };
  await r.refresh(true);
  for (const watch of ['quota', 'person-example', 'price']) r.watch.action({ watch });
  r.watch.observe();
  const panel = id => r.watch.tracking(id).split('id="events"')[1].split('</section>')[0];
  const mine = panel('mine');
  assert.match(mine, /价格调整.*Codex 公告.*已有额度动态/s);
  assert.equal((mine.match(/class="wt-event"/g) || []).length, 2);
  assert.doesNotMatch(mine, /快讯 unrelated|wt-event unread/);
  assert.equal(r.inbox().length, 0);
  const filtered = panel('quota');
  assert.match(filtered, /已有额度动态/);
  assert.doesNotMatch(filtered, /价格调整/);
  r.watch.action({ watch: 'price' });
  assert.doesNotMatch(panel('mine'), /价格调整/);
  assert.doesNotMatch(panel('price'), /已有额度动态/);
});

test('local reminders respect subscription time, survive reloads, and ignore translations or repeated snapshots', async () => {
  const store = new Map();
  const old = post('incident', 1);
  const r = reader(news([]), false, store);
  r.watch.action({ watch: 'status' });
  r.replies['flash.json'] = alerts([old]);
  await r.refresh(true);
  assert.equal(r.inbox().length, 0);
  r.setTime(30);
  const next = { ...old, updatedAt: at(23) };
  r.replies['flash.json'] = alerts([next], 24);
  await r.refresh(true);
  assert.equal(r.inbox().length, 1);
  r.watch.action({ markAlerts: '' });
  const again = reader(news([]), false, store);
  again.setTime(35);
  again.replies['flash.json'] = alerts([{ ...next, zh: { title: '新翻译' } }], 31);
  await again.refresh(true);
  assert.equal(again.inbox().length, 1);
  assert.equal(again.inbox()[0].read, true);
  again.watch.action({ watch: 'status' });
  again.setTime(40);
  again.replies['flash.json'] = alerts([{ ...old, updatedAt: at(39) }], 40);
  await again.refresh(true);
  assert.equal(again.inbox().length, 1);
});

test('a public quota post matching a person and a category is one alert, even with partial source failures', async () => {
  const r = reader(news([]));
  r.watch.action({ watch: 'quota' });
  r.watch.action({ watch: 'person-example' });
  r.setTime(45);
  const reset = { type: '额度重置', title: 'Codex 额度重置', source: '@example' };
  r.replies['flash.json'] = {
    ...alerts([post('x-1', 24, reset), post('x-2', 27, { type: '额度重置' })], 28),
    people: { example: 'Example' }, sources: [{ name: 'X', url: 'https://example.org', ok: false }],
  };
  await r.refresh(true);
  assert.equal(r.inbox().length, 1);
  assert.equal(r.inbox()[0].title, reset.title);
  assert.match(r.watch.tracking('quota'), /个人额度/);
  for (const id of ['discover', 'mine', 'quota']) {
    assert.doesNotMatch(r.watch.tracking(id), /发现追踪|已追踪 [0-9]|wt-tabs|快讯更新延迟|快讯来源与状态|data-health|data-update/);
  }
  assert.match(r.watch.tracking('mine'), /data-sonar.*id="events".*data-mark-alerts.*公共追踪.*人物动态/s);
  assert.match(r.watch.tracking('discover'), /data-activity="mine".*查看追踪动态/s);
  assert.match(r.sources(), /快讯更新延迟.*1 个快讯源异常.*X · 未响应/s);
  assert.match(r.watch.relatedLinks(reset), /#tracking\/quota.*#tracking\/person-example/s);
});

test('community link backfills are attributed, and old submissions do not become new personal alerts', async () => {
  const r = reader(news([]));
  r.watch.action({ watch: 'person-example' });
  r.setTime(35);
  const link = post('x-post', 5, {
    source: '@example', type: '人物动态', status: 'HN 社区标题', firstSeenAt: at(30),
    discussion: 'https://news.ycombinator.com/item?id=123',
  });
  r.replies['flash.json'] = { ...alerts([link], 30), people: { example: 'Example' },
    sources: [{ name: 'RSS', url: 'https://example.org', ok: false, reason: 'HTTP 403', retryAt: at(60) }] };
  await r.refresh(true);
  assert.equal(r.inbox().length, 0);
  assert.match(r.get('root').innerHTML, /HN 收录时间.*HN 社区标题/s);
  assert.match(r.sources(), /HTTP 403.*后重试/);
});

test('research directory uses public topics and a whole revision run produces a single subscription update', () => {
  const r = reader(news([]));
  const topic = { id: 'second-topic', title: '课题二', evidence: {}, judgments: [], facts: [], hypotheses: [],
    conflicts: [], questions: [], blindSpots: [], evolution: [] };
  const snapshot = { schema: 1, generatedAt: at(10), topics: [topic], briefs: [] };
  assert.ok(r.cognition.update(snapshot));
  assert.match(r.watch.directory(), /#topic\/second-topic.*career-team.svg.*课题二/s);
  r.watch.action({ watch: 'topic-second-topic' });
  r.watch.observe();
  assert.equal(r.inbox().length, 0);
  r.setTime(30);
  const change = { at: at(25), runId: 'round-one' };
  assert.ok(r.cognition.update({ ...snapshot, generatedAt: at(26), topics: [
    { ...topic, evolution: [{ ...change, id: 'V1' }, { ...change, id: 'V2' }] },
  ] }));
  r.watch.observe();
  assert.equal(r.inbox().length, 1);
  assert.equal(r.inbox()[0].url, '#topic/second-topic');
});

test('desktop and mobile share four destinations without a global collection banner', async () => {
  const html = await readFile('public/index.html', 'utf8');
  const nav = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/<a href="(#[a-z]+)"/g)].map(match => match[1]),
    ['#home', '#tracking', '#labs', '#models']);
  assert.doesNotMatch(html, /href="#me"|id="freshness"|data-filters|id="type-filter"/);
  assert.match(html, /<header>.*id="incoming" aria-live="polite" hidden.*<\/header>/s);
  assert.match(html, /<header>.*id="lens".*data-clear="query".*id="query".*data-clear="kind".*id="stream-filters".*role="group".*<\/header>/s);
});

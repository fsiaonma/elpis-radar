import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { builders, classify, collectFlash, listings, mentions, posts, resets } from '../lib/flash.mjs';
import { needsRecovery } from '../scripts/recovery.mjs';
import { runFlash } from '../scripts/flash.mjs';
import { needsTranslation, translateItems } from '../lib/flash-zh.mjs';

const now = Date.parse('2026-05-02T10:00:00Z');
const ts = '2026-05-02T08:30:00Z';
const id = '1000000000000000001';
const url = 'https://x.com/example_user/status/' + id;
const event = { id, ts, url, source: 'example_user', summary: 'Usage limits will reset tomorrow.' };
const resetFeed = row => JSON.stringify({ products: { codex: { events: [row] }, claude: { events: [] } } });
const statusFeed = (status, time = ts) => JSON.stringify({ incidents: [
  { id: 'case1', name: 'Elevated errors', status, created_at: ts, updated_at: time, incident_updates: [{ body: status }] },
] });
const only = (match, data) => async url => {
  if (url.includes(match)) return data;
  throw new Error('unavailable');
};

test('public timelines require both an allowed account and the matching X post link', () => {
  const item = '<item><title>news</title><dc:creator>@example_user</dc:creator><guid>' + id +
    '</guid><link>' + url.replace('x.com', 'teapawt.org') + '</link><pubDate>' + ts +
    '</pubDate><description>First line. We will reset rate limits tomorrow.</description></item>';
  const raw = '<rss>' + item.replace('teapawt.org', 'teapawt.org.example.org') +
    item.replace('@example_user', '@other') + item.replace(id, '1000000000000000002') + item + '</rss>';
  const rows = posts(raw, 'example_user', 'Example');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, '已预告');
  assert.equal(rows[0].type, '额度重置');
  assert.equal(rows[0].url, url);
  assert.match(rows[0].text, /First line/);
  assert.throws(() => posts(raw, 'other', 'Other'));
  const quote = raw.replaceAll('We will reset rate limits tomorrow.', '<hr/><blockquote>We will reset rate limits tomorrow.</blockquote>');
  assert.equal(posts(quote, 'example_user', 'Example')[0].type, '人物动态');
  assert.throws(() => resets(resetFeed({ ...event, id: '0' })));
});

test('independent X feed checks account and post ID before matching an RSS event', () => {
  const tweet = { id, url, createdAt: ts, text: 'Example post' };
  const raw = JSON.stringify({ generatedAt: ts, x: [
    { handle: 'example_user', tweets: [tweet, { ...tweet, id: '1' }] },
    { handle: 'other', tweets: [tweet] },
  ] });
  const result = builders(raw, { example_user: 'Example' });
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'x-' + id);
  assert.deepEqual(builders(raw, { other: 'Other' }), []);
});

test('each watched account has a visible name and a single corresponding collection source', async () => {
  const { snapshot } = await collectFlash({ now, load: only('whenreset', resetFeed(event)) });
  const handles = Object.keys(snapshot.people);
  assert.ok(handles.length);
  assert.deepEqual(Object.keys(snapshot.displayNames), handles);
  for (const handle of handles) {
    const name = snapshot.displayNames[handle];
    assert.ok(name && name !== handle);
    const matches = snapshot.sources.filter(s => s.url.endsWith('/' + handle + '/rss'));
    assert.equal(matches.length, 1);
    assert.ok(matches[0].name.includes(name + ' @' + handle));
  }
});

test('recovery checks the data clock, not the translation commit, and skips busy or recently attempted workflows', async () => {
  for (const [target, prefix, delay, retry] of [['flash', 'Flash ', 10, 5], ['news', 'Update radar archive ', 45, 30]]) {
    const check = (age, runs = []) => needsRecovery(target, async path => path.startsWith('commits?')
      ? [{ commit: { message: prefix + new Date(now - age * 60000).toISOString(), committer: { date: new Date(now) } } }]
      : { workflow_runs: runs }, now);
    assert.equal(await check(delay - 1), false);
    assert.equal(await check(delay), true);
    assert.equal(await check(90, [{ status: 'queued', created_at: ts }]), false);
    assert.equal(await check(90, [{ status: 'in_progress', created_at: ts }]), false);
    const attempt = minutes => ({ status: 'completed', created_at: new Date(now - minutes * 60000).toISOString() });
    assert.equal(await check(90, [attempt(retry - 1)]), false);
    assert.equal(await check(90, [attempt(retry)]), true);
    await assert.rejects(check(-1), /无法核实/);
    await assert.rejects(needsRecovery(target, async () => [], now), /无法核实/);
  }
});

test('community links are not quotes or confirmed events and never overwrite a real post', async () => {
  const hit = { url: url.replace('x.com', 'twitter.com'), objectID: '1234', title: 'We will reset rate limits, according to an unverified report', created_at: ts };
  const raw = JSON.stringify({ hits: [hit, { ...hit, url: url + '?s=20' },
    { ...hit, url: url.replace('x.com', 'x.com.example.org') },
    { ...hit, url: url.replace('example_user', 'other') }, { ...hit, objectID: '1<script>', url: url + '1' }] });
  const links = mentions(raw, 'example_user');
  assert.equal(links.length, 1);
  assert.equal(links[0].url, url);
  assert.equal(links[0].type, '人物动态');
  assert.equal(links[0].status, 'HN 社区标题');
  const first = await collectFlash({ now, load: only('whenreset', resetFeed(event)),
    previous: { version: 1, checkedAt: ts, items: [{ ...links[0], firstSeenAt: ts }] } });
  assert.equal(first.snapshot.items[0].discussion, undefined);
  assert.equal(first.snapshot.items[0].text, event.summary);
  assert.equal(first.snapshot.items[0].type, '额度重置');
  assert.equal(first.snapshot.items[0].firstSeenAt, ts);
  await assert.rejects(collectFlash({ now, previous: first.snapshot, load: only('hn.algolia', '{"hits":[]}') }),
    /所有快讯源失败/);
});

test('403 backs off across snapshots, with independent HN and daily feeds, then automatically retries', async () => {
  const calls = [];
  const load = async url => {
    calls.push(url);
    if (url.includes('teapawt.org')) throw new Error('HTTP 403');
    if (url.includes('whenreset')) return resetFeed(event);
    if (url.includes('hn.algolia.com')) return '{"hits":[]}';
    throw new Error();
  };
  const { snapshot: first } = await collectFlash({ now, load });
  assert.equal(first.sources.filter(s => s.reason === 'HTTP 403' && s.retryAt).length, 5);
  calls.length = 0;
  const { snapshot: next } = await collectFlash({ previous: first, now: now + 300000, load });
  assert.ok(calls.some(u => u.includes('feed-x.json')));
  assert.ok(!calls.some(u => /teapawt|hn\.algolia/.test(u)));
  assert.deepEqual(next.sources[0], first.sources[0]);
  await assert.rejects(collectFlash({ previous: next, now: now + 600000, load: only('none', '') }), /所有快讯源失败/);
  await collectFlash({ previous: next, now: now + 12 * 3600000, load });
  assert.equal(calls.filter(u => u.includes('teapawt')).length, 5);
  assert.equal(calls.filter(u => u.includes('hn.algolia')).length, 5);
  assert.throws(() => builders(JSON.stringify({ generatedAt: ts, x: [{}] }), {}, now + 48 * 3600000), /过期/);
});

test('recognises five event types, does not promote a simple model mention', () => {
  for (const [title, type] of [
    ['Usage limits will reset tomorrow', '额度重置'], ['Introducing GPT-7', '模型发布'],
    ['Try the new agent for free', '免费活动'], ['API prices dropped by 20%', '降价'],
    ['Service disruption', '服务故障'], ['新模型限时免费开放', '免费活动'], ['How I work with GPT-7', undefined],
  ]) assert.equal(classify(title), type);
});

test('deduplicates posts, keeps original text, never equates announcement with delivery', async () => {
  const full = 'First line. ' + event.summary;
  const previous = { version: 1, checkedAt: ts, items: [
    { ...resets(resetFeed(event))[0], title: full, type: '人物动态', text: full, firstSeenAt: ts },
  ] };
  const scan = (previous, changes) => collectFlash({ previous, now, load: only('whenreset', resetFeed({ ...event, ...changes })) });
  const { snapshot } = await scan(previous, {});
  assert.equal(snapshot.items.length, 1);
  assert.equal(snapshot.items[0].text, full);
  assert.equal(snapshot.items[0].firstSeenAt, ts);
  assert.equal(snapshot.items[0].status, '已预告');
  const next = await scan(snapshot, { delivered_at: '2026-05-02T09:00:00Z' });
  assert.equal(next.snapshot.items[0].status, '已确认到账');
  assert.equal((await scan(next.snapshot, {})).snapshot.items[0].status, '已确认到账');
});

test('a status change replaces the incident in place, stale data and failed scans cannot erase it', async () => {
  const scan = (previous, status, time) => collectFlash({ previous, now, load: only('status.claude', statusFeed(status, time)) });
  const first = await scan(null, 'investigating');
  assert.equal(first.snapshot.items[0].status, '调查中');
  const resolved = await scan(first.snapshot, 'resolved', '2026-05-02T09:00:00Z');
  const stale = await scan(resolved.snapshot, 'identified');
  assert.equal(stale.snapshot.items.length, 1);
  assert.equal(stale.snapshot.items[0].status, '已恢复');
  assert.equal(stale.snapshot.items[0].firstSeenAt, first.snapshot.items[0].firstSeenAt);
  assert.equal(stale.snapshot.sources.filter(s => s.ok).length, 1);
  await assert.rejects(collectFlash({ previous: stale.snapshot, now, load: only('none', '') }), /所有快讯源失败/);
  await assert.rejects(scan(null, 'investigating', '2027-01-01'), /无可发布快讯/);
});

test('new listings create a price baseline, subsequent cuts fire once, bad prices never look free', () => {
  const models = (prompt, completion = '0.000005') => JSON.stringify({ data: [
    { id: 'sample/chat', name: 'Sample', created: now / 1000 - 600, pricing: { prompt, completion } },
  ] });
  const base = listings(models('0.000002'), {}, now);
  assert.deepEqual(base.items.map(i => i.type), ['模型发布']);
  const cut = listings(models('0.000001'), base.prices, now);
  assert.equal(cut.items[1].type, '降价');
  assert.match(cut.items[1].title, /\$2 → \$1/);
  assert.equal(listings(models('0.000001'), cut.prices, now).items.length, 1);
  assert.equal(listings(models('0', '0'), cut.prices, now).items[1].type, '免费活动');
  assert.throws(() => listings(models(''), base.prices, now));
});

test('translation preserves source fields, skips non-prose and reuses identical copy', async () => {
  const row = { type: '人物动态', title: 'Hello', text: 'Hello everyone', url, status: '已发布' };
  const items = [{ ...row }, { ...row }, { title: '中文标题', text: '中文内容' },
    { ...row, title: url, text: url }, { source: 'OpenRouter', title: 'Example Model', text: row.text }];
  const calls = [];
  await translateItems(items, async text => { calls.push(text); return '大家好'; });
  assert.deepEqual(calls, [row.text]);
  assert.deepEqual(items[0], { ...row, zh: { title: '大家好', text: '大家好' } });
  assert.equal(items[4].zh.title, undefined);
  assert.ok(!items.some(needsTranslation));
  const missing = [{ ...row }];
  await translateItems(missing, async () => 'Oops');
  assert.deepEqual(missing, [row]);
  assert.ok(missing.some(needsTranslation));
});

test('price rebounds retain the baseline and observation history without re-alerting on identical cuts', async () => {
  const quote = (value, model = 'sample/chat') => JSON.stringify({ data: [
    { id: model, name: 'Sample', created: now / 1000 - 60, pricing: { prompt: String(value / 1e6), completion: '0.000001' } },
  ] });
  let state;
  const tick = async (hour, value, model) => {
    state = await collectFlash({ now: now + hour * 3600000, previous: state?.snapshot, prices: state?.prices,
      load: only('openrouter', quote(value, model)) });
    return state.snapshot.items.filter(i => i.observed);
  };
  await tick(0, 3);
  const [first] = await tick(1, 2);
  await tick(2, 3);
  assert.equal(state.prices['sample/chat'][0], 0.000003);
  const [repeat] = await tick(21, 2);
  assert.equal(repeat.id, first.id);
  assert.equal(repeat.firstSeenAt, first.firstSeenAt);
  assert.equal(repeat.updatedAt, undefined);
  assert.equal(repeat.repeats.length, 1);
  await tick(22, 3);
  assert.equal((await tick(30, 2))[0].repeats.length, 2);
  assert.equal((await tick(31, 1)).length, 2);
  await tick(32, 3);
  assert.equal((await tick(54, 2)).length, 3);
  await tick(55, 3, 'sample/other');
  assert.equal((await tick(56, 2, 'sample/other')).length, 4);
});

test('long translations continue after a timeout without exposing a partial body as the full text', async () => {
  const text = 'A longer sentence. '.repeat(81) + 'Final paragraph. More sentences to bring this past the boundary.';
  const row = { type: '人物动态', title: text.slice(0, 180), text };
  await assert.rejects(translateItems([row], async part => {
    if (part.endsWith('boundary.')) throw new Error('timeout');
    return '前半段';
  }), /timeout/);
  assert.equal(row.zh.text, undefined);
  await translateItems([row], async part => {
    assert.ok(part.endsWith('boundary.'));
    return '后半段';
  });
  assert.equal(row.zh.text, '前半段\n\n后半段');
  assert.equal(row.zh.parts, undefined);
  assert.equal(row.text, text);
});

test('independent runners publish only the flash branch and bundle only public events', async t => {
  const root = await mkdtemp(join(tmpdir(), 'flash-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git(root, 'init', '-q', '--bare', 'remote.git');
  for (const [i, state] of ['investigating', 'investigating', 'resolved'].entries()) {
    const dir = join(root, 'runner-' + i);
    git(root, 'init', '-q', dir);
    git(dir, 'remote', 'add', 'origin', join(root, 'remote.git'));
    await runFlash('--publish', dir, opts => collectFlash({
      ...opts, now: now + i * 300000, load: only('status.openai', statusFeed(state)),
    }));
    await mkdir(join(dir, 'site'));
    await runFlash('--bundle', dir);
    const raw = JSON.parse(await readFile(join(dir, 'site/flash.json')));
    assert.equal(!!raw.items[0].zh, i === 1);
    let calls = 0;
    await runFlash('--translate', dir, undefined, async text => {
      calls++;
      return text === 'Elevated errors' ? '错误率升高' : text === 'resolved' ? '已修复' : '正在调查';
    });
    assert.equal(calls, i === 1 ? 0 : 2);
    await runFlash('--bundle', dir);
    const snapshot = JSON.parse(await readFile(join(dir, 'site/flash.json')));
    assert.equal(snapshot.checkedAt, raw.checkedAt);
    assert.equal(snapshot.items[0].zh.text, i === 2 ? '已修复' : '正在调查');
    assert.equal(snapshot.items[0].text, state);
    assert.equal(snapshot.items[0].firstSeenAt, new Date(now).toISOString());
    assert.equal(snapshot.items[0].status, i === 2 ? '已恢复' : '调查中');
    assert.equal(snapshot.prices, undefined);
  }
  assert.equal(git(join(root, 'remote.git'), 'branch', '--format=%(refname)'), 'refs/heads/radar-flash');
});

test('an official Grok beta enters model releases once without implying an API listing or a precise hour', async () => {
  const card = (slug, title) => '<li><time datetime="2026-05-01"></time><h2>' + title + '</h2><a href="/news/' + slug + '">Read</a></li>';
  const launch = card('grok-8', 'Introducing Grok 8 Beta');
  const load = only('spacexsi.com/news', launch + launch + card('review', 'Working with Grok 8'));
  const first = await collectFlash({ now, load });
  const { snapshot } = await collectFlash({ now: now + 5000, previous: first.snapshot, load });
  assert.equal(snapshot.items.length, 1);
  const [item] = snapshot.items;
  assert.equal(item.type, '模型发布');
  assert.equal(item.title, 'SpaceX 发布 Grok 8 Beta');
  assert.equal(item.status, '已公告');
  assert.equal(item.dateOnly, true);
  assert.equal(item.firstSeenAt, first.snapshot.checkedAt);
  assert.equal(item.url, 'https://spacexsi.com/news/grok-8');
});

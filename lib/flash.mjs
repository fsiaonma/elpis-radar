// A standalone, dependency-free collector. The main ranking/editor never gates alerts.
import { parseXml, parseAnthropic, parseSpaceX, grokLaunch, SOURCES } from './feeds.mjs';

const DAY = 86400000;
// Handles remain the stable filter keys, including for older snapshots.
const accounts = [
  ['thsottiaux', 'Tibo', 'OpenAI'],
  ['sama', 'Sam Altman', 'OpenAI'],
  ['DarioAmodei', 'Dario Amodei', 'Anthropic'],
  ['bcherny', 'Boris Cherny', 'Anthropic'],
  ['trq212', 'Thariq', 'Anthropic'],
];
const people = Object.fromEntries(accounts.map(([handle, , org]) => [handle, org]));
const displayNames = Object.fromEntries(accounts.map(([handle, name]) => [handle, name]));
const date = value => {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
};
const plain = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 25000) : '';
const post = /^https:\/\/x\.com\/(\w{1,15})\/status\/(\d{15,21})$/i;

export function classify(text) {
  if (grokLaunch(text)) return '模型发布';
  if (/(?:reset(?:ting|s)?\b.{0,45}(?:limits?|quotas?|usage)|(?:rate limits?|quota|usage|codex|claude).{0,40}\breset(?:ting|s)?\b|(?:额度|配额).{0,8}重置|重置.{0,8}(?:额度|配额))/i.test(text))
    return '额度重置';
  if (/\b(?:outage|service disruption|elevated errors?|experiencing (?:issues|errors)|degraded performance)\b|服务(?:中断|异常|故障)/i.test(text))
    return '服务故障';
  if (/降价|价格下调|(?:price|pricing|cost)s?.{0,28}(?:cut|reduc|drop|lower|down)|(?:reduc\w*|cut\w*|lower\w*|drop\w*|discount\w*).{0,25}(?:price|pricing|cost)s?|\d+% (?:cheaper|off)/i.test(text))
    return '降价';
  if (/限时免费|免费(?:开放|试用|体验|赠送)|\bfree (?:trial|access|credits?|for|until|through|to use)|(?:now|temporarily|try .{1,32}for) free\b/i.test(text))
    return '免费活动';
  if (/(?:introducing|releas(?:e|ed|ing)|launch(?:ing|ed)?|announcing|推出|发布).{0,55}(?:\bGPT[-‑ ]|Claude (?:Opus|Sonnet|Haiku|Fable|Mythos|\d)|Gemini \d|new model|大模型)|(?:GPT[-‑][\d.]+|Claude (?:Opus|Sonnet|Haiku|Fable|Mythos) [\d.]+|new model).{0,36}(?:now available|is here|上线|发布)/i.test(text))
    return '模型发布';
}
function resetStatus(text) {
  return /scheduled|tomorrow|will (?:be )?reset|going to reset|明天|将重置|即将/i.test(text) ? '已预告' : '已公告';
}

export function posts(raw, handle, org) {
  const rows = [];
  // A quoted post can contain unrelated announcements. Only use the author's own text.
  for (const [entry] of raw.matchAll(/<item\b[^>]*>[\s\S]*?<\/item>/gi)) {
    const creator = entry.match(/<dc:creator>@(\w+)<\/dc:creator>/i)?.[1];
    const id = entry.match(/<guid\b[^>]*>(\d{15,21})<\/guid>/i)?.[1];
    if (!id || creator?.toLowerCase() !== handle.toLowerCase()) continue;
    const own = entry.replace(/<hr\s*\/?>\s*<blockquote>[\s\S]*?<\/blockquote>/gi, '');
    const [row] = parseXml({ id: 'x-timeline' }, '<rss>' + own + '</rss>');
    if (row?.url.toLowerCase() !== 'https://teapawt.org/' + handle.toLowerCase() + '/status/' + id) continue;
    rows.push({ ...row, title: '@' + handle + ':', url: 'https://x.com/' + handle + '/status/' + id });
  }
  const items = timeline(rows, { [handle]: org });
  if (!items.length) throw new Error('未找到关注账号');
  return items;
}

// The daily feed can be healthy even on a day with no watched authors.
export function builders(raw, watch = people, now) {
  const feed = JSON.parse(raw);
  if (!date(feed.generatedAt) || !feed.x?.length) throw new Error('缺少动态');
  const age = now - Date.parse(feed.generatedAt);
  if (now != null && (age < -300000 || age > 2 * DAY)) throw new Error('每日快照过期或时间异常');
  const rows = feed.x.flatMap(account => account.tweets
    .filter(tweet => post.exec(tweet.url)?.[2] === tweet.id)
    .map(tweet => ({ title: '@' + account.handle + ':', summary: tweet.text, url: tweet.url, date: tweet.createdAt })));
  return timeline(rows, watch);
}

// HN submits links and community headlines, not the author's words. Never
// promote these to announcements, or let them replace a first-party post.
export function mentions(raw, handle) {
  const { hits } = JSON.parse(raw);
  if (!Array.isArray(hits)) throw new Error('缺少收录列表');
  const links = new Map();
  for (const hit of hits) {
    const match = /^https:\/\/(?:www\.)?(?:twitter|x)\.com\/(\w{1,15})\/status\/(\d{15,21})\/?(?:[?#].*)?$/i.exec(hit?.url);
    if (!match || match[1].toLowerCase() !== handle.toLowerCase() || !/^\d+$/.test(hit.objectID)) continue;
    const id = 'x-' + match[2];
    const publishedAt = date(hit.created_at);
    const title = plain(hit.title);
    if (!title || !publishedAt || links.get(id)?.publishedAt <= publishedAt) continue;
    links.set(id, {
      id, type: '人物动态', source: '@' + handle, title: title.slice(0, 180), text: title,
      url: 'https://x.com/' + handle + '/status/' + match[2], publishedAt,
      status: 'HN 社区标题', discussion: 'https://news.ycombinator.com/item?id=' + hit.objectID,
    });
  }
  return [...links.values()];
}

function timeline(rows, watch) {
  const accounts = new Map(Object.keys(watch).map(name => [name.toLowerCase(), name]));
  const items = [];
  for (const row of rows) {
    const match = post.exec(row.url);
    const handle = accounts.get(match?.[1].toLowerCase());
    if (!handle || !row.title.toLowerCase().startsWith('@' + handle.toLowerCase() + ':')) continue;
    const text = plain(row.summary || row.title.slice(handle.length + 2));
    if (!text || !date(row.date)) continue;
    const type = handle === 'thsottiaux' && /\b(?:ship a reset|reset (?:landing|by|got)|second reset)\b/i.test(text)
      ? '额度重置' : classify(text) || '人物动态';
    const source = '@' + handle;
    const product = handle === 'thsottiaux' ? 'Codex' : handle === 'bcherny' ? 'Claude Code' : watch[handle];
    items.push({
      id: 'x-' + match[2], source, url: row.url, type, text, publishedAt: date(row.date),
      title: type === '人物动态' ? text.slice(0, 180) : product + ' · ' + type,
      status: type === '额度重置' ? resetStatus(text) : type === '人物动态' ? '已发布' : '待核实',
    });
  }
  return items;
}

export function resets(raw) {
  const { products } = JSON.parse(raw);
  const items = [];
  for (const [key, name] of [['codex', 'Codex'], ['claude', 'Claude']]) {
    for (const event of products[key].events) {
      const match = post.exec(event.url);
      if (!match || match[2] !== event.id || match[1].toLowerCase() !== event.source?.toLowerCase()) continue;
      const text = plain(event.summary || event.summary_zh);
      const delivered = date(event.delivered_at);
      items.push({
        id: 'x-' + event.id, type: '额度重置', source: '@' + match[1], url: event.url,
        publishedAt: date(event.ts), updatedAt: delivered, text,
        title: name + (event.kind === 'banked' ? ' · 发放额外重置次数' : ' · 额度重置'),
        status: delivered ? '已确认到账' : resetStatus(text),
      });
    }
  }
  if (!items.length) throw new Error('无有效重置公告');
  return items;
}

const states = { investigating: '调查中', identified: '已定位', monitoring: '监测中', resolved: '已恢复', postmortem: '已复盘' };
export function incidents(raw, name, origin) {
  const { incidents: list } = JSON.parse(raw);
  return list.filter(i => /^[a-z0-9-]+$/i.test(i.id) && i.name && Object.hasOwn(states, i.status)).map(i => ({
    id: name + '-' + i.id, type: '服务故障', source: name, status: states[i.status],
    title: plain(i.name), text: plain(i.incident_updates?.[0]?.body) || plain(i.name),
    url: origin + '/incidents/' + i.id, publishedAt: date(i.created_at), updatedAt: date(i.updated_at),
  }));
}

function announcements(raw, source) {
  const parser = { anthropic: parseAnthropic, spacexsi: parseSpaceX }[source.id] || parseXml;
  const rows = parser(source, raw);
  if (!rows.length) throw new Error('无有效公告');
  return rows.flatMap(row => {
    const text = plain(row.title + ' ' + row.summary);
    const model = source.id === 'spacexsi' && grokLaunch(row.title);
    const type = model ? '模型发布' : classify(text);
    if (!type) return [];
    const url = new URL(row.url, source.url);
    if (url.origin !== new URL(source.url).origin || url.username || url.password) return [];
    return [{ id: url.href, url: url.href, source: source.name, publishedAt: date(row.date),
      ...(/^\d{4}-\d\d-\d\d$/.test(row.date) ? { dateOnly: true } : {}),
      title: model ? 'SpaceX 发布 ' + model : row.title, text, type, status: type === '额度重置' ? resetStatus(text) : '已公告' }];
  });
}

const amount = v => /^(?:0|[1-9]\d*)(?:\.\d+)?(?:e-\d+)?$/i.test(v) && Number.isFinite(Number(v)) ? Number(v) : null;
const dollars = v => '$' + Number((v * 1e6).toPrecision(8));
export function listings(raw, previous, now) {
  const prices = {};
  const items = [];
  const ids = new Set();
  for (const model of JSON.parse(raw).data) {
    const { id, pricing, name } = model;
    if (!/^[\w.~-]+\/[\w.:-]+$/.test(id) || !plain(name)) continue;
    if (ids.has(id)) throw new Error('重复型号');
    ids.add(id);
    const at = model.created * 1000;
    if (!Number.isFinite(at) || at > now || at <= 0) continue;
    const basis = { source: 'OpenRouter', url: 'https://openrouter.ai/' + id, publishedAt: new Date(at).toISOString() };
    const pair = [amount(pricing?.prompt), amount(pricing?.completion)];
    if (amount(pricing?.request ?? '0') !== 0) continue;
    const free = pair.every(v => v === 0);
    if (at > now - 30 * DAY && !id.startsWith('~') && (!id.includes(':') || id.endsWith(':free'))) {
      const offer = id.endsWith(':free') && free;
      items.push({ ...basis, id: 'model-' + id, type: offer ? '免费活动' : '模型发布',
        status: offer ? '免费上架' : '平台上架', title: plain(name), text: plain(model.description) || plain(name) });
    }
    if (pair.includes(null)) continue;
    prices[id] = pair;
    const old = previous[id];
    if (!old || !pair.some((v, j) => v < old[j])) continue;
    const changes = pair.map((v, j) => (j ? '输出 ' : '输入 ') + dollars(old[j]) + ' → ' + dollars(v));
    items.push({ ...basis, id: 'price-' + id + '-' + now, type: free ? '免费活动' : '降价',
      status: free ? '报价归零' : '报价下调', title: plain(name) + ' · ' + changes.join('，'),
      publishedAt: new Date(now).toISOString(), observed: true,
      text: 'OpenRouter 每百万 Token 美元报价，' + changes.join('，') + '。以实际调用时的渠道价格为准。' });
  }
  if (!Object.keys(prices).length || Object.keys(prices).length < Object.keys(previous).length / 2)
    throw new Error('价格表不完整');
  return { items, prices };
}

// Retain the first alert identity while cuts recur within 24h, including across
// upgrades from old timestamp-based snapshots. The raw price baseline still
// follows every scan, so a different quotation remains a different event.
function groupQuotes(rows) {
  const groups = new Map();
  for (const item of [...rows.values()].filter(i => i.source === 'OpenRouter' && i.observed && i.id.startsWith('price-'))
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt))) {
    const key = JSON.stringify([item.url, item.text]);
    const first = groups.get(key);
    if (!first || Date.parse(item.publishedAt) - Date.parse(first.repeats?.at(-1) || first.publishedAt) >= DAY ||
        Date.parse(item.publishedAt) - Date.parse(first.publishedAt) >= 30 * DAY) {
      groups.set(key, item);
      continue;
    }
    const repeats = [...new Set([...(first.repeats || []), item.publishedAt, ...(item.repeats || [])])].sort();
    const combined = { ...first, repeats };
    groups.set(key, combined);
    rows.set(first.id, combined);
    rows.delete(item.id);
  }
}

const feeds = [
  ...accounts.map(([handle, name, org]) =>
    ['X · ' + name + ' @' + handle, 'https://teapawt.org/' + handle + '/rss', raw => posts(raw, handle, org)]),
  ['Follow Builders · X', 'https://raw.githubusercontent.com/zarazhangrui/follow-builders/main/feed-x.json',
    (raw, _, now) => builders(raw, people, now)],
  ...accounts.map(([handle]) => ['HN · @' + handle,
    'https://hn.algolia.com/api/v1/search_by_date?tags=story&restrictSearchableAttributes=url&hitsPerPage=50&query=' +
      handle + '%20status', raw => mentions(raw, handle), 3600000]),
  ['WhenReset', 'https://whenreset.app/api/v1/resets.json', resets],
  ...[['OpenAI', 'https://status.openai.com'], ['Claude', 'https://status.claude.com']].map(([name, origin]) =>
    [name + ' 状态页', origin + '/api/v2/incidents.json', raw => incidents(raw, name, origin)]),
  ...SOURCES.filter(s => ['openai', 'anthropic', 'spacexsi'].includes(s.id)).map(s =>
    [s.name + ' 公告', s.feed, raw => announcements(raw, s)]),
  ['OpenRouter', 'https://openrouter.ai/api/v1/models', listings],
];

async function read(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000), headers: {
      'user-agent': 'AI-Radar/1.0 (+https://github.com/fsiaonma/elpis-radar)',
      accept: 'application/rss+xml, application/xml, application/json, text/html, */*',
    },
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    if ((size += chunk.byteLength) > 5000000) throw new Error('内容过大');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

// Prefer the original X text, the structured reset category and the most specific status.
function merge(old, item) {
  if (!old) return item;
  if (item.discussion) return old;
  if (old.discussion) return item;
  if (item.type !== '额度重置' && old.type !== '额度重置') {
    return Date.parse(old.updatedAt) > Date.parse(item.updatedAt || item.publishedAt) ? old : item;
  }
  const reset = item.type === '额度重置' ? item : old;
  const text = old.text.length > item.text.length ? old.text : item.text;
  const updatedAt = item.updatedAt || old.updatedAt;
  const status = updatedAt ? '已确认到账' : resetStatus(text);
  const title = status === '已预告' && reset.title.endsWith(' · 额度重置')
    ? reset.title.replace(' · 额度重置', ' 已安排下一次额度重置') : reset.title;
  return { ...reset, title, text, updatedAt, status };
}

export async function collectFlash({ previous, prices = {}, load = read, now = Date.now() } = {}) {
  const checkedAt = new Date(now).toISOString();
  if (previous && (previous.version !== 1 || !Array.isArray(previous.items) || Date.parse(previous.checkedAt) > now))
    throw new Error('快讯归档无效');
  const last = new Map(previous?.sources?.map(s => [s.url, s]));
  const results = await Promise.allSettled(feeds.map(async ([, url, parse, interval]) => {
    const source = last.get(url);
    if (source && Date.parse(source.retryAt) > now) return null;
    if (interval && now - Date.parse(source?.checkedAt) < interval) return null;
    return parse(await load(url), prices, now);
  }));
  const prior = new Map((previous?.items || []).map(item => [item.id, item]));
  const rows = new Map(prior);
  let succeeded = false;
  const sources = results.map((result, index) => {
    const [name, url] = feeds[index];
    const source = { name, url, checkedAt };
    if (result.status === 'rejected') {
      const err = result.reason;
      const reason = /^HTTP [45]\d\d$/.test(err?.message) ? err.message :
        err?.message === '每日快照过期或时间异常' ? err.message :
        err?.name === 'TimeoutError' ? '读取超时' : err?.cause?.code === 'ENOTFOUND' ? '域名解析失败' :
        err?.message === 'fetch failed' ? '网络连接失败' : '数据格式不符';
      if (reason === 'HTTP 403' && url.startsWith('https://teapawt.org/'))
        source.retryAt = new Date(now + DAY / 2).toISOString();
      return { ...source, ok: false, reason };
    }
    const batch = result.value;
    if (batch === null) return last.get(url);
    if (!name.startsWith('HN · ') || batch.length > 0) succeeded = true;
    if (batch.prices) prices = batch.prices;
    for (const item of batch.items || batch) {
      const published = Date.parse(item.publishedAt);
      if (!item.title || !item.text || !Number.isFinite(published) || published > now || Date.parse(item.updatedAt) > now) continue;
      const old = rows.get(item.id);
      rows.set(item.id, { ...merge(old, item), firstSeenAt: old?.firstSeenAt || checkedAt });
    }
    return { ...source, ok: true };
  });
  if (!succeeded) throw new Error('所有快讯源失败，保留上次数据');
  groupQuotes(rows);
  const latest = i => Date.parse(i.updatedAt || i.publishedAt);
  const items = [...rows.values()].filter(i => latest(i) >= now - DAY * 30 ||
    (i.type === '服务故障' && !['已恢复', '已复盘'].includes(i.status)))
    .sort((a, b) => latest(b) - latest(a) || a.id.localeCompare(b.id)).slice(0, 250);
  if (!items.length) throw new Error('无可发布快讯');
  // Compare after merging all feeds. The same ID can gain a longer post or a new incident update.
  for (const item of items) {
    const old = prior.get(item.id);
    if (old?.zh && old.title === item.title && old.text === item.text) item.zh = old.zh;
    else delete item.zh;
  }
  return { snapshot: { version: 1, checkedAt, sources, people, displayNames, items }, prices };
}

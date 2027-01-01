'use strict';
const $ = (id) => document.getElementById(id);
const root = $('root'),
  reader = $('reader'),
  search = $('query');
const paths = {
  radar: 'M21.2 10a9.4 9.4 0 1 1-7-7M17 12a5 5 0 1 1-5-5m0 5 9-9',
  user: 'M5 21v-1a7 6 0 0 1 14 0v1M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  bars: 'M4 20v-7M10 20V4M16 20V9M22 20V2',
  plus: 'M12 5v14M5 12h14',
  institute: 'm2 8 10-5 10 5v1H2zm3 4v6m5-6v6m4-6v6m5-6v6M3 21h18',
  code: 'M8 7l-5 5 5 5m8-10 5 5-5 5M14 4l-4 16',
  search: 'M20.8 20.8 16 16 M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 0 1 15 0',
  moon: 'M21 13.2A9.2 9.2 0 0 1 10.7 3a9.2 9.2 0 1 0 10.3 10.2Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0',
  bookmark: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  down: 'm6 9 6 6 6-6',
  close: 'M6 6 18 18M6 18 18 6',
  external: 'M7 17 17 7M7 7h10v10',
  rss: 'M5 18h.1M3 11q10 0 10 10M3 4q17 0 17 17M6 19a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
  refresh: 'M20 10a8 8 0 0 0-14-3L4 10M4 5v5h5m-5 4a8 8 0 0 0 14 3l2-3m0 5v-5h-5',
  flame:
    'M12 2c0 5-8 8-8 13a8 8 0 1 0 16 0c0-3-2-5-3-6 0 2-1 3-2 3 1-4 0-7-3-10ZM9 19c0-2 2-3 3-5 0 2 3 3 3 5 0 4-6 4-6 0Z',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  trending: 'M2 17 9 10l4 4 8-9m-6 0h6v6',
  sparkle: 'M10 3Q10 11 2 12Q10 13 10 21Q11 13 19 12Q11 11 10 3ZM19 1V7M16 4H22',
  arrow: 'M3 12H21m-7-7 7 7-7 7',
  filter: 'M4 6h5m4 0h7M4 12h11m4 0h1M4 18h2m4 0h10M9 4v4m6 2v4M7 16v4',
  check: 'm5 12 4 4 10-10',
  clock: 'M12 7v5l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  stack: 'm12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  sort: 'M4 6h10M4 12h7M4 18h5M18 5v14m-3-3 3 3 3-3',
  newspaper: 'M5 19H4a2 2 0 0 1-2-2V8h4m0-5h16v14a2 2 0 0 1-2 2H4a2 2 0 0 0 2-2V3Zm4 4h8m-8 4h8m-8 4h4',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
  github:
    'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2',
  star: 'm12 2 3.1 6.5 7.1 1-5.1 5 .9 7-6-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1Z',
};
function icon(k, n = 18) {
  return (
    '<svg width="' +
    n +
    '" height="' +
    n +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
function esc(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem('radar:' + k)) ?? d;
  } catch {
    return d;
  }
}
function store(k, v) {
  try {
    localStorage.setItem('radar:' + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
let timer;
function toast(msg) {
  if (reader.open) reader.append($('toast'));
  else document.body.append($('toast'));
  $('toast').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => $('toast').classList.remove('show'), 2500);
}
// Some archives carry a link prompt in place of the actual source excerpt.
function hasSummary(i) {
  return Boolean(i.summary) && !/^点击查看原文[>＞]*$/.test(i.summary);
}
// A version tag from a GitHub releases feed. Its notes are written for maintainers, not readers.
const release = (i) => Boolean(i.version) && !i.curated && /\/releases\/tag\//.test(i.url);
const semver = (i) => String(i.version).match(/(\d+)\.(\d+)\.(\d+)/);
// Patch releases, per-commit builds and single-package tags of a monorepo are routine.
function routine(i) {
  if (!release(i)) return false;
  const v = semver(i);
  return !v || Number(v[3]) > 0 || /@[^/]+@/.test(i.version);
}
// The news list leaves paper listings, per-commit builds and routine releases out.
// They stay on the project's source page and in search.
const news = (items) => items.filter((i) => !(i.background ?? routine(i)));
// From 2 upward the editor marked an item as worth a programmer's time.
const worthy = (i) => i.worth >= 2;
// Include the editor's daily picks even if a later regular snapshot has no score for them.
let pickedFrom, picked;
function featured(i) {
  if (pickedFrom !== data) {
    pickedFrom = data;
    picked = new Map((data.daily || []).flatMap(issue => (issue.stories || []).map(s => [s.id, s])));
  }
  return worthy(i) || picked.has(i.id);
}
const kinds = ['发布', '模型', '实践', '观点', '行业', '招聘'];
function headline(i) {
  if (!routine(i)) return i.title;
  const version = String(i.version).replace(/^v/, '');
  return i.sourceName + ' 发布 ' + version;
}
// Routine notes are commit subjects run together. Name what they contain instead of pasting them.
function digest(i) {
  if (!routine(i) || !hasSummary(i)) return i.summary;
  const text = i.summary;
  const count = (re) => (text.match(re) || []).length;
  const feats = count(/(?:^|\s)feat(?:\([^)]*\))?!?:/gi);
  const fixes = count(/(?:^|\s)fix(?:\([^)]*\))?!?:/gi);
  const breaking = /breaking changes?|⚠/i.test(text);
  const parts = [feats && feats + ' 项新功能', fixes && fixes + ' 项修复'].filter(Boolean);
  return (
    (breaking ? '含不兼容改动，升级前请看说明。' : '') +
    (parts.length ? '本次更新包括 ' + parts.join('、') + '。' : '本次为常规更新。') +
    '完整改动见发布说明。'
  );
}
const listed = (i) => (release(i) ? digest(i) : i.summary);
let data = window.RADAR;
// Only the local Node server exposes the collector. A Pages deployment can
// live under any path and is always read-only, including a local subpath preview.
const live =
  location.protocol === 'http:' &&
  ['127.0.0.1', 'localhost'].includes(location.hostname) &&
  ['/', '/index.html'].includes(location.pathname);
const mirror = !live && ['http:', 'https:'].includes(location.protocol);
const online = live || mirror;
const mirrorInterval = 5 * 60000;
let newsFailed = false;
const DAY = 86400000,
  time = (v) => Date.parse(v?.length === 10 ? v + 'T00:00:00+08:00' : v);
const cn = (t) => new Date(t + 28800000).toISOString();
const day = (t) => cn(t).slice(0, 10);
const date = (t) => cn(t).slice(5, 10).replace('-', ' 月 ') + ' 日';
const stamp = (v) => (v ? cn(time(v)).slice(5, 16).replace('-', '/').replace('T', ' ') : '未采集');
const dated = (i) =>
  i.publishedAt.length === 10 || (['deepseek', 'cursor', 'anthropic', 'spacexsi'].includes(i.sourceId) && !i.curated)
    ? date(time(i.publishedAt))
    : stamp(i.publishedAt) + (i.version && !i.curated ? ' 更新' : '');
const categories = ['全部', '编程工具', '模型与 API', '开源项目', '研究', '行业动态'];
const images = {
  github: 'github',
  'github-trending': 'github',
  claude: 'claude-color',
  'claude-code': 'claude-color',
  anthropic: 'anthropic',
  codex: 'openai',
  openai: 'openai',
  deepseek: 'deepseek-color',
  qwen: 'qwen-color',
  cursor: 'cursor',
  'google-ai': 'gemini-color',
  'gemini-cli': 'gemini-color',
  'github-copilot': 'githubcopilot',
  huggingface: 'huggingface-color',
  'aws-ml': 'aws-color',
  'ms-research': 'microsoft-color',
  nvidia: 'nvidia-color',
  kimi: 'kimi-color',
  dify: 'dify-color',
  ollama: 'ollama',
  langchain: 'langchain',
  deepmind: 'google-color',
};
function logo(id, name) {
  const file =
    images[id] ||
    (/^https:\/\/github.com\//.test(data.sources.find((s) => s.id === id)?.url) ? 'github' : '');
  if (file)
    return (
      '<img class="logo ' + (file.includes('color') ? '' : 'mono') + '" alt="" src="logos/' + file + '.svg">'
    );
  return (
    '<span class="letter" style="--tone:' +
    ((id.charCodeAt(0) * 13 + id.length * 21) % 360) +
    '">' +
    esc(name[0]) +
    '</span>'
  );
}
let saved = read('saved', {}),
  follows = new Set(read('follows', [])),
  seen = new Set(read('seen', []));
const previous = read('visit', null);
const firstVisit = Date.now();
const watch = createTracking();
document.querySelectorAll('header nav [data-icon]').forEach(a => a.insertAdjacentHTML('afterbegin', icon(a.dataset.icon, 20)));
store('visit', firstVisit);
const dark = read('dark', true);
function theme(mode) {
  document.documentElement.classList.toggle('dark', mode);
  $('theme').innerHTML = icon(mode ? 'sun' : 'moon', 20);
  $('theme').title = mode ? '切换到浅色' : '切换到深色';
  $('theme').setAttribute('aria-label', $('theme').title);
}
theme(dark);
$('theme').onclick = () => {
  const d = !document.documentElement.classList.contains('dark');
  store('dark', d);
  theme(d);
};
$('sources-link').innerHTML = icon('rss');
$('saved-link').innerHTML = icon('bookmark');
$('repo-link').innerHTML = icon('github');
$('lens').innerHTML = icon('search', 17);
function showSearch(open) {
  search.parentElement.hidden = !open;
  $('lens').setAttribute('aria-expanded', String(open));
  if (open) search.focus();
}
$('lens').onclick = () => {
  if (route === 'models' && detailId === 'cost') return jump('#models');
  if (route === 'models' && $('model-query')) {
    $('model-query').scrollIntoView({ block: 'center' });
    $('model-query').focus({ preventScroll: true });
  } else showSearch(search.parentElement.hidden);
};
let detailId = '',
  watchFilter = '',
  edition = '';
const PAGE = 30;
let route = 'home',
  cat = '全部',
  kind = '',
  view = 'all',
  person = '',
  filterOpen = false,
  displayed = [],
  pending = [],
  sort = '推荐',
  filter = '',
  limit = PAGE,
  busy = false,
  updating = false;
// Runs of one source that the reader chose to expand, keyed by the first hidden item.
const unfolded = new Set();
const expanded = new Set(), originals = new Set();
const sourceCount = () => data.sources.filter((s) => s.ok).length;
const isNew = (i) => time(i.firstSeenAt || i.publishedAt) > (previous || firstVisit) && !seen.has(i.id);
const isStream = () =>
  route === 'home' && !data.sources.some((s) => s.id === filter);
function find(id) {
  return data.items.find((i) => i.id === id) || saved[id] || displayed.find(entry => entry.key === id)?.item;
}
function bookmark(i) {
  const yes = !!saved[i.id];
  return (
    '<button class="iconbtn bookmark ' +
    (yes ? 'marked' : '') +
    '" aria-label="' +
    (yes ? '取消收藏' : '收藏') +
    '" title="' +
    (yes ? '取消收藏' : '收藏') +
    '" aria-pressed="' +
    yes +
    '" data-save="' +
    i.id +
    '">' +
    icon('bookmark', 18) +
    '</button>'
  );
}
function source(i) {
  return '<span class="source">' + logo(i.sourceId, i.sourceName) + esc(i.sourceName) + '</span>';
}
function follow(id) {
  const yes = follows.has(id);
  return (
    '<button class="follow ' +
    (yes ? 'on' : '') +
    '" data-follow="' +
    esc(id) +
    '" aria-pressed="' +
    yes +
    '">' +
    (yes ? '已关注' : '＋ 关注') +
    '</button>'
  );
}
// Match model names with or without a space or hyphen before their version.
const searchTerms = (text) => text.normalize('NFKC').toLowerCase().replace(/([a-z])[\s‐‑–-]+(?=\d)/g, '$1');
function related(i, q) {
  const t = [i.title, i.summary, i.originalTitle, i.sourceName, i.category, i.type, i.source, i.text, i.zh?.title, i.zh?.text, ...(i.tags || [])]
    .map(v => searchTerms(v || '')).join(' ');
  return searchTerms(q)
    .trim()
    .split(/\s+/)
    .every((part) => t.includes(part));
}
function tabs() {
  return (
    '<div class="tabs">' +
    categories
      .map(
        (c) => '<button data-cat="' + c + '" class="' + (c === cat ? 'active' : '') + '">' + c + '</button>',
      )
      .join('') +
    '</div>'
  );
}
function story(i) {
  const note = i.ai ? 'AI 编译' : i.curated ? '精选解读' : i.kind;
  return (
    '<article class="row clickable ' +
    (seen.has(i.id) ? 'read' : '') +
    '" data-id="' +
    i.id +
    '"><div class="meta">' +
    source(i) +
    '<span class="dot"></span><time>' +
    dated(i) +
    '</time><span class="type">' +
    esc(i.type || i.category) +
    '</span>' +
    (i.outlets > 1 ? '<span class="outlets" title="多家来源报道了同一件事">' + i.outlets + ' 家报道</span>' : '') +
    (isNew(i) ? '<span class="new">新</span>' : '') +
    bookmark(i) +
    '</div>' +
    '<h3><button class="story">' +
    esc(headline(i)) +
    '</button></h3>' +
    (hasSummary(i) ? '<p>' + esc(listed(i)) + '</p>' : '') +
    (i.why && worthy(i) ? '<p class="why"><b>为什么值得看</b>' + esc(i.why) + '</p>' : '') +
    '<div class="details"><span class="note">' +
    esc(note) +
    '</span>' +
    '<a class="original" target="_blank" rel="noopener noreferrer" href="' +
    esc(i.url) +
    '">原文' +
    icon('external', 15) +
    '</a></div></article>'
  );
}
function list() {
  const query = search.value.trim();
  let items =
    route === 'saved'
      ? Object.keys(saved).reverse().map(find)
      : data.items.slice();
  if (query) items = items.filter((i) => related(i, query));
  if (kind) items = items.filter((i) => i.type === kind);
  if (filter === 'new') items = items.filter(isNew);
  else if (filter) items = items.filter((i) => i.sourceId === filter);
  if (sort === '最新') items.sort((a, b) => time(b.publishedAt) - time(a.publishedAt));
  else if (route !== 'saved') items.sort((a, b) => (b.worth ?? 1) - (a.worth ?? 1) || b.score - a.score);
  return items;
}
// arXiv's three category feeds arrive as one batch.
const family = (i) => (i.sourceId.startsWith('arxiv-') ? 'arxiv' : i.sourceId);
// A source that publishes in bursts keeps two rows. The rest of the run waits behind one line.
function folded(items) {
  if (route === 'saved' || data.sources.some((s) => s.id === filter)) return items.map((item) => ({ item }));
  const rows = [];
  for (let start = 0, end; start < items.length; start = end) {
    end = start + 1;
    while (end < items.length && family(items[end]) === family(items[start])) end++;
    const run = items.slice(start, end);
    const open = run.length < 4 || unfolded.has(run[2].id);
    for (const item of open ? run : run.slice(0, 2)) rows.push({ item });
    if (!open) rows.push({ rest: run.slice(2) });
  }
  return rows;
}
// Keep the ranked archive intact. Only reconcile stories shared by the two channels.
function storyUrl(value) {
  const url = new URL(value);
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|mc_cid|mc_eid|igshid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.host.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '') + url.search;
}
function timeline(stories, flashes, includeBackground = false) {
  const entries = [];
  // Prices, status changes and posts have event IDs. A shared product page isn't an event ID.
  const announcements = new Map();
  for (const item of flashes) {
    const at = time(item.updatedAt || item.publishedAt);
    const entry = { item, quick: true, key: 'flash:' + item.id + ':' + at, at, firstSeenAt: item.firstSeenAt };
    if (item.id !== item.url) {
      entries.push(entry);
      continue;
    }
    const key = 'link:' + storyUrl(item.url);
    const earlier = announcements.get(key);
    if (!earlier || time(entry.firstSeenAt) < time(earlier.firstSeenAt)) {
      announcements.set(key, { ...entry, key });
    }
  }
  for (const item of includeBackground ? stories : news(stories)) {
    const entry = { item, key: item.id, at: time(item.publishedAt), firstSeenAt: item.firstSeenAt };
    if (announcements.size) {
      for (const { url } of item.sources) {
        const key = 'link:' + storyUrl(url);
        const match = announcements.get(key);
        if (!match) continue;
        announcements.delete(key);
        // When an early flash becomes a full story, don't announce it a second time.
        (entry.aliases ??= []).push(key);
        if (!entry.firstSeenAt || time(match.firstSeenAt) < time(entry.firstSeenAt)) entry.firstSeenAt = match.firstSeenAt;
      }
    }
    entries.push(entry);
  }
  entries.push(...announcements.values());
  return entries.sort((a, b) => b.at - a.at || time(b.firstSeenAt) - time(a.firstSeenAt) || a.key.localeCompare(b.key));
}
const isFresh = entry => !seen.has(entry.key) &&
  Math.max(time(entry.firstSeenAt || entry.item.publishedAt) || 0, time(entry.item.updatedAt) || 0) > (previous || firstVisit);
function streamList() {
  const query = search.value.trim();
  // In a flash-only view, don't let a later report absorb the original announcement.
  const quickOnly = kind === '快讯' || flash.kinds.includes(kind);
  const stories = view === 'worth' ? data.items.filter(featured) : quickOnly ? [] : data.items;
  const flashes = view === 'worth' ? [] : flash.items;
  return timeline(stories, flashes, !!query).filter(entry => {
    const { item, quick } = entry;
    if (query && !related(item, query)) return false;
    if (filter === 'new' && !isFresh(entry)) return false;
    if (kind === '快讯') return quick;
    if (kind === '人物动态') return quick && item.source.startsWith('@') && (!person || person === item.source);
    return !kind || kind === (item.type || item.category);
  });
}
function streamFilters() {
  const types = [...new Set([
    ...(online && view !== 'worth' ? ['快讯', ...flash.kinds] : []),
    ...news(data.items).filter(i => view !== 'worth' || featured(i)).map(i => i.type || i.category).filter(Boolean),
  ])];
  const option = (field, value, label, active) =>
    '<button data-' + field + '="' + esc(value) + '" aria-pressed="' + (value === active) + '">' + esc(label) + '</button>';
  return '<div class="stream-filters" id="stream-filters"' + (filterOpen ? '' : ' hidden') + '>' +
    '<div role="group" aria-label="筛选资讯">' + option('scope', '', '全部', filter) +
    option('scope', 'new', '上次访问后新增', filter) + '<a class="wt-link" href="#daily">精选归档</a></div>' +
    (types.length ? '<div role="group" aria-label="筛选类型">' + option('kind', '', '全部类型', kind) +
      types.map(type => option('kind', type, type, kind)).join('') + '</div>' : '') +
    (kind === '人物动态' ? flash.peoplePicker(person) : '') +
    (online && view !== 'worth' ? flash.about() : '') + '</div>';
}
function streamBar() {
  const tab = (key, label) => '<button data-view="' + key + '" aria-pressed="' + (view === key) + '">' + label + '</button>';
  return '<div class="stream-bar"><div class="stream-tabs" role="group" aria-label="资讯视图">' +
    tab('all', icon('activity', 18) + '实时') + tab('worth', icon('sparkle', 16) + '精选') + '</div>' +
    '<div class="stream-tools"><span id="stream-status" role="status"></span>' +
    (online && view === 'all' ? '<button data-quick aria-label="只看快讯" aria-pressed="' +
      (kind === '快讯') + '"><span>只看</span>快讯</button>' : '') +
    '<button class="stream-filter" data-filters aria-label="筛选资讯" aria-controls="stream-filters" aria-expanded="' +
    filterOpen + '" title="筛选资讯">' + icon('filter', 18) + '<span>筛选</span></button>' +
    (online ? '<button class="stream-refresh" data-update aria-label="刷新资讯">' + icon('refresh', 16) +
      '<span>刷新</span></button>' : '') +
    '</div><button id="incoming" aria-live="polite" hidden></button></div>';
}
function streamStory(i) {
  const summary = hasSummary(i) && listed(i);
  const pick = featured(i);
  const reading = picked.get(i.id);
  return '<h2><button class="story">' + (pick ? '<span class="fl-type">精选</span>' : '') + esc(headline(i)) + '</button></h2>' +
    (summary && summary !== headline(i) ? '<p class="stream-summary">' + esc(summary) + '</p>' : '') +
    '<div class="stream-meta">' + source(i) +
    (i.type || i.category ? '<span>' + esc(i.type || i.category) + '</span>' : '') +
    (i.outlets > 1 ? '<span>' + esc(i.outlets) + ' 家报道</span>' : '') +
    (reading?.page ? '<a class="wt-link" href="read/' + esc(i.id) + '.html">查看解读</a>' : '') +
    '<div class="stream-links"><a target="_blank" rel="noopener noreferrer" href="' + esc(i.url) + '">原文' +
    icon('external', 14) + '</a>' + bookmark(i) + '</div></div>';
}
function streamRow(entry, index) {
  const { item, quick, at, key } = entry;
  const dateOnly = !item.updatedAt && (item.dateOnly || item.publishedAt.length === 10);
  const clock = dateOnly ? '当日' : cn(at).slice(11, 16);
  const when = dateOnly ? '仅提供发布日期' : item.updatedAt ? '状态更新' : item.observed ? '观测时间' : '发布时间';
  return '<article class="stream-row clickable' + (seen.has(key) ? ' read' : '') + '" ' +
    (quick ? 'data-fl-index="' + index : 'data-id="' + item.id) + '">' +
    '<time datetime="' + esc(item.updatedAt || item.publishedAt) + '" title="' + when + '（北京）">' + clock +
    (isFresh(entry) ? '<small>新</small>' : '') + '</time><div class="stream-copy">' +
    (quick ? flash.row(item, index, expanded.has(key), originals.has(key)) : streamStory(item)) + '</div></article>';
}
function streamDay(d) {
  const now = Date.now();
  const relative = d === day(now) ? '今天' : d === day(now - DAY) ? '昨天' : '';
  const weekday = '星期' + '日一二三四五六'[new Date(d).getUTCDay()];
  return '<h2 class="stream-day">' + (relative ? '<strong>' + relative + '</strong>' : '') +
    date(time(d)) + '　' + weekday + '</h2>';
}
function streamEmpty() {
  const title = kind === '快讯' && !flash.items.length ? flash.status() :
    filter === 'new' ? '上次访问后暂无新情报' : search.value.trim() || kind ? '没有匹配的情报' :
    view === 'worth' ? '暂无精选' : '暂无情报';
  return '<div class="empty"><h3>' + title + '</h3>' +
    (filter || kind || search.value.trim() ? '<button class="pill" data-clear>清空筛选</button>' :
      view !== 'all' ? '<button class="pill" data-view="all">查看实时情报</button>' : '') + '</div>';
}
function stream(keep) {
  if (!keep) {
    displayed = streamList();
    pending = [];
  }
  let lastDay = '';
  const rows = displayed.slice(0, limit).map((entry, index) => {
    const d = day(entry.at);
    const heading = lastDay === d ? '' : streamDay(d);
    lastDay = d;
    return heading + streamRow(entry, index);
  });
  const active = [search.value.trim(), filter === 'new' ? '上次访问后新增' : '', person || kind].filter(Boolean);
  return '<section class="stream" aria-label="情报流">' + streamBar() + streamFilters() +
    (view === 'worth' ? '<div class="wt-archive">每日入选和高分情报，按发布时间排列 <a class="wt-link" href="#daily">按期回看 ' + icon('arrow', 14) + '</a></div>' : '') +
    (active.length && !filterOpen ? '<button class="stream-clear" data-clear>' + esc(active.join(' · ')) +
      icon('close', 14) + '</button>' : '') +
    (rows.length ? rows.join('') : streamEmpty()) +
    (limit < displayed.length ? '<button class="more" id="more">加载更多' + icon('down', 16) + '</button>' : '') +
    '</section>';
}
function fold(rest) {
  const [i] = rest;
  return (
    '<button class="fold" data-unfold="' +
    i.id +
    '">' +
    logo(i.sourceId, i.sourceName) +
    '<span>' +
    esc(family(i) === 'arxiv' ? 'arXiv' : i.sourceName) +
    ' 还有 ' +
    rest.length +
    ' 条</span><b>展开' +
    icon('down', 14) +
    '</b></button>'
  );
}
function kindTabs() {
  const chip = (k, label) =>
    '<button data-kind="' + k + '" class="' + (k === kind ? 'active' : '') + '">' + label + '</button>';
  return (
    '<div class="tabs">' +
    chip('', '全部') +
    kinds
      .filter((k) => k === kind || data.items.some((i) => i.type === k))
      .map((k) => chip(k, k))
      .join('') +
    '</div>'
  );
}
function feed() {
  const all = list();
  const rows = folded(all);
  const shown = rows.slice(0, limit);
  const opt = route === 'saved' ? ['收藏时间', '最新'] : ['推荐', '最新'];
  const title = route === 'saved' ? '我的收藏' : search.value.trim() ? '搜索结果' : '来源资讯';
  const newCount = data.items.filter(isNew).length;
  const opts = [
    ['', '全部来源'],
    ['new', '上次访问后新增 ' + newCount + ' 条'],
  ];
  const extra = data.sources.find((s) => s.id === filter);
  if (extra) opts.push([extra.id, extra.name]);
  const controls =
    '<label class="select">' +
    icon('filter', 16) +
    '<select id="filter" aria-label="筛选资讯">' +
    opts
      .map(
        ([id, name]) =>
          '<option value="' +
          esc(id) +
          '" ' +
          (id === filter ? 'selected' : '') +
          '>' +
          esc(name) +
          '</option>',
      )
      .join('') +
    '</select>' +
    icon('down', 13) +
    '</label>';
  const more =
    rows.length > limit
      ? '<button class="more" id="more">加载更多 ' + icon('down', 16) + '</button>'
      : '';
  let empty = '没有找到匹配的资讯',
    hint = '调整筛选条件或换个关键词。',
    link = '<button class="pill" data-clear>清空筛选</button>';
  if (route === 'saved' && !Object.keys(saved).length) {
    empty = '还没有收藏';
    hint = '点击资讯旁的书签，将内容保存在这台设备上。';
    link = '<a class="pill" href="#home">浏览资讯</a>';
  }
  const toggle =
    '<div class="order">' + opt.map((o, n) =>
      '<button data-sort="' + o + '" class="' + ((sort === '最新') === !!n ? 'active' : '') + '">' + o + '</button>',
    ).join('') + '</div>';
  const line = row => row.rest ? fold(row.rest) : story(row.item);
  return (
    '<div class="feed"><div class="listhead"><h2>' + title + '</h2>' +
    '<span class="total">' + all.length + ' 条</span>' + toggle +
    '</div><div class="filters">' +
    (route === 'saved' ? '<span></span>' : kindTabs()) +
    controls +
    '</div>' +
    (shown.length
      ? shown.map(line).join('') + more
      : '<div class="empty">' +
        icon('bookmark', 26) +
        '<h3>' +
        empty +
        '</h3><p>' +
        hint +
        '</p>' +
        link +
        '</div>') +
    '</div>'
  );
}
function status() {
  const ok = sourceCount();
  const mode = live ? '本机服务 · 约 30 分钟' : mirror ? 'GitHub Pages · 约 30 分钟' : '离线快照';
  return (
    '<section class="panel collection"><h2>' +
    icon('rss', 18) +
    '采集状态</h2><p><span>更新方式</span><strong>' +
    mode +
    '</strong></p><p><span>成功来源</span><strong>' +
    ok +
    ' / ' +
    data.sources.length +
    '</strong></p><p><span>本轮采集</span><strong>' +
    (data.received ?? 0) +
    ' 条</strong></p><p><span>最近成功</span><strong>' +
    stamp(data.lastSuccess) +
    '</strong></p><a href="#sources">查看全部信息源 ' +
    icon('arrow', 15) +
    '</a></section>'
  );
}
function sources() {
  const ok = sourceCount();
  const subset = data.sources.filter((i) => cat === '全部' || i.category === cat)
    .sort((a, b) => Number(follows.has(b.id)) - Number(follows.has(a.id)));
  const inf = live
    ? '本机服务运行期间约每 30 分钟采集一次。'
    : mirror
      ? 'GitHub Actions 约每 30 分钟采集一次，完成后发布到 GitHub Pages，排队时可能延迟。页面打开时约每 5 分钟检查新版本。'
      : '当前为本地快照，运行启动脚本可持续更新。';
  return (
    '<div class="sectiontitle"><h1>信息源</h1>' +
    (online
      ? '<button class="pill" data-update ' +
        (busy ? 'disabled' : '') +
        '>' +
        icon('refresh', 15) +
        (live ? (busy ? '采集中…' : '立即采集') : busy ? '检查中…' : '检查更新') +
        '</button>'
      : '') +
    '</div><p class="intro">' +
    inf +
    (newsFailed ? '暂时无法读取最新版本，当前保留上次数据。' : '') +
    '最近成功采集于 ' +
    stamp(data.lastSuccess) +
    '。最近一次检查于 ' +
    stamp(data.lastAttempt) +
    '，' +
    ok +
    ' / ' +
    data.sources.length +
    ' 个来源成功响应。采集失败时保留历史内容。已关注的来源排在前面。' +
    (/^[a-f0-9]{40}$/.test(data.sourceRevision) ? '发布版本 ' + data.sourceRevision.slice(0, 8) : '') +
    '</p>' +
    tabs() +
    '<div class="sources">' +
    subset
      .map(
        (s) =>
          '<article class="sourceitem"><div class="meta">' +
          source({ sourceId: s.id, sourceName: s.name }) +
          follow(s.id) +
          '</div><p class="muted">' +
          esc(s.category) +
          ' · ' +
          esc(s.kind) +
          '</p><div class="meta"><span class="health ' +
          (s.ok ? '' : 'error') +
          '">' +
          (s.ok ? '已连接 · ' + s.count + ' 条' : esc(s.error || '尚未检查')) +
          '</span><a class="original" href="' +
          esc(s.url) +
          '" target="_blank" rel="noopener noreferrer">官网' +
          icon('external', 15) +
          '</a></div><button class="timeline" data-source="' +
          s.id +
          '">查看更新记录 ' +
          icon('arrow', 15) +
          '</button></article>',
      )
      .join('') +
    '</div>'
  );
}
function refreshAge() {
  showFreshness($('freshness'), data.lastSuccess);
}
function screen(keepStream = false) {
  refreshAge();
  const current = ({ topic: 'labs', daily: 'home', trending: 'models', sources: 'me', saved: 'me' })[route] || route;
  watch.badge();
  document.querySelectorAll('header nav a').forEach((a) => {
    const on = a.hash === '#' + current;
    a.classList.toggle('current', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const prompt = route === 'models' ? '搜索模型、厂商' : '搜索资讯、产品';
  search.placeholder = prompt + '…';
  search.setAttribute('aria-label', prompt);
  const calculator = route === 'models' && detailId === 'cost';
  const opened = [...root.querySelectorAll('details[open][data-pick]')].map(el => el.dataset.pick);
  const sourceInfo = root.querySelector('.fl-info[open]');
  const managing = root.querySelector('.wt-manage[open]');
  root.innerHTML =
    (route === 'models' && watch.boards() + (calculator ? pricing.render() :
      modelBoards.render(data.models, detailId, search.value, data.items))) ||
    (route === 'tracking' && watch.tracking(detailId, watchFilter)) ||
    (route === 'me' && watch.me()) ||
    (route === 'labs' && watch.directory()) ||
    (route === 'topic' && watch.topic(detailId, edition)) ||
    (route === 'daily'
      ? reports.daily()
      : route === 'trending'
        ? watch.boards() + reports.trending()
        : route === 'sources'
          ? sources()
          : isStream() ? stream(keepStream) : '<div class="layout">' + feed() + '<aside>' + status() + '</aside></div>');
  refreshBar();
  if (sourceInfo) root.querySelector('.fl-info')?.setAttribute('open', '');
  if (managing) root.querySelector('.wt-manage')?.setAttribute('open', '');
  root.querySelectorAll('details[data-pick]').forEach(el => { el.open = opened.includes(el.dataset.pick); });
  radar.paint(root);
  if (calculator) pricing.setup(root);
  const tab = root.querySelector('.tabs .active');
  if (tab)
    tab.parentElement.scrollLeft = Math.max(
      0,
      tab.getBoundingClientRect().right - tab.parentElement.getBoundingClientRect().right + 16,
    );
  const sel = $('filter');
  if (sel)
    sel.style.width = Math.min(155, Math.max(53, sel.options[sel.selectedIndex].text.length * 13 + 5)) + 'px';
}
function detail(i) {
  if (!i) return;
  watch.remember(i);
  markRead(i.id, root.querySelector('article[data-id="' + i.id + '"]'));
  const others = data.items
    .filter((j) => j.id !== i.id && j.sourceId === i.sourceId)
    .sort((a, b) => time(b.publishedAt) - time(a.publishedAt))
    .slice(0, 4);
  const article = data.daily?.some(issue => issue.stories?.some(s => s.id === i.id && s.page));
  if (reader.contains($('toast'))) document.body.append($('toast'));
  reader.innerHTML =
    '<div class="readerbar">' +
    source(i) +
    '<button class="wt-link" data-copy-link="' + esc(article ? 'read/' + i.id + '.html' : i.url) + '">' +
      (article ? '复制解读链接' : '复制原文链接') + '</button>' +
    bookmark(i) +
    '<button class="iconbtn" aria-label="关闭" data-close>' +
    icon('close', 20) +
    '</button></div><div class="bodycopy">' +
    '<div class="meta">' +
    esc(i.category) +
    ' · ' +
    esc(i.kind) +
    ' · ' +
    esc(
      i.publishedAt.length === 10 ? i.publishedAt : cn(time(i.publishedAt)).slice(0, 16).replace('T', ' '),
    ) +
    (i.version && !i.curated ? ' 更新' : '') +
    '</div>' +
    '<h2 id="article-title">' +
    esc(headline(i)) +
    '</h2>' +
    (headline(i) !== i.title ? '<p class="meta">' + esc(i.title) + '</p>' : '') +
    '<div class="keywords">' +
    i.tags.map((t) => '<button data-topic="' + esc(t) + '"># ' + esc(t) + '</button>').join('') +
    '</div>' +
    (hasSummary(i)
      ? '<h3>' +
        (i.ai ? '发生了什么' : i.curated ? '发生了什么' : release(i) ? '更新内容' : '原文摘录') +
        '</h3><p>' +
        esc(listed(i)) +
        '</p>' +
        (listed(i) !== i.summary
          ? '<details><summary>查看原始更新说明</summary><p>' + esc(i.summary) + '</p></details>'
          : '')
      : '<p>此来源没有提供可用摘要，详情请查看原文。</p>') +
    (i.why && worthy(i) ? '<div class="take"><h3>为什么值得看</h3><p>' + esc(i.why) + '</p></div>' : '') +
    (i.impact
      ? '<div class="take"><h3>对开发者的影响</h3><p>' +
        esc(i.impact) +
        '</p><h3>建议尝试</h3><p>' +
        esc(i.action) +
        '</p></div>'
      : '') +
    (i.ai
      ? '<details><summary>查看原文标题与摘录</summary><p>' +
        esc(i.originalTitle) +
        '<br>' +
        esc(i.originalSummary) +
        '</p></details>'
      : '') +
    '<h3>' + (i.sources.length > 1 ? i.sources.length + ' 处来源' : '原始来源') + '</h3>' +
    i.sources
      .map(
        (s) =>
          '<a class="ref" href="' +
          esc(s.url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(s.sourceName) +
          ' · ' +
          esc(new URL(s.url).hostname) +
          icon('external', 17) +
          '</a>',
      )
      .join('') +
    (others.length
      ? '<h3>同一来源的其他更新</h3>' +
        others
          .map(
            (j) =>
              '<button class="related" data-id="' +
              j.id +
              '"><span>' +
              date(time(j.publishedAt)) +
              '</span>' +
              esc(j.title) +
              '</button>',
          )
          .join('')
      : '') +
    '</div>';
  if (!reader.open) reader.showModal();
  reader.scrollTop = 0;
  reader.querySelector('[data-close]').focus({ preventScroll: true });
}
function markRead(key, article) {
  seen.add(key);
  store('seen', [...seen].slice(-5000));
  article?.classList.add('read');
  article?.querySelector('time small')?.remove();
}
function reset() {
  view = 'all';
  person = '';
  filterOpen = false;
  cat = '全部';
  kind = '';
  sort = '推荐';
  filter = '';
  limit = PAGE;
  unfolded.clear();
}
function jump(hash) {
  if (reader.open) reader.close();
  // Some file: readers block History API writes. A fragment change still fires hashchange.
  if (location.protocol === 'file:') {
    if (location.hash !== hash) location.hash = hash;
    else navigate();
    return;
  }
  history.pushState(null, '', hash);
  navigate();
}
function navigate() {
  if (reader.open) reader.close();
  reset();
  let [section, param, days, extra] = location.hash.slice(1).split('/');
  // Legacy bookmarks for the former tools point to their model pages.
  if (section === 'labs' && (param === 'cost' || param === 'coding')) {
    location.replace(param === 'cost' ? '#models/cost' : '#models/code');
    return;
  }
  // The employment report moved from each edition to the career topic. Old links keep working.
  if (section === 'daily' && ['career', 'roles'].includes(days)) {
    location.replace('#topic/' + cognition.career + '/' + days + '/' + param);
    return;
  }
  let value = '';
  try {
    value = decodeURIComponent(param || '');
  } catch {}
  search.value = section === 'find' ? value : section === 'models' && route === 'models' && value !== 'cost' ? search.value : '';
  // Preserve entry points for the reading list, past editions and employment reports.
  route = ['home', 'sources', 'saved', 'daily', 'trending', 'models', 'labs', 'me', 'tracking'].includes(section)
    ? section
    : ['career', 'topic', 'insight', 'brief'].includes(section)
      ? 'topic'
      : 'home';
  detailId = route === 'topic' && !(section === 'topic' && cognition.topics().some(t => t.id === value))
    ? cognition.career : value;
  // Keep discovery open while adding multiple rules. On the next visit go to their feed.
  if (route === 'tracking' && !value) detailId = watch.count() ? 'mine' : 'discover';
  watchFilter = section === 'tracking' && detailId === 'mine' ? days || '' : '';
  showSearch(section === 'find');
  edition = /^\d{4}-\d\d-\d\d$/.test(extra || '') ? extra : '';
  reports.navigate(route, value);
  if (section === 'source' && data.sources.some((s) => s.id === value)) {
    filter = value;
    sort = '最新';
  }
  if (section === 'new') {
    filter = 'new';
    sort = '最新';
  }
  screen();
  void checkUpdates();
  if (section === 'tracking' && days === 'events' && $('events')) $('events').scrollIntoView();
  else if (section === 'topic' && /^[a-z]+$/.test(days || '') && $(days)) {
    // The research trail is collapsed until a link points into it.
    const trail = $(days).closest('details');
    if (trail) trail.open = true;
    $(days).scrollIntoView({ block: 'start' });
  } else window.scrollTo(0, 0);
}
window.addEventListener('hashchange', navigate);
document.addEventListener('click', (e) => {
  const target = e.target.closest('button,a,[data-id],[data-fl-index],.mb-scroll tbody tr:not(.mb-extra)');
  if (!target) {
    if (e.target === reader) {
      const r = reader.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        reader.close();
    }
    return;
  }
  if (target.tagName === 'A') {
    if (target.hash && target.getAttribute('href') === location.hash) navigate();
    return;
  }
  const d = target.dataset;
  if (watch.action(d)) return;
  if (d.copyLink) {
    const url = new URL(d.copyLink, location.href).href;
    if (!navigator.clipboard) toast('当前浏览器无法复制，请使用地址栏或原文链接');
    else navigator.clipboard.writeText(url).then(() => toast('链接已复制'), () => toast('浏览器未允许复制'));
    return;
  }
  if ('modelRow' in d) {
    const row = target.closest('tr');
    const detail = row.nextElementSibling;
    detail.hidden = !detail.hidden;
    target.setAttribute('aria-expanded', String(!detail.hidden));
    return;
  }
  if (target.tagName === 'TR') {
    target.querySelector('[data-model-row]').click();
    return;
  }
  if ('modelFilter' in d) {
    search.value = search.value === d.modelFilter ? '' : d.modelFilter;
    search.dispatchEvent(new Event('input'));
    return;
  }
  if (d.hours || d.projectName) {
    reports.observe(d);
    screen();
    root.querySelector(d.hours ? '[data-hours][aria-pressed=true]' : '[data-project-name][aria-pressed=true]')?.focus({ preventScroll: true });
    return;
  }
  if (d.projects) {
    reports.filter(d.projects);
    screen();
    root.querySelector('[data-projects="' + d.projects + '"]')?.focus({ preventScroll: true });
    return;
  }
  if ('close' in d) {
    reader.close();
    return;
  }
  if (d.save) {
    const i = find(d.save),
      adding = !saved[d.save];
    if (adding) saved[i.id] = i;
    else delete saved[i.id];
    if (!store('saved', saved)) toast('浏览器本地存储不可用，本次更改仅当前页面有效');
    else toast(adding ? '已添加到我的收藏' : '已取消收藏');
    document.querySelectorAll('[data-save="' + i.id + '"]').forEach((b) => (b.outerHTML = bookmark(i)));
    if (reader.open) reader.querySelector('[data-save]')?.focus({ preventScroll: true });
    if (route === 'saved') screen();
    return;
  }
  if (d.follow) {
    if (follows.has(d.follow)) follows.delete(d.follow);
    else follows.add(d.follow);
    const ok = store('follows', [...follows]);
    toast(
      !ok ? '关注仅当前页面有效' : follows.has(d.follow) ? '已关注，可在「我的」查看来源' : '已取消关注',
    );
    document
      .querySelectorAll('[data-follow="' + d.follow + '"]')
      .forEach((b) => (b.outerHTML = follow(d.follow)));
    return;
  }
  if (d.topic) return jump('#find/' + encodeURIComponent(d.topic));
  const post = target.closest('[data-fl-index]');
  if (post) {
    const index = Number(post.dataset.flIndex);
    const { key, item } = displayed[index];
    const language = 'flLanguage' in d;
    if (language) {
      if (originals.has(key)) originals.delete(key);
      else originals.add(key);
    }
    if (expanded.has(key) && !language) expanded.delete(key);
    else expanded.add(key);
    if (expanded.has(key)) watch.remember(item);
    markRead(key, post);
    post.querySelector('.stream-copy').innerHTML = flash.row(item, index, expanded.has(key), originals.has(key));
    post.querySelector(language ? '[data-fl-language]' : '[data-fl-row]').focus({ preventScroll: true });
    return;
  }
  if (target.id === 'incoming') {
    showLatest();
    return;
  }
  if ('filters' in d) {
    filterOpen = !filterOpen;
    screen(true);
    window.scrollTo(0, 0);
    root.querySelector('[data-filters]').focus({ preventScroll: true });
    return;
  }
  if (d.view) {
    reset();
    view = d.view;
    screen();
    window.scrollTo(0, 0);
    root.querySelector('[data-view][aria-pressed=true]').focus({ preventScroll: true });
    return;
  }
  if ('quick' in d) {
    kind = kind === '快讯' ? '' : '快讯';
    person = '';
    limit = PAGE;
    screen();
    window.scrollTo(0, 0);
    root.querySelector('[data-quick]').focus({ preventScroll: true });
    return;
  }
  if ('flTibo' in d || 'scope' in d || 'kind' in d) {
    if ('flTibo' in d) person = person === flash.tibo ? '' : flash.tibo;
    if ('scope' in d) filter = d.scope;
    if ('kind' in d) {
      kind = d.kind;
      person = '';
    }
    limit = PAGE;
    screen();
    root.querySelector('flTibo' in d ? '[data-fl-tibo]' : 'scope' in d ? '[data-scope][aria-pressed=true]' :
      '[data-kind][aria-pressed=true], [data-kind].active')?.focus({ preventScroll: true });
    return;
  }
  if (d.source) return jump('#source/' + encodeURIComponent(d.source));
  if ('update' in d) {
    void checkUpdates(true);
    return;
  }
  if ('clear' in d) {
    if (isStream() && !search.value.trim()) {
      filter = kind = person = '';
      limit = PAGE;
      screen();
    } else jump('#' + route);
    return;
  }
  if (d.cat) {
    cat = d.cat;
    limit = PAGE;
    screen();
    return;
  }
  if (d.unfold) {
    unfolded.add(d.unfold);
    screen();
    return;
  }
  if (d.sort) {
    sort = d.sort;
    limit = PAGE;
    unfolded.clear();
    screen();
    return;
  }
  if (target.id === 'more') {
    limit += PAGE;
    screen(true);
    return;
  }
  const article = target.closest('[data-id]');
  if (article) detail(find(article.dataset.id));
});
root.addEventListener('change', (e) => {
  if (e.target.id === 'career-edition') {
    jump('#topic/' + cognition.career + '/career' + (e.target.value ? '/' + e.target.value : ''));
    return;
  }
  if (e.target.id === 'edition' || e.target.id === 'observation') {
    jump('#' + route + (e.target.value ? '/' + encodeURIComponent(e.target.value) : ''));
    return;
  }
  if (e.target.id === 'projectSort' || e.target.id === 'projectLang') {
    reports.select(e.target.id, e.target.value);
    screen();
    $(e.target.id)?.focus({ preventScroll: true });
    return;
  }
  if (e.target.id === 'flash-account') {
    person = e.target.value;
    limit = PAGE;
    screen();
    $('flash-account').focus({ preventScroll: true });
    return;
  }
  if (e.target.id === 'filter') {
    filter = e.target.value;
    limit = PAGE;
    screen();
  }
  if (e.target.id === 'model-family') {
    search.value = e.target.value;
    screen();
    $('model-family')?.focus({ preventScroll: true });
  }
});
root.addEventListener('input', (event) => {
  if (event.target.id !== 'model-query') return;
  search.value = event.target.value;
  const current = root.querySelector('.mb-results');
  // Leave the field in place during IME composition.
  current.innerHTML = modelBoards.results(data.models, detailId, search.value, data.items);
  $('model-family').value = [...$('model-family').options].some(o => o.value === search.value) ? search.value : '';
});
search.addEventListener('input', () => {
  if (route === 'models') {
    screen();
    window.scrollTo(0, 0);
    return;
  }
  reset();
  if (route !== 'saved') route = 'home';
  const hash = route === 'saved' ? '#saved' : search.value ? '#find/' + encodeURIComponent(search.value) : '#home';
  try {
    history.replaceState(null, '', hash);
  } catch (error) {
    if (location.protocol !== 'file:' || error.name !== 'SecurityError') throw error;
    // Keep search usable in offline readers that forbid changing the URL.
  }
  screen();
  window.scrollTo(0, 0);
});
document.addEventListener('keydown', (e) => {
  if (reader.open) return;
  if (e.key === '/' && !e.target.matches('input, textarea, select')) {
    e.preventDefault();
    if (route === 'models') $('lens').click();
    else showSearch(true);
  }
  if (e.key === 'Escape' && document.activeElement === search) {
    search.value = '';
    search.dispatchEvent(new Event('input'));
    search.blur();
    showSearch(false);
  }
});
async function request(url, opt) {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000), ...opt });
  const result = await r.json();
  if (!r.ok) throw Object.assign(new Error(result.error || '更新失败'), { status: r.status });
  return result;
}
function validSnapshot(next) {
  const text = (s) => typeof s === 'string' && s.length > 0;
  const strings = (row, keys) => keys.every((key) => row[key] == null || typeof row[key] === 'string');
  const id = (s) => text(s) && /^[a-zA-Z0-9_-]+$/.test(s) && !(s in Object.prototype);
  const timestamp = (s) => text(s) && /^\d{4}-\d\d-\d\d(?:T|$)/.test(s) && Number.isFinite(time(s));
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  const link = (s) => {
    if (!text(s) || !/^https?:\/\//i.test(s)) return false;
    try {
      const u = new URL(s);
      return !u.username && !u.password;
    } catch {
      return false;
    }
  };
  const records = (a) => Array.isArray(a) && a.length > 0;
  return (
    timestamp(next?.lastAttempt) &&
    reports.valid(next) &&
    (!next.models || modelBoards.valid(next.models)) &&
    timestamp(next.lastSuccess) &&
    count(next.received) &&
    records(next.sources) &&
    next.sources.every(
      (s) =>
        id(s?.id) &&
        text(s.name) &&
        link(s.url) &&
        (!s.ok || count(s.count)) &&
        strings(s, ['category', 'kind', 'error']),
    ) &&
    records(next.items) &&
    next.items.every(
      (i) =>
        id(i?.id) &&
        id(i.sourceId) &&
        text(i.title) &&
        text(i.sourceName) &&
        timestamp(i.publishedAt) &&
        link(i.url) &&
        count(i.score) &&
        i.score <= 99 &&
        strings(i, [
          'category',
          'kind',
          'summary',
          'firstSeenAt',
          'originalTitle',
          'originalSummary',
          'impact',
          'action',
          'why',
          'type',
        ]) &&
        Array.isArray(i.tags) &&
        i.tags.every(text) &&
        records(i.sources) &&
        i.sources.every((s) => text(s?.sourceName) && link(s.url)),
    )
  );
}
let lastCheck = 0, lastFlash = 0, lastRead = 0;
function refreshBar() {
  if (route === 'tracking') {
    const refresh = root.querySelector('[data-update]');
    if (refresh) refresh.disabled = updating;
    const health = root.querySelector('[data-health]');
    if (health) {
      health.textContent = watch.health();
      health.classList.toggle('warning', online && !!flash.status());
    }
    return;
  }
  const status = $('stream-status');
  if (!status) return;
  const button = root.querySelector('[data-update]');
  if (button) {
    button.disabled = updating;
    button.querySelector('span').textContent = updating ? '刷新中' : '刷新';
  }
  const warning = newsFailed ? '资讯读取失败' :
    online && view !== 'worth' && lastFlash ? flash.status() : '';
  const label = !online ? '离线快照' : busy ? '常规资讯采集中' :
    warning || (lastRead ? cn(lastRead).slice(11, 16) + ' 已检查' : '检查中…');
  status.classList.toggle('warning', !!warning);
  if (status.textContent !== label) status.textContent = label;
  const incoming = $('incoming');
  incoming.hidden = !pending.length;
  const message = pending.length ? '↑  有 ' + pending.length + ' 条更新' : '';
  if (incoming.textContent !== message) incoming.textContent = message;
}
function showLatest() {
  // An older publication can reach the archive late, even beyond the first page.
  const index = pending[0] || 0;
  limit = Math.max(limit, PAGE * (1 + Math.floor(index / PAGE)));
  screen();
  if (index === 0) window.scrollTo(0, 0);
  else root.querySelectorAll('.stream-row')[index]?.scrollIntoView({ block: 'start' });
  root.querySelector('[data-update]')?.focus({ preventScroll: true });
}
function additions(before, after) {
  const keys = new Set();
  for (const entry of before) {
    keys.add(entry.key);
    entry.aliases?.forEach(key => keys.add(key));
  }
  const indices = [];
  after.forEach((entry, index) => {
    if (!keys.has(entry.key) && !entry.aliases?.some(key => keys.has(key))) indices.push(index);
  });
  return indices;
}
// Keep the rows being read in place until the reader accepts incoming items.
function syncReader(changed, initial, manual) {
  refreshAge();
  if (!isStream()) {
    if (changed || manual || route === 'sources') screen();
    else if (route === 'tracking') refreshBar();
    if (manual) toast(newsFailed ? '常规资讯读取失败，保留上次数据' :
      route === 'tracking' && flash.failed ? '快讯读取失败，保留上次数据' : busy ? '正在采集，可继续阅读' : '已检查最新资讯');
    return;
  }
  if (changed) pending = additions(displayed, streamList());
  const count = pending.length;
  const atTop = !window.scrollY && !root.querySelector('.fl-toggle[aria-expanded=true], details[open]');
  if (!reader.open) {
    if (manual && count) showLatest();
    else if (!displayed.length || (changed && atTop && (initial || !count))) screen();
  }
  refreshBar();
  if (manual) {
    const error = newsFailed && flash.failed ? '读取失败，保留上次数据' :
      newsFailed ? '常规资讯读取失败' : flash.failed ? '快讯读取失败' : '';
    const result = count ? '有 ' + count + ' 条更新' : busy ? '正在采集，可继续阅读' :
      error ? '' : (kind || filter || view !== 'all' ? '当前筛选下暂无更新' : '暂无新资讯');
    toast([result, error].filter(Boolean).join(' · '));
  }
}
// Research is published with the same build, so it is refreshed alongside the news snapshot.
async function checkCognition() {
  try {
    const next = await request('cognition.json', {
      mode: 'same-origin',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    if (!cognition.update(next)) return false;
    watch.observe();
    return ['topic', 'labs', 'tracking', 'me'].includes(route);
  } catch {
    return false;
  }
}
async function checkMirror(manual) {
  const next = await request('latest.json' + (manual ? '?t=' + Date.now() : ''), {
    mode: 'same-origin',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  // A CDN may briefly serve an older build than the initial snapshot.js.
  if (!validSnapshot(next) || time(next.lastAttempt) < time(data.lastAttempt) ||
      time(next.lastSuccess) < time(data.lastSuccess)) throw new Error();
  const changed = next.lastAttempt !== data.lastAttempt || JSON.stringify(next) !== JSON.stringify(data);
  if (changed) data = window.RADAR = next;
  void checkCognition().then(redraw => {
    if (redraw && !root.querySelector('details[open]')) screen();
  });
  return changed;
}
async function checkLocal(manual) {
  if (manual && !busy) {
    try {
      await request('api/refresh', { method: 'POST', headers: { 'X-Radar': '1' } });
    } catch (error) {
      // Within the collector's one-minute cooldown we can still read both snapshots.
      if (error.status !== 429) throw error;
    }
  }
  const state = await request('api/status');
  busy = state.busy;
  if (state.lastAttempt === data.lastAttempt) return false;
  const next = await request('api/news');
  if (!validSnapshot(next) || time(next.lastAttempt) < time(data.lastAttempt) ||
      time(next.lastSuccess) < time(data.lastSuccess)) throw new Error();
  data = window.RADAR = next;
  return true;
}
async function checkUpdates(manual = false) {
  if (!online || updating || document.hidden) return;
  const now = Date.now();
  // A cold local server can still be writing its first flash file.
  const flashInterval = live && !flash.items.length ? 15000 : 60000;
  const readFlash = (isStream() || route === 'tracking' || route === 'me' || watch.count()) &&
    (manual || now - lastFlash >= flashInterval);
  const initial = readFlash && !flash.items.length;
  const readNews = manual || now - lastCheck >= (mirror ? mirrorInterval : busy ? 2000 : 45000);
  if (!readFlash && !readNews) return;
  const wasBusy = busy;
  updating = true;
  refreshBar();
  if (readNews) lastCheck = now;
  if (readFlash) lastFlash = now;
  const [regular, quick] = await Promise.allSettled([
    readNews && (mirror ? checkMirror(manual) : checkLocal(manual)),
    readFlash && flash.refresh(manual),
  ]);
  updating = false;
  if (readNews) {
    newsFailed = regular.status === 'rejected';
    if (newsFailed) busy = false;
  }
  lastRead = Date.now();
  watch.observe();
  const quickChanged = (quick.value || (readFlash && flash.failed)) && (isStream() || ['tracking', 'me'].includes(route));
  syncReader(regular.value || quickChanged, initial && quick.value, manual);
  if (busy) setTimeout(() => void checkUpdates(), 2200);
  else if (wasBusy && !manual && (newsFailed || !regular.value || !sourceCount()))
    toast('本次采集未完成，保留上次数据');
}
reader.addEventListener('close', () => {
  if (reader.contains($('toast'))) {
    $('toast').classList.remove('show');
    document.body.append($('toast'));
  }
});
watch.observe();
navigate();
// Visible tabs check the fast channel every minute and the larger Pages snapshot every five.
function tick() {
  refreshAge();
  refreshBar();
  void checkUpdates();
}
setInterval(tick, 15000);
document.addEventListener('visibilitychange', tick);

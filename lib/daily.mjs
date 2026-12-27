// Editions use their publication date. The Beijing 08:00
// cut-off coincides with UTC midnight, independent of the runner's timezone.
import { createHash } from 'node:crypto';

const DAY = 86_400_000;
const dateOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);
const chinese = (text) => /\p{Script=Han}/u.test(text);
const uniqueSources = (rows) => new Set(rows.map((row) => row.sourceId)).size;

function excerpt(row) {
  // Omit changelog scaffolding and contributor signatures from release feeds.
  let text = (row.summary || '')
    .split(/\s+(?:Signed-off-by|Co-authored-by|Assisted-by|Attestations|Full Changelog):/i)[0]
    .replace(/^点击查看原文[>＞]*$/, '')
    .trim();
  if (row.version) {
    text = text
      .replace(/^(?:\d+\.\d+\.\d+ \(\d{4}-\d\d-\d\d\)\s*)?(?:Highlights|Features)\s+/i, '')
      .replace(/^Changelog for \S+\s+/i, '')
      .split(/\s+(?=(?:feat|fix|chore|ci|docs|refactor|api|test)(?:\([\w.-]+\))?:\s)/i)
      .filter((line) => !/^(?:chore|ci|docs|test)(?:\([\w.-]+\))?:/i.test(line))
      .slice(0, 2)
      .join(' · ');
  }
  const limit = chinese(text) ? 120 : 200;
  if (text.length <= limit) return text;
  const part = [...text].slice(0, limit - 1).join('');
  const end = Math.max(part.lastIndexOf('。'), part.lastIndexOf('. '), part.lastIndexOf('！'));
  if (end >= 30) return part.slice(0, end + 1);
  return part.replace(/\s+\S{1,22}$/u, '').replace(/[\s,，、。]+$/u, '') + '…';
}

function story(row) {
  const { id, category, title, url, sourceId, sourceName, publishedAt } = row;
  const release =
    row.version &&
    title.match(/^([\w. -]+?)(?: Release)?(?: |@|==)(v?\d+\.\d+\.\d+)(?: \(\d{4}-\d\d-\d\d\))?$/i);
  const summary = excerpt(row);
  return {
    id,
    category,
    sourceId,
    sourceName,
    url,
    ...(publishedAt ? { publishedAt } : {}),
    title: release ? release[1] + ' 发布 ' + release[2] : title,
    ...(row.impact ? { impact: row.impact } : {}),
    ...(row.why ? { why: row.why } : {}),
    ...(row.type ? { type: row.type } : {}),
    ...(row.outlets > 1 ? { outlets: row.outlets } : {}),
    ...(row.originalTitle ? { originalTitle: row.originalTitle, originalSummary: row.originalSummary || '' } : {}),
    summary: summary === title ? '' : summary,
  };
}

// The parts of an edition, in reading order, each the top of one ranking.
export const SECTIONS = ['行业热榜', 'GitHub 热榜', '模型与工程实践'];
const BOARDS = ['hot', 'github', 'craft'];
const QUOTA = 5;
const routine = (r) => /^(?:chore|bump|docs|ci)(?:\(|:)|^llama\.cpp b\d+\b/i.test(r.title);

// Without an editor's verdict the site's own relevance score orders the day.
function fallback(rows) {
  const ranked = rows
    .filter((r) => !routine(r))
    .map((row) => ({
      row,
      weight:
        (row.score || 0) + (row.curated ? 8 : 0) + (chinese(row.title) ? 5 : 0) + (row.summary ? 3 : 0),
    }))
    .sort((a, b) => b.weight - a.weight);
  const stories = [];
  const sources = new Map();
  for (const { row } of ranked) {
    const count = sources.get(row.sourceId) || 0;
    // A short issue on a quiet day reads better than one outlet filling it.
    if (count >= 2 || (count && row.version)) continue;
    stories.push(story(row));
    sources.set(row.sourceId, count + 1);
    if (stories.length === 8) break;
  }
  return { stories, releases: [] };
}

const isRelease = (r) => Boolean(r.version) && !r.curated;

// What the editor found worth reading, weightiest first.
function worthy(rows) {
  // The editor's verdict leads. Several outlets covering one event is a sign of weight.
  const weight = (r) =>
    r.worth * 30 + Math.min(3, (r.outlets || 1) - 1) * 8 + (r.curated ? 10 : 0) + (r.score || 0) / 5;
  return rows.filter((r) => r.worth >= 2 && !routine(r)).sort((a, b) => weight(b) - weight(a));
}

// Today's AI projects on the GitHub daily chart come first. Ones an earlier edition listed,
// and then other projects, only fill what is left.
function repositories(chart, told) {
  const rows = (chart?.items || []).map((repo) => ({
    id: createHash('sha256').update(repo.url).digest('hex').slice(0, 18),
    category: '开源项目',
    type: '开源',
    sourceId: 'github-trending',
    sourceName: 'GitHub Trending',
    url: repo.url,
    title: repo.name,
    summary: repo.description,
    heatLabel: '今日 +' + repo.todayStars.toLocaleString('en-US') + ' 星',
    ai: repo.ai,
  }));
  const order = (r) => (told.has(r.id) ? 2 : 0) + (r.ai ? 0 : 1);
  return rows
    .sort((a, b) => order(a) - order(b))
    .slice(0, BOARD_SIZE)
    .map(({ ai, ...row }) => row);
}

// The rankings an edition is cut from. News looks back two days and skips what an earlier
// edition already told. Each carries spares for pages that cannot be read.
const BOARD_SIZE = 10;
const CRAFT = ['模型', '实践', '发布'];
const recent = (items, cutoff) =>
  items.filter((r) => {
    const at = Date.parse(r.publishedAt);
    return !r.background && !routine(r) && !isRelease(r) && at < cutoff && at >= cutoff - 2 * DAY;
  });
const top = (list, perSource) => {
  const count = new Map();
  const result = [];
  for (const r of list) {
    const n = count.get(r.sourceId) || 0;
    if (n >= perSource) continue;
    count.set(r.sourceId, n + 1);
    result.push({ ...story(r), ...(r.heatLabel ? { heatLabel: r.heatLabel } : {}), worth: r.worth });
    if (result.length === BOARD_SIZE) break;
  }
  return result;
};

// The hot ranking is the last 24 hours up to now, by heat alone: what the community lists say
// plus how many outlets cover it. Nothing quiet fills it up. A verdict of 0 means the editor found
// it of no use to someone building with AI, so however loud it stays off.
const HOT = 0.2;
const heat = (r) => (r.hot || 0) + ((r.outlets || 1) - 1) * 0.4;
function hotBoard(items, until, told) {
  const rows = items.filter((r) => {
    // A story is current while a list is still picking it up.
    const at = Date.parse(r.hotAt > r.publishedAt ? r.hotAt : r.publishedAt);
    return !r.background && !routine(r) && !isRelease(r) && !told.has(r.id) && r.sourceId !== 'github-new'
      && at <= until && at >= until - DAY && r.worth >= 1 && heat(r) >= HOT;
  });
  return top(rows.sort((a, b) => heat(b) - heat(a) || b.worth - a.worth), 2);
}

const toldBy = (issues) => new Set(issues.flatMap((issue) => [...issue.stories, ...(issue.earlier || [])].map((s) => s.id)));

export function boardsOf(items, cutoff, previous = [], chart = null, until = cutoff) {
  const told = toldBy(previous);
  const hot = hotBoard(items, until, told);
  // New repositories have the GitHub ranking to themselves.
  const rows = recent(items, cutoff).filter((r) => !told.has(r.id) && r.sourceId !== 'github-new');
  const github = repositories(chart, told);
  const taken = new Set(hot.slice(0, QUOTA).map((s) => s.id));
  const listed = new Set(github.slice(0, QUOTA).map((s) => s.url));
  const engineering = worthy(rows).filter((r) => CRAFT.includes(r.type) && !taken.has(r.id) && !listed.has(r.url));
  // A third story from one source is better than a part that comes up short.
  let craft = top(engineering, 2);
  if (craft.length < QUOTA) craft = top(engineering, 3);
  return { hot, github, craft };
}

// The hot part of the current edition moves with the day. The other parts stay as published.
// What leaves it is remembered, so its page stays up and it is not told again.
function refreshHot(issue, items, previous, now) {
  if (!issue.boards || !SECTIONS.includes(issue.stories[0]?.section)) return issue;
  const others = issue.stories.filter((s) => s.section !== SECTIONS[0]);
  const skip = new Set(others.flatMap((s) => [s.id, s.url]));
  const board = hotBoard(
    items.filter((r) => !skip.has(r.id) && !skip.has(r.url)),
    now,
    toldBy(previous),
  );
  if (!board.length) return issue;
  const stories = [...board.slice(0, QUOTA).map((r) => inSection(r, SECTIONS[0])), ...others];
  const boards = { ...issue.boards, hot: board };
  const ids = (list) => list.map((s) => s.id).join();
  if (ids(stories) === ids(issue.stories)) return { ...issue, stories, boards };
  const now_ = new Set(stories.map((s) => s.id));
  const gone = [...(issue.earlier || []), ...issue.stories].filter((s) => !now_.has(s.id));
  const { analysis, ...rest } = issue;
  // A guide that cites a story which has left is written again.
  const cited = analysis && gone.some((s) => JSON.stringify(analysis).includes(s.id));
  return {
    ...rest,
    ...(analysis && !cited ? { analysis } : {}),
    stories,
    boards,
    earlier: [...new Map(gone.map((s) => [s.id, s])).values()].slice(-40),
    hotAt: new Date(now).toISOString(),
    headline: stories[0].title,
    overview: overview([], stories),
  };
}

const inSection = ({ worth, ...row }, section) => ({ ...row, section });

// Without an editor's verdict there are no rankings to cut an edition from.
function pick(rows, boards) {
  const open = rows.filter((r) => !r.background);
  if (!open.some((r) => Number.isInteger(r.worth))) return fallback(open);
  const used = new Set();
  const stories = BOARDS.flatMap((board, i) => {
    const part = boards[board].filter((r) => !used.has(r.url)).slice(0, QUOTA);
    for (const r of part) used.add(r.url);
    return part.map((r) => inSection(r, SECTIONS[i]));
  });
  return { stories, releases: [] };
}

function overview(rows, stories) {
  // An edited issue says what it holds, led by the top of the first ranking.
  if (stories[0].section) {
    const [first, ...others] = SECTIONS.map((name) => [name, stories.filter((s) => s.section === name)]).filter(
      ([, part]) => part.length,
    );
    const lead = first[1]
      .slice(0, 3)
      .map((s) => s.title.replace(/[。.！!？?]+$/u, ''))
      .join('；');
    const rest = others.map(([name, part]) => part.length + ' 条' + name);
    return first[0] + '：' + lead + '。' + (rest.length ? '另有 ' + rest.join('、') + '。' : '');
  }
  // Count evidence in this edition, not an inferred trend across the industry.
  const topics = ['Agent', '多模态', 'Gemini', 'Codex', 'Claude Code', 'DeepSeek', 'MCP', 'API', '成本'];
  const [main] = topics
    .map((tag) => ({ tag, rows: rows.filter((r) => r.tags?.includes(tag)) }))
    .filter((group) => uniqueSources(group.rows) > 1)
    .sort((a, b) => b.rows.length - a.rows.length);
  let intro;
  if (main) {
    const label = main.tag === 'Agent' ? '智能体' : main.tag;
    intro = `当天收录的资讯中，有 ${main.rows.length} 条涉及「${label}」，来自 ${uniqueSources(main.rows)} 个来源。`;
  } else {
    const [section, entries] = Object.entries(Object.groupBy(rows, (r) => r.category)).sort(
      (a, b) => b[1].length - a[1].length,
    )[0];
    intro = `「${section}」收录 ${entries.length} 条动态，来自 ${uniqueSources(entries)} 个信息源。`;
  }
  const highlights = stories
    .slice(1)
    .filter((s) => s.category !== stories[0].category && chinese(s.title) && s.title.length <= 55);
  const angles = highlights.filter((s) => !/ 发布 v?\d+\.\d+\.\d+$/i.test(s.title));
  const teasers = (angles.length ? angles.slice(0, 2) : highlights.slice(0, 1)).map((s) =>
    s.title.replace(/([^。！？])$/, '$1。'),
  );
  return [...teasers, intro].join('');
}

// A pick whose page cannot be turned into an article gives its place to the next one of its
// ranking. The others stay where they are. The hot list is never changed for this: what is being
// talked about stays on it, with a summary written from what can be had. Returns null when
// nothing can be changed.
export function replaceStories(issue, unwritable) {
  if (!issue?.boards || !issue.stories[0]?.section) return null;
  const stories = [...issue.stories];
  const replaced = new Set(issue.replaced || []);
  const taken = new Set(stories.flatMap((s) => [s.id, s.url]));
  let changed = false;
  stories.forEach((old, i) => {
    if (old.section === SECTIONS[0] || !unwritable(old.id)) return;
    const spares = issue.boards[BOARDS[SECTIONS.indexOf(old.section)]] || [];
    const next = spares.find((r) => !taken.has(r.id) && !taken.has(r.url) && !replaced.has(r.id));
    if (!next) return;
    stories[i] = inSection(next, old.section);
    taken.add(next.id).add(next.url);
    replaced.add(old.id);
    changed = true;
  });
  if (!changed) return null;
  // The career guide cites the stories it was written from, so it is written again.
  const { analysis: _, ...rest } = issue;
  return {
    ...rest,
    stories,
    replaced: [...replaced],
    headline: stories[0].title,
    overview: overview([], stories),
  };
}

// `chart` is the current GitHub daily chart. It says nothing about an earlier day, so only
// today's edition is given it.
export function updateDaily({ items, previous = [], now = Date.now(), chart = null }) {
  const latest = Math.floor(now / DAY);
  const issues = new Map(previous.map((issue) => [issue.date, issue]));
  // Today's edition, if it was laid out the old way, is picked again from the same news.
  const today = dateOf(latest);
  const outdated = issues.get(today)?.stories.some((s) => s.section && !SECTIONS.includes(s.section))
    ? issues.get(today)
    : null;
  if (outdated) issues.delete(today);
  // Start with the two days the editor has read, then catch up missed days without
  // changing a published issue.
  const oldest = [...issues.keys()].sort()[0];
  const first = oldest ? Math.max(latest - 29, Date.parse(oldest) / DAY) : latest - 1;
  const legacy = new Set(previous.filter(e => !e.cutoff).flatMap(e => e.stories.map(s => s.id)));
  const days = new Map();
  for (const item of items) {
    // Exact timestamps are half-open [08:00, 08:00). Date-only news waits for the next morning.
    const day = Math.floor(Date.parse(item.publishedAt) / DAY) + 1;
    if (legacy.has(item.id)) continue;
    if (!Number.isFinite(day) || day < first || day > latest || issues.has(dateOf(day))) continue;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(item);
  }
  // Oldest first, so that each edition knows what the ones before it told.
  for (const [day, rows] of [...days].sort(([a], [b]) => a - b)) {
    const date = dateOf(day);
    // Stories already found impossible to write up are not picked a second time.
    const dropped = new Set((date === today && outdated?.replaced) || []);
    const fresh = date === today && now - Date.parse(chart?.lastSuccess) < DAY ? chart : null;
    const earlier = [...issues.values()].filter((i) => i.date < date && Date.parse(i.date) >= (day - 3) * DAY);
    const cutoff = day * DAY;
    const boards = boardsOf(items.filter((r) => !dropped.has(r.id)), cutoff, earlier, fresh, date === today ? now : cutoff);
    boards.github = boards.github.filter((r) => !dropped.has(r.id));
    const { stories, releases } = pick(rows.filter((r) => !dropped.has(r.id)), boards);
    if (!stories.length) continue;
    // A ranked edition counts what its rankings were drawn from.
    const pool = stories[0].section ? [...recent(items, cutoff), ...boards.github] : rows;
    // What was gathered for the day, such as the job figures, stays with it.
    const { releases: _, analysis: __, ...kept } = (date === today && outdated) || {};
    issues.set(date, {
      ...kept,
      date,
      statsDate: dateOf(day - 1),
      cutoff: new Date(cutoff).toISOString(),
      generatedAt: new Date(now).toISOString(),
      headline: stories[0].title,
      overview: overview(rows, stories),
      total: pool.length,
      sourceCount: uniqueSources(pool),
      stories,
      ...(releases.length ? { releases } : {}),
      boards,
    });
  }
  if (outdated && !issues.has(today)) issues.set(today, outdated);
  if (issues.has(today)) {
    const before = [...issues.values()].filter((i) => i.date < today && Date.parse(i.date) >= (latest - 3) * DAY);
    issues.set(today, refreshHot(issues.get(today), items, before, now));
  }
  return [...issues.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
}

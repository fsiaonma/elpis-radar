// Only public scores and list prices. Never send prompts or credentials to a model.
import { parquetReadObjects } from 'hyparquet';
import { parse } from 'csv-parse/sync';

const sources = {
  overall: 'https://epoch.ai/data/eci_scores.csv',
  long: 'https://epoch.ai/data/processed_data_for_eci.csv',
  api: 'https://openrouter.ai/api/v1/models',
  writing: 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/resolve/main/text_style_control/latest-00000-of-00001.parquet',
};
const interval = 30 * 60_000;
const label = (value) => typeof value === 'string' && value.trim() && value.length <= 160 && !/[<>\x00-\x1f]/.test(value);
const numeric = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
const modelId = /^[a-z0-9][\w.-]*\/[a-z0-9][\w.-]*$/i;
const decimal = (value) => typeof value === 'string' && /^\d+(?:\.\d+)?(?:e-?\d+)?$/i.test(value)
  ? Number(value) : NaN;

export function epochRows(csv, key) {
  const rows = parse(csv, { bom: true, columns: true, skip_empty_lines: true });
  if (key === 'long') return rows
    .filter((r) => r.benchmark === 'MirrorCode' && label(r.Model) && numeric(decimal(r.performance), 1))
    .map((r) => ({ name: r.Model, long: Math.round(decimal(r.performance) * 1000) / 10 }));
  return rows
    .filter((r) => label(r.Model) && numeric(decimal(r.eci), 1000))
    .map((r) => ({
      name: r.Model,
      org: label(r.Organization) ? r.Organization : '',
      overall: Math.round(decimal(r.eci) * 100) / 100,
      ...(r.date?.match(/^\d{4}-\d\d-\d\d$/) && { released: r.date }),
    }));
}

export function catalogRows(json) {
  const rows = [];
  for (const m of JSON.parse(json).data) {
    // Keep standard text endpoints, excluding dynamic routers, aliases, batch and other variants.
    if (!label(m?.id) || !modelId.test(m.id) || m.id.startsWith('openrouter/') || !label(m.name) ||
        !m.architecture?.input_modalities?.includes('text') ||
        m.architecture?.output_modalities?.join() !== 'text') continue;
    const [provider] = m.id.split('/');
    const name = m.name.replace(/^[^:]+: /, '').trim();
    const org = m.name.includes(': ') ? m.name.split(': ')[0] : provider;
    const row = { name, org, id: m.id };
    if (Number.isSafeInteger(m.created) && m.created > 0 && m.created < 1e10) row.listed = m.created;
    const ui = m.benchmarks?.design_arena?.find((b) => b.arena === 'models' && b.category === 'website');
    if (numeric(ui?.elo, 5000)) row.ui = ui.elo;
    const code = m.benchmarks?.artificial_analysis?.coding_agent_index;
    if (numeric(code, 100)) row.code = code;
    const input = decimal(m.pricing?.prompt);
    const output = decimal(m.pricing?.completion);
    if (numeric(input, 1) && numeric(output, 1) && decimal(m.pricing.request ?? '0') === 0) {
      row.input = Number((input * 1e6).toFixed(8));
      row.output = Number((output * 1e6).toFixed(8));
      if (m.pricing.overrides?.length) row.variable = true;
    }
    rows.push(row);
  }
  return rows;
}

// Use the official rank, including the unrounded rating's tie-breaks.
export function writingResults(records) {
  const slice = records.filter((r) => r.category === 'creative_writing');
  const published = slice[0]?.leaderboard_publish_date;
  if (!/^\d{4}-\d\d-\d\d$/.test(published) || !Number.isFinite(Date.parse(published)))
    throw new Error('Missing writing leaderboard date');
  const rows = slice.map((r) => {
    if (r.leaderboard_publish_date !== published || !label(r.model_name) || !label(r.organization) ||
        !numeric(r.rating, 5000)) throw new Error('Invalid writing result');
    return { name: r.model_name, org: r.organization, writing: r.rating, writingRank: Number(r.rank) };
  }).sort((a, b) => a.writingRank - b.writingRank);
  if (rows.some((r, i) => r.writingRank !== i + 1)) throw new Error('Incomplete writing leaderboard');
  return { rows, published };
}

async function readSource(key, body) {
  if (key === 'writing') {
    const file = body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
    const records = await parquetReadObjects({
      file, columns: ['category', 'model_name', 'organization', 'rating', 'rank', 'leaderboard_publish_date'],
    });
    return writingResults(records);
  }
  const text = body.toString('utf8');
  return { rows: key === 'api' ? catalogRows(text) : epochRows(text, key) };
}

async function download(url, signal, fetchImpl) {
  const timeout = AbortSignal.timeout(20000);
  const res = await fetchImpl(url, {
    // Hugging Face serves versioned files from its download CDN.
    redirect: url === sources.writing ? 'follow' : 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error('Unavailable');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.byteLength;
    if (bytes > 8 * 1024 * 1024) throw new Error('Oversized');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Isolate failures, including an upstream silently dropping a benchmark field.
export async function updateModels({ previous = {}, now = Date.now(), signal, fetchImpl = fetch } = {}) {
  const next = { ...previous };
  await Promise.all(Object.entries(sources).map(async ([key, url]) => {
    const old = previous[key];
    if (Math.floor(Date.parse(old?.checked) / interval) >= Math.floor(now / interval)) return;
    const checked = new Date(now).toISOString();
    try {
      const body = await download(url, signal, fetchImpl);
      const result = await readSource(key, body);
      const { rows } = result;
      if (result.published && result.published < old?.published) throw new Error('Older leaderboard');
      const metrics = key === 'api' ? ['input', 'code', 'ui'] : [key];
      const count = (list, metric) => list.filter((r) => Number.isFinite(r[metric])).length;
      if (rows.length > 5000 || new Set(rows.map((r) => r.id || r.name)).size !== rows.length ||
          metrics.some((metric) => count(rows, metric) < Math.max(5, count(old?.rows || [], metric) / 2)))
        throw new Error('Incomplete');
      next[key] = { checked, updated: checked, ...result };
    } catch {
      signal?.throwIfAborted();
      next[key] = { ...old, checked, failed: true };
      console.warn('模型排行来源未完成更新，保留上次有效数据。', key);
    }
  }));
  return next;
}

// Match only unambiguous names from the same lab. Keep dates, decimal points,
// version suffixes and preview designations intact.
const labs = {
  'google deepmind': 'google', 'z.ai (zhipu ai)': 'z.ai', 'meta ai': 'meta', qwen: 'alibaba',
  zai: 'z.ai', moonshotai: 'moonshot', 'mistral ai': 'mistral', spacexsi: 'xai', 'xiaomi corp': 'xiaomi',
};
function identity({ org, name }) {
  const lab = org.toLowerCase();
  return (Object.hasOwn(labs, lab) ? labs[lab] : lab) + '/' + name.toLowerCase().replace(/[\s_-]/g, '');
}
function unique(rows) {
  const matches = new Map();
  for (const row of rows) {
    const key = identity(row);
    matches.set(key, matches.has(key) ? null : row);
  }
  return matches;
}

export function modelSnapshot(cache) {
  if (!cache) return null;
  const rows = (cache.overall?.rows || []).map((r) => ({ ...r }));
  const names = new Map(rows.map((r) => [r.name, r]));
  for (const r of cache.long?.rows || []) {
    const match = names.get(r.name);
    if (match) match.long = r.long;
    else rows.push({ ...r, org: '' });
  }
  const epoch = unique(rows);
  const api = cache.api?.rows || [];
  const catalog = unique(api);
  for (const r of api) {
    const match = catalog.get(identity(r)) && epoch.get(identity(r));
    if (match) Object.assign(match, r, { name: match.name, org: match.org });
    else rows.push({ ...r });
  }
  // Keep each Arena setting in the writing board. Cross-reference the highest
  // ranked matching setting on the other boards without duplicating their scores.
  const models = unique(rows);
  for (const result of cache.writing?.rows || []) {
    const base = result.name.replace(/ \((?:minimal|low|medium|high|xhigh|max|thinking)\)$/i, '');
    const match = models.get(identity(result)) || models.get(identity({ org: result.org, name: base }));
    if (match && match.writing == null) {
      match.writing = result.writing;
      match.writingRank = result.writingRank;
      match.writingName = result.name;
    } else rows.push({ ...result, writingOnly: true });
  }
  const status = {};
  for (const key of Object.keys(sources)) {
    const { updated, failed, published } = cache[key] || {};
    status[key] = { updated: updated || null, failed: !!failed, ...(published && { published }) };
  }
  return { status, rows };
}

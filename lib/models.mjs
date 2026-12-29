// Only public scores and list prices. Never send prompts or credentials to a model.
import { parse } from 'csv-parse/sync';

const sources = {
  overall: 'https://epoch.ai/data/eci_scores.csv',
  long: 'https://epoch.ai/data/processed_data_for_eci.csv',
  api: 'https://openrouter.ai/api/v1/models',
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

async function download(url, signal, fetchImpl) {
  const timeout = AbortSignal.timeout(20000);
  const res = await fetchImpl(url, { redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (!res.ok) throw new Error('Unavailable');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.byteLength;
    if (bytes > 8 * 1024 * 1024) throw new Error('Oversized');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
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
      const rows = key === 'api' ? catalogRows(body) : epochRows(body, key);
      const metrics = key === 'api' ? ['input', 'code', 'ui'] : [key];
      const count = (list, metric) => list.filter((r) => Number.isFinite(r[metric])).length;
      if (rows.length > 5000 || new Set(rows.map((r) => r.id || r.name)).size !== rows.length ||
          metrics.some((metric) => count(rows, metric) < Math.max(5, count(old?.rows || [], metric) / 2)))
        throw new Error('Incomplete');
      next[key] = { checked, updated: checked, rows };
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
  moonshotai: 'moonshot', 'mistral ai': 'mistral', spacexsi: 'xai', 'xiaomi corp': 'xiaomi',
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
  const status = {};
  for (const key of Object.keys(sources)) {
    const { updated, failed } = cache[key] || {};
    status[key] = { updated: updated || null, failed: !!failed };
  }
  return { status, rows };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { catalogRows, epochRows, modelSnapshot, updateModels, writingResults } from '../lib/models.mjs';

const view = vm.runInNewContext(readFileSync('public/models.js', 'utf8') + '\nmodelBoards;');
const entry = (i) => ({
  name: 'Example: Test ' + i,
  id: 'example/test-' + i,
  created: 1750000000 + i,
  architecture: { input_modalities: ['text'], output_modalities: ['text'] },
  pricing: { prompt: '0.000000015', completion: '0.0000025', overrides: [{}] },
  benchmarks: {
    design_arena: [{ arena: 'models', category: 'website', elo: 1200 + i }],
    artificial_analysis: { coding_agent_index: 40 + i },
  },
});
const catalog = (data) => catalogRows(JSON.stringify({ data }));

test('standard API prices use dollars per million, preserving zero and excluding aliases and dynamic prices', () => {
  const rows = catalog([
    entry(1), { ...entry(2), pricing: { prompt: '0', completion: '0' }, benchmarks: {} },
    { ...entry(3), pricing: { prompt: '-1', completion: '-1' } },
    { ...entry(4), pricing: { prompt: '', completion: '0' } },
    { ...entry(5), id: 'example/test-1:batch' }, { ...entry(6), id: '~example/latest' },
    { ...entry(7), id: 'openrouter/auto' }, { ...entry(8), name: '<script>' },
  ]);
  assert.equal(rows.length, 4);
  assert.equal(rows[0].input, 0.015);
  assert.equal(rows[0].output, 2.5);
  assert.equal(rows[0].variable, true);
  assert.equal(rows[0].ui, 1201);
  assert.equal(rows[0].code, 41);
  assert.equal(rows[1].input, 0);
  assert.equal(rows[1].ui, undefined);
  assert.equal(rows[2].input, undefined);
  assert.equal(rows[3].input, undefined);
});

test('join only unique lab and version matches, preserve independent measurements and unmatched entries', () => {
  const overall = epochRows('Model,Organization,eci,date\nTest-1,Example,140.35,2026-01-02\nTest-2,"Other, Inc",123,\nTest-3 Preview,Example,118,\nTest-4,Example,,', 'overall');
  const long = epochRows('Model,benchmark,performance\nTest-1,MirrorCode,0.71234\nTest-2,Another,1\nTest-3,MirrorCode,1.2', 'long');
  const board = modelSnapshot({
    overall: { rows: overall }, long: { rows: long }, api: { rows: catalog([entry(1), entry(2), entry(3)]) },
  });
  assert.ok(view.valid(board));
  assert.equal(board.rows.length, 5);
  assert.equal(board.rows[0].long, 71.2);
  assert.equal(board.rows[0].input, 0.015);
  assert.equal(board.rows[1].org, 'Other, Inc');
  assert.equal(board.rows[1].id, undefined);
  assert.equal(board.rows[2].id, undefined);
  assert.equal(overall[0].long, undefined);
  const ambiguous = modelSnapshot({ overall: { rows: overall }, api: { rows: [entry(1), entry(1)].map((m) => catalog([m])[0]) } });
  assert.equal(ambiguous.rows[0].id, undefined);
});

test('each source retries independently and bad payloads never reset the last observed time', async () => {
  const now = Date.parse('2026-01-01T12:00:00Z');
  const models = Array.from({ length: 6 }, (_, i) => entry(i));
  let calls = 0;
  const fetchImpl = async (url) => {
    calls++;
    if (url.includes('openrouter')) return new Response(JSON.stringify({ data: models }));
    if (url.includes('processed')) return new Response('Model,benchmark,performance\n' + models.map((m) => m.id + ',MirrorCode,0.6').join('\n'));
    return new Response('Model,Organization,eci\n' + models.map((m) => m.id + ',Example,120').join('\n'));
  };
  const before = await updateModels({ now, fetchImpl });
  await updateModels({ now: now + 1000, previous: before, fetchImpl });
  assert.equal(calls, 4);
  const failed = await updateModels({
    now: now + 1800000, previous: before, fetchImpl: async (url) => {
      if (url.includes('openrouter')) return new Response(JSON.stringify({ data: models.map((m) => ({ ...m, benchmarks: {} })) }));
      if (url.includes('processed')) return new Response('', { status: 503 });
      return fetchImpl(url);
    },
  });
  assert.ok(failed.long.failed && failed.api.failed);
  assert.equal(failed.api.updated, before.api.updated);
  assert.deepEqual(failed.long.rows, before.long.rows);
  assert.notEqual(failed.overall.updated, before.overall.updated);
  models.push(entry(7));
  const recovered = await updateModels({ previous: failed, now: now + 3600000, fetchImpl });
  assert.equal(recovered.api.rows.length, 7);
  assert.ok(!recovered.long.failed && !recovered.api.failed);
});

test('ties retain global ranks and missing scores are never ranked as zero', () => {
  const rows = [
    { name: 'A', code: 50 },
    { name: 'B', code: 50 },
    { name: 'C', code: 0 },
    { name: 'C Preview', listed: 1700000000 },
  ];
  assert.deepEqual(Array.from(view.ranked(rows, 'code').found, (r) => r.rank), [1, 1, 3]);
  const filtered = view.ranked(rows, 'code', 'C');
  assert.deepEqual(Array.from(filtered.found, (r) => r.rank), [3]);
  assert.equal(filtered.pending[0].name, 'C Preview');
  assert.equal(view.ranked(rows, 'newest').found[0].name, 'C Preview');
});

test('all six boards cap rows at 30, including after a family search', () => {
  const rows = Array.from({ length: 65 }, (_, i) => ({
    name: (i % 2 ? 'Alpha' : 'Beta') + i, overall: i, code: i, ui: i, writing: i, writingRank: 65 - i, long: i, listed: i + 1,
  }));
  for (const key of ['overall', 'ui', 'code', 'writing', 'long', 'newest']) {
    const { found } = view.ranked(rows, key);
    assert.equal(found.length, 30);
    assert.equal(found[0].name, 'Beta64');
    assert.equal(found.at(-1).rank, 30);
    const selected = view.ranked(rows, key, 'Alpha').found;
    assert.equal(selected.length, 30);
    assert.equal(selected[0].rank, 2);
  }
});

test('no standalone price tab or load-more control, with inline rates and a missing result explanation', () => {
  const ui = vm.runInNewContext(readFileSync('public/models.js', 'utf8') + '\nmodelBoards;', {
    esc: String, stamp: String, DAY: 86400000,
  });
  const rows = Array.from({ length: 32 }, (_, i) => ({
    name: 'Model ' + i, org: 'Example', overall: i, input: 1, output: 2, writing: 1300, writingRank: i + 1,
  }));
  const status = { updated: null };
  const board = { rows, status: { overall: status, long: status, api: status } };
  const html = ui.render(board, 'overall', '');
  assert.equal(html.match(/<tr><td>/g).length, 30);
  assert.doesNotMatch(html, /#models\/(price|input|output)|data-more-models/);
  assert.match(html, /href="#models\/writing">写文章/);
  assert.match(html, /第 32 名<small>1300.00 分/);
  assert.match(html, /\$1\.00 \/ \$2\.00/);
  assert.match(ui.render(board, 'long', 'Model 31'), /Model 31暂无该项成绩/);
});

test('Arena ranks keep separate configurations, version suffixes, original order and publication date', () => {
  const item = (model_name, rank) => ({
    model_name, organization: 'example', rank, rating: 1444.42 - Number(rank) / 1000,
    category: 'creative_writing', leaderboard_publish_date: '2026-01-02',
  });
  const writing = writingResults([
    item('Test-1', 2n), item('Test-1 (High)', 1n), item('Test-1 Preview (High)', 3n),
    { ...item('Test-2', 1n), category: 'overall' },
  ]);
  const board = modelSnapshot({ writing, api: { rows: catalog([entry(1), entry(2)]) } });
  assert.equal(board.status.writing.published, '2026-01-02');
  assert.equal(board.rows[0].writingRank, 1);
  assert.equal(board.rows[1].writing, undefined);
  assert.ok(view.valid(board));
  const results = view.ranked(board.rows, 'writing').found;
  assert.deepEqual(Array.from(results, (r) => r.name), ['Test-1 (High)', 'Test-1', 'Test-1 Preview (High)']);
  assert.equal(results[0].input, 0.015);
  assert.equal(results[2].input, undefined);
  assert.equal(view.ranked(board.rows, 'newest').found.length, 2);
  assert.throws(() => writingResults([item('Test', 2n)]), /Incomplete/);
  assert.throws(() => writingResults([item('Test', 1n), { ...item('Test 2', 2n), rating: null }]), /Invalid/);
});

test('damaged Parquet preserves the last successful writing board without affecting the other sources', async () => {
  const now = Date.parse('2026-01-03T00:00:00Z');
  const recent = { checked: new Date(now).toISOString() };
  const writing = { rows: [{ name: 'Test', org: 'Example', writingRank: 1, writing: 1234 }], updated: '2026-01-01T00:00:00Z' };
  const urls = [];
  const next = await updateModels({ previous: { api: recent, overall: recent, long: recent, writing }, now,
    fetchImpl: async (url) => { urls.push(url); return new Response('bad file'); },
  });
  assert.equal(urls.length, 1);
  assert.match(urls[0], /text_style_control/);
  assert.equal(next.writing.failed, true);
  assert.deepEqual(next.writing.rows, writing.rows);
  assert.equal(next.writing.updated, writing.updated);
});

test('the first three global places are highlighted within the 30 expandable rows on each board', () => {
  const ui = vm.runInNewContext(readFileSync('public/models.js', 'utf8') + '\nmodelBoards;', {
    esc: String, stamp: String, day: ms => new Date(ms).toISOString().slice(0, 10), DAY: 86400000,
  });
  const rows = Array.from({ length: 35 }, (_, i) => ({
    name: 'Model ' + i, org: 'Example', overall: i, code: i, ui: i, writing: i, writingRank: 35 - i,
    long: i, listed: 1750000000 + i,
  }));
  const status = { updated: null };
  const board = { rows, status: { overall: status, long: status, api: status } };
  for (const key of ['overall', 'ui', 'code', 'writing', 'long', 'newest']) {
    const html = ui.render(board, key, '');
    assert.equal(html.match(/class="mb-rank podium"/g).length, 3);
    assert.equal(html.match(/data-rank=/g).length, 30);
    assert.doesNotMatch(html, /race-track|data-replay/);
    assert.equal(html.match(/data-model-row/g).length, 30);
    assert.equal(html.match(/class="mb-extra"/g).length, 30);
    assert.match(ui.results(board, key, 'Model 0'), /class="mb-rank" data-rank="35">35</);
  }
});

test('tied third places keep the same emphasis and gap after filtering', () => {
  const ui = vm.runInNewContext(readFileSync('public/models.js', 'utf8') + '\nmodelBoards;', {esc: String});
  const rows = [60, 59, 58, 58, 57].map((code, i) => ({ name: 'Model ' + i, org: 'Example', code }));
  const source = { updated: null };
  const board = { rows, status: { overall: source, long: source, api: source } };
  const html = ui.results(board, 'code', '');
  assert.equal(html.match(/class="mb-rank podium"/g).length, 4);
  assert.equal(html.match(/并列第 3 名/g).length, 2);
  const selected = ui.results(board, 'code', 'Model 3');
  assert.match(selected, /并列第 3 名/);
  assert.match(selected, /差 2 分/);
  assert.doesNotMatch(ui.results(board, 'code', 'Model 4'), /podium/);
});

test('official announcements without board data stay separate from the rankings', () => {
  const ui = vm.runInNewContext(readFileSync('public/models.js', 'utf8') + '\nmodelBoards;', {
    esc: String, DAY: 86400000, day: n => new Date(n).toISOString().slice(0, 10),
  });
  const source = { updated: null };
  const board = { rows: [], status: { overall: source, long: source, api: source } };
  const item = { announcedModel: 'Grok 8 Beta', kind: '官方', url: 'https://example.test/news/8',
    publishedAt: new Date().toISOString(), title: '发布 Grok 8 Beta' };
  const render = (key, query, extra = {}) => ui.results(board, key, query, [{ ...item, ...extra }]);
  assert.match(render('newest', ''), /官方公告/);
  assert.doesNotMatch(render('newest', '', { publishedAt: '2001-01-01' }), /官方公告/);
  assert.match(render('overall', 'grok8'), /发布 Grok 8 Beta/);
  assert.doesNotMatch(render('overall', 'grok8'), /data-rank|没有匹配的模型/);
  assert.doesNotMatch(render('overall', ''), /官方公告/);
  assert.doesNotMatch(render('overall', 'Grok 9'), /官方公告/);
  assert.doesNotMatch(render('newest', '', { url: 'javascript:alert(1)' }), /官方公告/);
  board.rows.push({ name: 'Grok 8', org: 'Example', overall: 3 });
  assert.doesNotMatch(render('overall', 'Grok-8'), /官方公告/);
  assert.match(render('overall', 'Grok-8'), /data-rank="1"/);
});

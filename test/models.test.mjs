import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { catalogRows, epochRows, modelSnapshot, updateModels } from '../lib/models.mjs';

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
  assert.equal(calls, 3);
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

test('ties, global ranks, unknown scores, newest and price ordering', () => {
  const rows = [
    { name: 'A', code: 50, input: 3, output: 2 },
    { name: 'B', code: 50, input: 2, output: 12 },
    { name: 'C', code: 0, input: 1, output: 4 },
    { name: 'C Preview', listed: 1700000000 },
  ];
  const order = (key, sort, query = '') => Array.from(view.ranked(rows, key, sort, query).found);
  assert.deepEqual(order('code').map((r) => r.rank), [1, 1, 3]);
  assert.deepEqual(order('code', '', 'C').map((r) => r.rank), [3, undefined]);
  assert.deepEqual(order('price').map((r) => r.name), ['C', 'A', 'B']);
  assert.equal(order('price', 'output')[0].name, 'A');
  assert.equal(order('newest')[0].name, 'C Preview');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { makePages, validate } from '../scripts/pages.mjs';
import { archive } from '../scripts/archive.mjs';
import { updateTrending } from '../lib/trending.mjs';

// Fixture runs must never consume credentials from the developer's shell.
delete process.env.RADAR_DAILY_API_KEY;
delete process.env.RADAR_RESEARCH_API_KEY;

const clock = Date.parse('2026-12-16T00:00:00+08:00');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const feed =
  (n, publishedAt = '2026-12-14') =>
  async () => ({
    items: n
      ? [
          {
            title: 'Item ' + n,
            url: 'https://example.com/item/' + n,
            sourceId: 'deepseek',
            publishedAt,
            summary: '内容 <script> 标签',
          },
        ]
      : [],
    status: [{ id: 'deepseek', ok: !!n, count: n ? 1 : 0 }],
  });
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'radar-pages-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  await mkdir(join(root, 'src'));
  await writeFile(join(root, 'src', 'curated.json'), '[]');
  git(root, 'init', '-q', '--bare', '-b', 'main', 'remote.git');
  return async (name) => {
    const runner = join(root, name);
    await mkdir(runner);
    git(runner, 'init', '-q', '-b', 'main');
    git(runner, 'remote', 'add', 'origin', join(root, 'remote.git'));
    return {
      runner,
      dir: join(runner, '.radar'),
      seed: join(root, 'src'),
      out: join(runner, 'site'),
      now: clock,
    };
  };
}

test('separate runners recover data, preserve IDs, and skip duplicate commits', async (t) => {
  const fixtureRunner = await fixture(t);
  const first = await fixtureRunner('first');
  archive('restore', first.runner);
  const before = await makePages({ ...first, collector: feed(1) });
  archive('save', first.runner);
  const second = await fixtureRunner('second');
  archive('restore', second.runner);
  const after = await makePages({ ...second, now: clock + 1800000, collector: feed(2) });
  assert.equal(after.items.length, 2);
  assert.ok(
    after.items.find((i) => i.id === before.items[0].id && i.firstSeenAt === before.items[0].firstSeenAt),
  );
  archive('save', second.runner);
  const third = await fixtureRunner('third');
  const head = () => git(third.runner, 'ls-remote', '--refs', 'origin', 'refs/heads/radar-data');
  const previous = head();
  archive('restore', third.runner);
  await makePages({ ...third, now: clock + 3600000, collector: feed(2) });
  archive('save', third.runner);
  assert.equal(head(), previous);
  assert.equal(git(third.runner, 'ls-tree', '--name-only', 'FETCH_HEAD'), 'cache.json');
  assert.equal(git(third.runner, 'ls-remote', '--refs', 'origin', 'refs/heads/main'), '');
});

test('an article written while the news stayed the same is still saved', async (t) => {
  const runner = await fixture(t);
  const first = await runner('first');
  archive('restore', first.runner);
  await makePages({ ...first, collector: feed(1) });
  archive('save', first.runner);
  const second = await runner('second');
  archive('restore', second.runner);
  const file = join(second.dir, 'cache.json');
  const cache = JSON.parse(await readFile(file, 'utf8'));
  const articles = { [cache.daily[0].stories[0].id]: { x: 1, v: 2 } };
  await writeFile(file, JSON.stringify({ ...cache, articles }));
  archive('save', second.runner);
  const third = await runner('third');
  archive('restore', third.runner);
  assert.deepEqual(JSON.parse(await readFile(join(third.dir, 'cache.json'), 'utf8')).articles, articles);
});

test('fresh runners persist the Beijing morning issue and hourly charts even with unchanged news', async (t) => {
  const runner = await fixture(t);
  const collector = feed(1, '2026-12-15');
  const legacy = await runner('legacy');
  archive('restore', legacy.runner);
  // Simulate the existing data branch before reports or charts were introduced.
  await writeFile(
    join(legacy.dir, 'cache.json'),
    JSON.stringify({ ...(await collector()), received: 1, lastSuccess: new Date(clock).toISOString() }),
  );
  archive('save', legacy.runner);

  const checks = [];
  async function run(at, stars) {
    const opts = await runner(at.replace(':', '-'));
    archive('restore', opts.runner);
    const now = Date.parse('2026-12-16T' + at + ':00+08:00');
    const fetchImpl = async () => {
      checks.push(at);
      if (stars === null) return new Response(null, { status: 503 });
      return new Response(
        '<article><h2><a href="/team/demo">demo</a></h2>' +
          `<a href="/team/demo/stargazers">${stars}</a><span>5 stars today</span></article>`,
      );
    };
    const trendingCollector =
      stars === undefined ? null : (options) => updateTrending({ ...options, fetchImpl });
    const state = await makePages({ ...opts, now, collector, trendingCollector });
    archive('save', opts.runner);
    return { ...state, out: opts.out };
  }

  const early = await run('07:47', 100);
  assert.deepEqual(early.daily, []);
  // Only the new issue changes on this run. The next runner must restore its original generation time.
  const morning = await run('08:00');
  assert.deepEqual(
    morning.daily.map((i) => i.date),
    ['2026-12-16'],
  );
  const file = join(morning.out, 'news/2026-12/ai-news-2026-12-16.md');
  assert.match(await readFile(file, 'utf8'), /Item 1/);
  const next = await run('08:17', 103);
  assert.deepEqual(next.daily, morning.daily);
  assert.equal(next.trending.items[0].delta, 3);
  assert.deepEqual(next.trendHistory, [early.trending]);
  const sameHour = await run('08:47', 999);
  assert.deepEqual(sameHour.trending, next.trending);
  const failed = await run('09:17', null);
  assert.match(failed.trending.error, /503/);
  assert.deepEqual(failed.trending.items, next.trending.items);
  const retry = await run('09:47', 104);
  assert.equal(retry.trending.items[0].delta, 1);
  assert.deepEqual(retry.trendHistory, [next.trending, early.trending]);
  assert.deepEqual(checks, ['07:47', '08:17', '09:17', '09:47']);
});

test('all feeds failed or empty records leave previous deployment unchanged', async (t) => {
  const fixtureRunner = await fixture(t);
  const opts = await fixtureRunner('failure');
  const good = await makePages({ ...opts, collector: feed(1) });
  await assert.rejects(makePages({ ...opts, now: clock + 1800000, collector: feed(0) }), /未取得有效记录/);
  assert.equal((await validate(opts.out)).lastSuccess, good.lastSuccess);
  assert.deepEqual((await readdir(opts.out)).sort(), [
    'app.js',
    'art',
    'business.html',
    'cognition-view.js',
    'cognition.css',
    'cognition.js',
    'cognition.json',
    'flash.css',
    'flash.js',
    'freshness.js',
    'index.html',
    'latest.json',
    'logos',
    'mark.svg',
    'models.css',
    'models.js',
    'news',
    'pricing.js',
    'radar.css',
    'radar.js',
    'read',
    'read.css',
    'read.js',
    'reports.css',
    'reports.js',
    'research',
    'share.css',
    'share.js',
    'snapshot.js',
    'style.css',
    'theme.css',
    'tracking.css',
    'tracking.js',
  ]);
  const js = await readFile(join(opts.out, 'snapshot.js'), 'utf8');
  assert.ok(!js.includes('<script>'));
  await writeFile(join(opts.out, 'latest.json'), '{}');
  await assert.rejects(validate(opts.out), /不一致/);
});

test('offline rebuild includes the business example without changing the stored feed', async (t) => {
  const runner = await fixture(t);
  const opts = await runner('static');
  await makePages({ ...opts, collector: feed(7) });
  const cache = join(opts.dir, 'cache.json');
  const before = await readFile(cache, 'utf8');
  await makePages({ ...opts, offline: true });
  assert.equal(await readFile(cache, 'utf8'), before);
  execFileSync(process.execPath, ['scripts/check-site.cjs', opts.out]);
});

test('unknown branch contents are preserved and rejected', async (t) => {
  const fixtureRunner = await fixture(t);
  const { runner } = await fixtureRunner('conflict');
  await writeFile(join(runner, 'other'), 'reserved');
  git(runner, 'add', 'other');
  git(
    runner,
    '-c',
    'user.name=Unit Test',
    '-c',
    'user.email=test@example.org',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'sample',
  );
  git(runner, 'push', '-q', 'origin', 'HEAD:refs/heads/radar-data');
  assert.throws(() => archive('restore', runner), /未知文件/);
});

test('model-only changes survive archive restore and offline builds without network calls', async (t) => {
  const runner = await fixture(t);
  const first = await runner('models');
  archive('restore', first.runner);
  const collector = feed(1);
  const modelCollector = async ({ now }) => ({
    overall: { updated: new Date(now).toISOString(), rows: [{ name: 'Test', org: 'Example', overall: 123 }] },
  });
  await makePages({ ...first, collector });
  archive('save', first.runner);
  const second = await runner('update');
  archive('restore', second.runner);
  const updated = await makePages({ ...second, collector, modelCollector, now: clock + 1800000 });
  assert.equal(updated.models.rows[0].overall, 123);
  archive('save', second.runner);
  const third = await runner('offline');
  archive('restore', third.runner);
  const rebuilt = await makePages({ ...third, offline: true, modelCollector: () => assert.fail('offline') });
  assert.deepEqual(rebuilt.models, updated.models);
});

test('one successful collection per half-hour, bad archive blocked, offline recovery preserves items', async (t) => {
  const { publication } = await import('../scripts/archive.mjs');
  const fixtureRunner = await fixture(t);
  const opts = await fixtureRunner('window');
  archive('restore', opts.runner);
  assert.equal(publication(opts.runner, clock), 'collect');
  const good = await makePages({ ...opts, collector: feed(9) });
  archive('save', opts.runner);
  const retry = await fixtureRunner('retry');
  archive('restore', retry.runner);
  assert.equal(publication(retry.runner, clock + 1799999), 'skip');
  assert.equal(publication(retry.runner, clock + 1800000), 'collect');
  assert.equal(publication(retry.runner, clock, true), 'offline');
  const file = join(retry.dir, 'cache.json');
  const bytes = await readFile(file);
  for (const broken of [{ lastSuccess: 'bad-date' }, { items: [] }, { status: [] }]) {
    await writeFile(file, JSON.stringify({ ...JSON.parse(bytes), ...broken }));
    assert.throws(() => publication(retry.runner, clock, true), /归档/);
  }
  await writeFile(file, bytes);
  let calls = 0;
  const unexpected = async () => { calls++; throw Error('unexpected external work'); };
  const rebuilt = await makePages({ ...retry, offline: true, collector: unexpected,
    modelCollector: unexpected, trendingCollector: unexpected, research: { ask: unexpected } });
  assert.equal(calls, 0);
  assert.deepEqual(await readFile(file), bytes);
  assert.equal(rebuilt.lastSuccess, good.lastSuccess);
  assert.equal(rebuilt.sources.length, good.sources.length);
  assert.deepEqual(rebuilt.daily.map((d) => d.date), good.daily.map((d) => d.date));
  assert.deepEqual(rebuilt.items.map((i) => [i.id, i.title]), good.items.map((i) => [i.id, i.title]));
});

test('reader warns after two missed updates and clears the warning on fresh data', async () => {
  const { runInNewContext } = await import('node:vm');
  const render = runInNewContext((await readFile('public/freshness.js', 'utf8')) + '\nshowFreshness;');
  const box = {};
  const success = new Date(clock).toISOString();
  render(box, success, clock + 3599999);
  assert.equal(box.hidden, true);
  render(box, success, clock + 3600000);
  assert.equal(box.hidden, false);
  assert.match(box.textContent, /过期.*12\/16 00:00/);
  render(box, new Date(clock + 3600000).toISOString(), clock + 3600001);
  assert.equal(box.hidden, true);
  assert.equal(box.textContent, '');
});

test('both artifact upload and Pages deployment require an explicit publish decision', async () => {
  const workflow = await readFile('.github/workflows/update-news.yml', 'utf8');
  assert.match(workflow, /archive\.mjs decide >> "\$GITHUB_OUTPUT"/);
  assert.match(workflow, /mode: \$\{\{ steps\.window\.outputs\.mode \}\}/);
  assert.match(workflow, /archive\.mjs save --record-window/);
  assert.match(workflow, /Package static files only\s+if: steps\.window\.outputs\.mode == 'collect' \|\| steps\.window\.outputs\.mode == 'offline'/);
  assert.match(workflow, /needs: collect\s+if: needs\.collect\.outputs\.mode == 'collect' \|\| needs\.collect\.outputs\.mode == 'offline'/);
});

test('manual feed recovery uses the same window without exposing model keys or adding a timer', async () => {
  const workflow = await readFile('.github/workflows/update-news.yml', 'utf8');
  assert.match(workflow, /workflow_dispatch:\s+inputs:\s+without_models:[\s\S]*type: boolean\s+default: false/);
  const collect = workflow.split('      - name: ').filter((s) => /run: node scripts\/pages\.mjs\s*$/.test(s));
  assert.equal(collect.length, 2);
  const recovery = collect.find((step) => step.includes('inputs.without_models == true'));
  assert.match(recovery, /if: steps.window.outputs.mode == 'collect' && inputs.without_models == true/);
  assert.doesNotMatch(recovery, /secrets\.|API_KEY/);
  assert.match(collect.find((s) => s.includes('secrets.')), /if: steps.window.outputs.mode == 'collect' && inputs.without_models != true/);
});

test('news and flash clocks are isolated, with no install or publication on a completed news slot', async () => {
  const dir = '.github/workflows';
  const workflows = await Promise.all((await readdir(dir)).filter(f => /\.ya?ml$/.test(f))
    .map(f => readFile(join(dir, f), 'utf8')));
  const workflow = await readFile(join(dir, 'update-news.yml'), 'utf8');
  const crons = workflows.flatMap(text => [...text.matchAll(/^\s*-\s*cron:\s*['"]?([^'"\n]+)/gm)].map(m => m[1]));
  assert.deepEqual(crons.sort(), ['3-59/5 * * * *', '7,22,37,52 * * * *']);
  const flash = await readFile(join(dir, 'flash.yml'), 'utf8');
  assert.match(flash, /cron: '3-59\/5 \* \* \* \*'/);
  for (const [file, target, command] of [
    [flash, 'news', 'update-news.yml --repo "$GITHUB_REPOSITORY" --ref main -f without_models=true'],
    [workflow, 'flash', 'flash.yml --repo "$GITHUB_REPOSITORY" --ref main -f if_stale=true'],
  ]) {
    const job = file.split('  recover-' + target + ':')[1].split(/\n  \w+:/)[0];
    assert.match(job, /github\.event_name == 'schedule' && needs\..*due == 'true'/);
    assert.match(job, /actions: write/);
    assert.doesNotMatch(job, /checkout|secrets\.|contents: write/);
    assert.ok(job.includes('gh workflow run ' + command));
    assert.ok(file.includes('node scripts/recovery.mjs ' + target));
  }
  assert.match(flash, /group: radar-flash/);
  assert.match(flash, /run: node scripts\/flash\.mjs --publish/);
  assert.doesNotMatch(flash, /npm |pages\.mjs|secrets\.|deploy-pages/);
  assert.match(workflow, /cron: '7,22,37,52 \* \* \* \*'/);
  assert.match(workflow, /concurrency:\s+group: radar-pages\s+cancel-in-progress: false/);
  const steps = workflow.split('      - name: ').slice(1);
  const restore = steps.findIndex(s => s.includes('node scripts/archive.mjs restore'));
  const decide = steps.findIndex(s => s.includes('node scripts/archive.mjs decide'));
  assert.ok(restore >= 0 && decide > restore);
  for (const command of ['npm ci ', 'npm test', 'node scripts/cognition-archive.mjs restore']) {
    const index = steps.findIndex(s => s.includes(command));
    assert.ok(index > decide, command);
    assert.match(steps[index], /if: steps\.window\.outputs\.mode == 'collect' \|\| steps\.window\.outputs\.mode == 'offline'/);
  }
  for (const command of ['node scripts/archive.mjs save', 'node scripts/cognition-archive.mjs save']) {
    const step = steps.find(s => s.includes(command));
    assert.match(step, /if: steps\.window\.outputs\.mode == 'collect'\s+run:/);
  }
});

test('a missed or failed check can recover, a delayed duplicate cannot repeat a successful slot', async t => {
  const { publication } = await import('../scripts/archive.mjs');
  const create = await fixture(t);
  const { runner, dir } = await create('cadence');
  await mkdir(dir);
  const file = join(dir, 'cache.json');
  const at = minutes => clock + minutes * 60000;
  const save = minutes => writeFile(file, JSON.stringify({
    lastSuccess: new Date(at(minutes)).toISOString(), items: [{ id: 1 }], status: [{ ok: true }],
  }));
  await save(-8);
  // No archive advance if the first check is never delivered or collection fails.
  assert.equal(publication(runner, at(7)), 'collect');
  assert.equal(publication(runner, at(22)), 'collect');
  await save(22);
  assert.equal(publication(runner, at(29)), 'skip');
  // A delayed run actually collected at :31. Both later checks now belong to its slot.
  assert.equal(publication(runner, at(31)), 'collect');
  await save(31);
  assert.equal(publication(runner, at(37)), 'skip');
  assert.equal(publication(runner, at(52)), 'skip');
  assert.equal(publication(runner, at(52), true), 'offline');
  assert.equal(publication(runner, at(67)), 'collect');
});

test('Pages operator guides agree with the active meter and its module limits', async () => {
  const { total, limits } = (await import('../lib/meter.cjs')).default;
  const en = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const zh = await readFile(new URL('../README.zh-CN.md', import.meta.url), 'utf8');
  const deploy = await readFile(new URL('../DEPLOY.md', import.meta.url), 'utf8');
  const numbers = (doc, heading) => doc.split('\n').find(line => line.startsWith(heading))
    .match(/[0-9]+(?:,[0-9]{3})*/g).map(s => Number(s.replaceAll(',', '')));
  const caps = [total, limits.daily, limits.edit, limits.article, limits.research, limits.brief, limits.trending];
  assert.deepEqual(numbers(en, '**Budget on Pages.**'), caps);
  assert.deepEqual(numbers(zh, '**Pages 端预算。**'), caps);
  assert.ok(deploy.includes('Pages 全局上限为 ' + total.toLocaleString('en-US') + ' Token'));
});

import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectFlash } from '../lib/flash.mjs';
import { localTranslate, needsTranslation, translateItems } from '../lib/flash-zh.mjs';

const ref = 'refs/heads/radar-flash';
const identity = {
  GIT_AUTHOR_NAME: 'github-actions[bot]', GIT_COMMITTER_NAME: 'github-actions[bot]',
  GIT_AUTHOR_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
  GIT_COMMITTER_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
};
const encode = value => JSON.stringify(value) + '\n';
function save(file, data) {
  writeFileSync(file + '.tmp', encode(data));
  renameSync(file + '.tmp', file);
}
function archive(dir) {
  const git = (args, input) => execFileSync('git', args, {
    cwd: dir, input, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, ...identity, GIT_TERMINAL_PROMPT: '0' },
  }).trim();
  let parent = '';
  let state = {};
  if (git(['ls-remote', '--refs', 'origin', ref])) {
    git(['fetch', '--quiet', '--depth=1', '--no-tags', 'origin', ref]);
    parent = git(['rev-parse', 'FETCH_HEAD']);
    if (git(['ls-tree', '--name-only', parent]) !== 'flash.json\nprices.json')
      throw new Error('快讯分支文件异常');
    const get = file => JSON.parse(git(['show', parent + ':' + file]));
    state = { previous: get('flash.json'), prices: get('prices.json') };
    if (state.previous?.version !== 1 || !state.previous.items?.length || !state.prices ||
        !Number.isFinite(Date.parse(state.previous.checkedAt))) throw new Error('快讯归档不完整');
  }
  function push({ snapshot, prices }) {
    const entry = (file, data) => '100644 blob ' + git(['hash-object', '-w', '--stdin'], encode(data)) + '\t' + file + '\n';
    const tree = git(['mktree'], entry('flash.json', snapshot) + entry('prices.json', prices));
    const commit = git(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', 'Flash ' + snapshot.checkedAt]);
    git(['push', 'origin', commit + ':' + ref]);
  }
  return { state, push };
}

export async function runFlash(mode, dir = process.cwd(), collect = collectFlash, translate = localTranslate) {
  if (mode === '--bundle') {
    // Pages remains usable when the fast channel or the GitHub raw CDN is unavailable.
    const snapshot = archive(dir).state.previous;
    if (snapshot) save(join(dir, 'site/flash.json'), snapshot);
    return;
  }
  if (mode === '--translate') {
    const { state: { previous: snapshot, prices }, push } = archive(dir);
    if (!snapshot?.items.some(needsTranslation)) return;
    const before = encode(snapshot);
    const signal = AbortSignal.timeout(100000);
    try {
      await translateItems(snapshot.items, text => translate(text, signal));
    } catch {
      console.warn('::warning::翻译中断，保留已完成的译文，下次继续');
    }
    if (encode(snapshot) !== before) {
      snapshot.translatedAt = new Date().toISOString();
      push({ snapshot, prices });
    }
    console.log('待翻译', snapshot.items.filter(needsTranslation).length);
    return;
  }
  let result;
  if (mode === '--publish') {
    const { state, push } = archive(dir);
    if (process.env.FLASH_IF_STALE === 'true' && Date.now() - Date.parse(state.previous?.checkedAt) < 10 * 60000) {
      console.log('快讯已由其他任务更新，跳过补采');
      return;
    }
    result = await collect(state);
    push(result);
    if (process.env.GITHUB_OUTPUT && result.snapshot.items.some(needsTranslation))
      appendFileSync(process.env.GITHUB_OUTPUT, 'translate=true\n');
  } else if (!mode) {
    const file = join(dir, '.radar/flash-state.json');
    const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    result = await collect({ previous: old.snapshot, prices: old.prices });
    mkdirSync(join(dir, '.radar'), { recursive: true });
    save(file, result);
    save(join(dir, 'public/flash.json'), result.snapshot);
  } else throw new Error('未知快讯模式');
  const { sources, items, checkedAt } = result.snapshot;
  console.log(checkedAt, items.length + ' 条快讯');
  for (const s of sources) console.log(s.ok ? 'OK ' + s.name : '::warning::' + s.name + ' · ' + s.reason);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await runFlash(process.argv[2]);
